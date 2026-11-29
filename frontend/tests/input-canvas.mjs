import {chromium} from 'playwright-core';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import registry from '../../nodes/index.js';

// Run from frontend after npm run build. API round trips are covered separately
// by backend/tests/input-deploy.integration.cjs against an isolated database.
const server=await preview({preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  let saved;
  await page.route('**/api/**',route=>{
    const req=route.request();
    if(req.method()==='POST' && req.url().endsWith('/workflows')) saved=req.postDataJSON();
    return route.fulfill({json:req.url().endsWith('/session')?{email:'test@example.test'}:
      req.method()==='POST'?{data:{_id:'123456789abcdef012345678'}}:{data:[]}});
  });
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/studio/');
  for(const node of registry.definitions.filter(n=>n.component==='InputMachine')){
    const button=page.getByTitle('Add '+node.label,{exact:true}).first();
    const transfer=await page.evaluateHandle(()=>new DataTransfer());
    await button.dispatchEvent('dragstart',{dataTransfer:transfer});
    await page.locator('.react-flow').dispatchEvent('drop',{dataTransfer:transfer,clientX:600,clientY:400});
    const machine=page.locator('.react-flow__node-'+node.type).last();
    await machine.waitFor({state:'attached'});
    await machine.dispatchEvent('click');
    await page.locator('[id$="-label"]').fill('Test '+node.label);
  }
  await page.getByRole('button',{name:'Export JSON'}).click();
  const exported=JSON.parse(await page.locator('pre').innerText());
  for(const node of registry.definitions.filter(n=>n.component==='InputMachine')){
    const entry=exported.nodes.find(n=>n.type===node.type);
    assert.deepEqual(entry.data,{...node.defaults,label:'Test '+node.label});
  }
  await page.getByRole('button',{name:'Close JSON export'}).click();
  await page.getByRole('button',{name:/Save & Deploy Live|Saved Live/}).click();
  await page.waitForTimeout(300);
  assert.equal(saved.nodes.length,exported.nodes.length);
  assert.deepEqual(errors,[]);
  console.log('Verified drag, edit, export and save for each input machine.');
} finally {await browser?.close();await server.close();}
