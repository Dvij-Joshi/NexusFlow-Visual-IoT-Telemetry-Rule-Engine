const compiler = require('../src/compiler/streamCompiler');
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
