const { resolveNode } = require('../../../nodes');
const { Subject } = require('rxjs');
const { filter, map } = require('rxjs/operators');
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
    this.stopWorkflow(workflowId);

    const parsed = graphParser.parse({
      nodes: workflow.nodes,
      edges: workflow.edges,
    });

    const ingress$ = new Subject();
    let currentStream$ = ingress$.asObservable();

    const context = { filter, map, alertService, factoryId: workflow.factoryId, workflowId };
    if (parsed.nodes.some(node => resolveNode(node.type)?.component === 'InputMachine')) {
      const subscription = require('./inputGraph').compileInputs(parsed, ingress$, context);
      const pipeline = { ingress$, subscription, workflow };
      this.activePipelines.set(workflowId, pipeline);
      return pipeline;
    }
    for (const node of parsed.nodes) {
      const definition = resolveNode(node.type);
      if (definition) currentStream$ = definition.compile(currentStream$, node.data, context);
    }

    // Subscribe to execute the stream
    const subscription = currentStream$.subscribe({
      next: (_val) => {
        // Pipeline processed item successfully
      },
      error: (err) => {
        console.error(`[StreamCompiler] Error in pipeline for workflow ${workflowId}:`, err);
      },
    });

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
