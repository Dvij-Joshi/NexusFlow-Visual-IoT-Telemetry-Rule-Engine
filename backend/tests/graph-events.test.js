const compiler = require('../src/compiler/streamCompiler');
const graphParser = require('../src/compiler/graphParser');
const sockets = require('../src/sockets/socketServer');
jest.mock('../src/sockets/socketServer', () => ({ broadcastGraphEvent: jest.fn() }));

test('only traversed branches pulse and replaced subscriptions stop', () => {
  const graph = { id:'branch-test', factoryId:'f', nodes:[
    {id:'a',type:'sensor',data:{deviceId:'A'}},
    {id:'b',type:'sensor',data:{deviceId:'B'}},
    {id:'x',type:'movingAverage'},{id:'y',type:'movingAverage'}
  ],edges:[{id:'ax',source:'a',target:'x'},{id:'by',source:'b',target:'y'}]};
  const first = compiler.compileWorkflow(graph);
  compiler.compileWorkflow(graph);
  expect(first.subscription.closed).toBe(true);
  for (let i=0;i<2;i++) compiler.processTelemetry({factoryId:'f',deviceId:'A',temperature:10});
  const events=sockets.broadcastGraphEvent.mock.calls;
  expect(events.filter(([,type])=>type==='edge-pulse').map(([, ,msg])=>msg.edgeId)).toEqual(['ax','ax']);
  expect(events.filter(([,type])=>type==='node-state')).toHaveLength(2);
  compiler.stopWorkflow(graph.id);
});

describe('GraphParser validation', () => {
  test('rejects duplicate node IDs, missing edge nodes, and cycles', () => {
    expect(() => graphParser.parse({
      nodes: [{ id: 'n1', type: 'sensor' }, { id: 'n1', type: 'alert' }],
      edges: [],
    })).toThrow('Duplicate workflow node ID');

    expect(() => graphParser.parse({
      nodes: [{ id: 'n1', type: 'sensor' }],
      edges: [{ source: 'n1', target: 'missing' }],
    })).toThrow('Workflow edge refers to a missing node');

    expect(() => graphParser.parse({
      nodes: [{ id: 'a', type: 'threshold' }, { id: 'b', type: 'threshold' }],
      edges: [{ source: 'a', target: 'b' }, { source: 'b', target: 'a' }],
    })).toThrow('Workflow contains a cycle');
  });

  test('requires 2-4 distinct in-1..in-4 handles on and-or-gate nodes', () => {
    expect(() => graphParser.parse({
      nodes: [
        { id: 's1', type: 'sensor' },
        { id: 'g1', type: 'and-or-gate' },
      ],
      edges: [{ source: 's1', target: 'g1', targetHandle: 'in-1' }],
    })).toThrow('Connect two to four distinct gate inputs');

    const parsed = graphParser.parse({
      nodes: [
        { id: 's1', type: 'sensor' },
        { id: 's2', type: 'sensor' },
        { id: 'g1', type: 'and-or-gate' },
      ],
      edges: [
        { source: 's1', target: 'g1', targetHandle: 'in-1' },
        { source: 's2', target: 'g1', targetHandle: 'in-2' },
      ],
    });
    expect(parsed.nodes[2].id).toBe('g1');
    expect(parsed.nodes.slice(0, 2).map((n) => n.id).sort()).toEqual(['s1', 's2']);
  });
});
