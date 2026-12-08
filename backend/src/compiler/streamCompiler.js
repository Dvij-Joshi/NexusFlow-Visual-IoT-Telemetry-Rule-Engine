const { resolveNode } = require('../../../nodes');
const rx = require('rxjs');
const { broadcastGraphEvent } = require('../sockets/socketServer');
const { filter, map } = require('rxjs/operators');
const relayService = require('../services/relayService');
const notificationService = require('../services/notificationService');
const graphParser = require('./graphParser');
const alertService = require('../services/alertService');

class StreamCompiler {
  constructor() {
    // Stores active RxJS subjects and subscriptions per workflow ID
    this.activePipelines = new Map();
  }

  /**
   * Compiles and activates a visual workflow
   * @param {Object} workflow - Workflow document containing _id, name, nodes, edges
   */
  compileWorkflow(workflow) {
    const workflowId = workflow._id ? workflow._id.toString() : workflow.id || 'default';

    // Teardown existing pipeline if active


    const parsed = graphParser.parse({
      nodes: workflow.nodes,
      edges: workflow.edges,
    });

    const ingress$ = new rx.Subject();
    const streams = new Map();
    const emit = (type, data) => broadcastGraphEvent(workflow.factoryId, type, {
      ...data, workflowId, ts: Date.now()
    });
    const context = { rx, filter, map, alertService, relayService, notificationService, factoryId: workflow.factoryId, workflowId };
    if (parsed.nodes.some(node => resolveNode(node.type)?.component === 'InputMachine')) {
      this.stopWorkflow(workflowId);
      const subscription = require('./inputGraph').compileInputs(parsed, ingress$, context);
      const pipeline = { ingress$, subscription, workflow };
      this.activePipelines.set(workflowId, pipeline);
      return pipeline;
    }
    const subscription = new rx.Subscription();
    for (const node of parsed.nodes) {
      const definition = resolveNode(node.type);
      let lastState;
      const setState = state => {
        const serialized = JSON.stringify(state);
        if (serialized === lastState) return;
        lastState = serialized;
        emit('node-state', { ...state, nodeId: node.id });
      };
      const ctx = { ...context, nodeId: node.id, setState };
      const inputs = node.incoming.map(edge => {
        const upstream = streams.get(edge.sourceId);
        if (!upstream) throw new Error('Workflow contains a cycle');
        return {
          targetHandle: edge.targetHandle || 'in',
          stream$: upstream.pipe(rx.tap(() => emit('edge-pulse', { edgeId: edge.id })))
        };
      });
      const input = inputs.length ? rx.merge(...inputs.map(port => port.stream$)) : ingress$;
      let output = definition?.compileMulti
        ? definition.compileMulti(inputs, node.data, ctx)
        : definition ? definition.compile(input, node.data, ctx) : input;
      if (definition?.type === 'sensor') {
        const field = node.data.field || 'temperature';
        output = output.pipe(rx.map(row => ({
          ...row, metric: row.metric || row.additionalData?.metric || field,
          value: row.value ?? row[field] ?? row.additionalData?.value ?? row.additionalData?.[field],
          ts: new Date(row.ts ?? row.timestamp ?? Date.now()).getTime()
        })));
      }
      if (definition?.type === 'movingAverage') {
        output = output.pipe(rx.map(row => ({ ...row, value: row[row._evaluatedField] ?? row.value })));
      }
      if (['sensor','threshold','movingAverage','alert'].includes(definition?.type)) {
        output = output.pipe(rx.tap(row => setState({
          value: row[row._evaluatedField || node.data.field || row.metric] ?? row.value
        })));
      }
      streams.set(node.id, output.pipe(rx.share()));
    }

    try {
      for (const node of parsed.nodes.filter(item => !item.outgoing.length)) {
        subscription.add(streams.get(node.id).subscribe({
          error: err => console.error('[StreamCompiler] Workflow stream failed', workflowId, err.message)
        }));
      }
    } catch (error) {
      subscription.unsubscribe();
      throw error;
    }
    this.stopWorkflow(workflowId);
    this.activePipelines.set(workflowId, {
      ingress$,
      subscription,
      workflow,
    });

    console.log(`[StreamCompiler] Workflow compiled and active: ${workflow.name || workflowId}`);
    return this.activePipelines.get(workflowId);
  }

  /**
   * Push incoming telemetry into all active compiled workflows
   * @param {Object} telemetryData
   */
  processTelemetry(telemetryData) {
    const plain =
      telemetryData && typeof telemetryData.toObject === 'function'
        ? telemetryData.toObject()
        : { ...telemetryData };

    if (!plain.deviceId && plain.metadata && plain.metadata.deviceId) {
      plain.deviceId = plain.metadata.deviceId;
    }

    for (const [id, pipeline] of this.activePipelines.entries()) {
      try {
        if(pipeline.workflow.factoryId===plain.factoryId) pipeline.ingress$.next(plain);
      } catch (err) {
        console.error(`[StreamCompiler] Failed to process telemetry for pipeline ${id}:`, err);
      }
    }
  }

  /**
   * Stop and cleanup an active workflow pipeline
   */
  stopWorkflow(workflowId) {
    if (this.activePipelines.has(workflowId)) {
      const pipeline = this.activePipelines.get(workflowId);
      pipeline.subscription.unsubscribe();
      pipeline.ingress$.complete();
      this.activePipelines.delete(workflowId);
      console.log(`[StreamCompiler] Workflow stopped: ${workflowId}`);
    }
  }
}

module.exports = new StreamCompiler();
