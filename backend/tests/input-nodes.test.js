const rx = require('rxjs');
const {resolveNode}=require('../../nodes');
const ctx={rx,map:rx.map,filter:rx.filter,spike:()=>5,broadcast:jest.fn()};
function run(type,config,input=rx.EMPTY,context=ctx) {
  const def=resolveNode(type);
  return def.compile(input,{...def.defaults,...config},context);
}
afterEach(()=>jest.useRealTimers());
test('constant simulator applies spike and stops on unsubscribe',()=>{
  jest.useFakeTimers();
  const values=[];
  const sub=run('simulated-sensor',{waveform:'constant'}).subscribe(p=>values.push(p.value));
  jest.advanceTimersByTime(1000);sub.unsubscribe();jest.advanceTimersByTime(1000);
  expect(values).toEqual([55,55]);
});
