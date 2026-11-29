const rx = require('rxjs');
const {resolveNode}=require('../../nodes');
const ctx={rx,map:rx.map,filter:rx.filter,spike:()=>5,broadcast:jest.fn()};
function run(type,config,input=rx.EMPTY,context=ctx) {
  const def=resolveNode(type);
  return def.compile(input,{...def.defaults,...config},context);
}
afterEach(()=>jest.useRealTimers());
test('Mock Raspberry Pi gateway emits its default metric', async()=>{
  const p=await rx.firstValueFrom(run('raspberry-pi-gateway',{}));
  expect(p).toMatchObject({deviceId:'PI_01',metric:'count'});
});
test('Mock ESP32 gateway emits its default metric', async()=>{
  const p=await rx.firstValueFrom(run('esp32-gateway',{}));
  expect(p).toMatchObject({deviceId:'ESP32_01',metric:'vibration'});
});
test('Mock OPC UA emits its default metric', async()=>{
  const p=await rx.firstValueFrom(run('mock-opc-ua',{}));
  expect(p).toMatchObject({deviceId:'OPCUA_01',metric:'level'});
});
test('Mock Modbus emits its default metric', async()=>{
  const p=await rx.firstValueFrom(run('mock-modbus',{}));
  expect(p).toMatchObject({deviceId:'MODBUS_01',metric:'pressure'});
});
test('HTTP intake reads JSON and aborts its request on unsubscribe', async()=>{
  const readFeed=jest.fn(async()=>({value:7}));
  const value=await rx.firstValueFrom(run('http-source',{},rx.EMPTY,{...ctx,readFeed}));
  expect(value).toMatchObject({deviceId:'HTTP_01',metric:'reading',value:7});
  expect(readFeed.mock.calls[0][1].aborted).toBe(true);
});
test('sensor presets generate typed motion and stop the timer',()=>{
  jest.useFakeTimers();
  const values=[];
  const sub=run('generic-sensor',{preset:'PIR motion'}).subscribe(x=>values.push(x.value));
  jest.advanceTimersByTime(1000);sub.unsubscribe();expect(values).toEqual([false,true]);
});
test('heartbeat resets each device timer and emits recovery once',()=>{
  jest.useFakeTimers();
  const input=new rx.Subject(),values=[],recordStatus=jest.fn();
  const sub=run('heartbeat-detector',{timeoutMs:50},input,{...ctx,recordStatus}).subscribe(p=>values.push(p.value));
  input.next({deviceId:'D'});jest.advanceTimersByTime(40);input.next({deviceId:'D'});
  jest.advanceTimersByTime(49);expect(values).toEqual(['online']);
  jest.advanceTimersByTime(1);input.next({deviceId:'D'});sub.unsubscribe();jest.advanceTimersByTime(50);
  expect(values).toEqual(['online','offline','online']);expect(recordStatus).toHaveBeenCalledTimes(4);
});
test('MQTT publisher expands placeholders and passes the original reading',()=>{
  const publish=jest.fn(),release=jest.fn(),received=jest.fn();
  const mqtt=()=>({publish,release,state:()=>()=>{}});
  const p={deviceId:'pump',value:3,ts:1};
  run('mqtt-publisher',{payloadTemplate:'{{deviceId}} {{value}} {{ts}}'},rx.of(p),{...ctx,mqtt}).subscribe(received);
  expect(publish).toHaveBeenCalledWith('factory/output','pump 3 1',{qos:0,retain:false});
  expect(received.mock.calls[0][0]).toBe(p);expect(release).toHaveBeenCalled();
});
test('MQTT subscriber parses nested JSON and tears down',()=>{
  const release=jest.fn(),off=jest.fn(),value=jest.fn();
  const mqtt=()=>({release,state:()=>()=>{},subscribe:(_,__,receive)=>{receive('factory/pump/temp','{"reading":{"v":8}}');return off;}});
  const sub=run('mqtt-subscriber',{parseAs:'json',valuePath:'reading.v'},rx.EMPTY,{...ctx,mqtt}).subscribe(value);
  expect(value).toHaveBeenCalledWith(expect.objectContaining({deviceId:'pump',value:8}));
  sub.unsubscribe();expect(off).toHaveBeenCalled();expect(release).toHaveBeenCalled();
});
test('DHT22 splits an upstream JSON reading by metric and unit',()=>{
  const values=[];
  run('dht22',{mode:'from-topic'},rx.of({deviceId:'D',ts:1,value:{temperature:19,humidity:40}})).subscribe(x=>values.push([x.metric,x.value,x.unit]));
  expect(values).toEqual([['temperature',19,'°C'],['humidity',40,'%']]);
});
test('phone bridge accepts vibration for its device only',()=>{
  const p={deviceId:'PHONE_01',metric:'vibration',value:3};
  const values=[];
  run('phone-sensor-bridge',{},rx.of(p,{...p,metric:'temperature'},{...p,deviceId:'other'})).subscribe(x=>values.push(x));
  expect(values).toEqual([p]);
});
test('constant simulator applies spike and stops on unsubscribe',()=>{
  jest.useFakeTimers();
  const values=[];
  const sub=run('simulated-sensor',{waveform:'constant'}).subscribe(p=>values.push(p.value));
  jest.advanceTimersByTime(1000);sub.unsubscribe();jest.advanceTimersByTime(1000);
  expect(values).toEqual([55,55]);
});
