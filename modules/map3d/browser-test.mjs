import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {start} from './server.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const temp=()=>mkdtempSync(join(tmpdir(),'map-browser-'));
const server=start(temp(),[{name:'admin',role:'admin',password:'fixture',buildings:['가동','나동']}]);await once(server,'listening');
const child=spawn(process.env.MAP_TRIAL_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run',...(process.env.MAP_TRIAL_ISOLATED_BROWSER==='1'?['--no-sandbox']:[]),'--remote-debugging-pipe','--user-data-dir='+temp() ],{stdio:['ignore','ignore','inherit','pipe','pipe'],windowsHide:true});
const timer=setTimeout(()=>{console.error('browser timeout');child.kill();process.exit(1);},18000);
let id=0,buf='',sid;const queue=new Map();
child.stdio[4].on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(m.id){queue.get(m.id)?.(m);queue.delete(m.id);}}});
function cmd(method,params={},sessionId){return new Promise(resolve=>{queue.set(++id,resolve);child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');});}
try{
 const {result:{targetId}}=await cmd('Target.createTarget',{url:'about:blank'});
 sid=(await cmd('Target.attachToTarget',{targetId,flatten:true})).result.sessionId;
 const run=(m,p)=>cmd(m,p,sid);
 await run('Network.enable',{});await run('Network.setExtraHTTPHeaders',{headers:{Authorization:'Basic '+Buffer.from('admin:fixture').toString('base64')}});
 await run('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/modules/map3d/admin'});
 async function js(expression){const v=await run('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.result?.exceptionDetails)throw Error(v.result.exceptionDetails.exception?.description);return v.result?.result?.value;}
 async function wait(e){for(let i=0;i<60;i++){if(await js(e))return;await new Promise(r=>setTimeout(r,80));}throw Error(e);}
 await wait("document.querySelectorAll('.area').length===4");
 assert.equal(await js("el('query').value='자료';el('query').oninput();el('matches').children.length"),1);
 assert.equal(await js("el('matches').firstChild.click();el('plus').click();map.querySelector('.selected text').textContent"),'자료실');
 assert.ok(await js("Math.abs(map.querySelector('.selected rect').getBoundingClientRect().x-map.firstChild.getBoundingClientRect().x)<0.01"));
 await js("el('layer').value='기계';el('layer').onchange();");assert.equal(await js("map.querySelectorAll('.area').length"),1);
 await js("el('query').value='';el('query').oninput();el('matches').firstChild.click();el('reset').click(); for(const [x,y] of [[10,40],[50,60]]){const p=new DOMPoint(x,y).matrixTransform(map.getScreenCTM());map.dispatchEvent(new MouseEvent('click',{clientX:p.x,clientY:p.y,bubbles:true}));}el('save').click()");
 await wait("el('status').textContent.includes('검토 대기') && !el('approve').disabled");
 assert.equal(await js("fetch('/api/v1/map3d/drawing?building=가동&floor=1층').then(r=>r.json()).then(d=>d.revision)"),2);
 await js("el('approve').click()");
 await wait("el('status').textContent.includes('개정 3 · 승인본') && el('approve').disabled");
 assert.equal(await js("fetch('/api/v1/map3d/drawing?building=가동&floor=1층').then(r=>r.json()).then(d=>d.revision)"),3);
 await run('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 assert.ok(await js("document.documentElement.scrollWidth<=390"));
 await js("el('floor').value='2층';el('floor').onchange()");await wait("el('status').textContent.includes('승인된 도면이 없습니다')");
 await js("window.fetch=async()=>{throw Error()};el('floor').value='1층';el('floor').onchange()");await wait("el('status').textContent.includes('불러오지 못했습니다') && map.childElementCount===0");
 console.log('PASS browser search, zoom, layer, edit/save, 390px width, missing floor');
}finally{clearTimeout(timer);child.kill();server.close();}