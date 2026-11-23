import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './server.mjs';
import { mkdtempSync,copyFileSync } from 'node:fs';
import { join } from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';

test('도면 조회·범위·권한·편집 충돌·개정 보존·복원',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'drawing-test-'));
  const users=['staff','admin'].map(name=>({name,password:'fixture',role:name,buildings:name==='admin'?['가동','나동']:['가동']}));
  const server=start(dir,users);await once(server,'listening');
  t.after(()=>{if(server.listening)server.close();});
  const origin='http://127.0.0.1:'+server.address().port;
  const entry='/modules/map3d/', api='/api/v1/map3d/';
  const url=api+'drawing?building=가동&floor=1층';
  function request(path,user='staff',edit){
    const headers={};
    if(user)headers.Authorization='Basic '+Buffer.from(user+':fixture').toString('base64');
    if(edit)Object.assign(headers,{origin,'Content-Type':'application/json'});
    return fetch(origin+path,{headers,method:edit?'PUT':'GET',body:edit&&JSON.stringify(edit)});
  }
  assert.equal((await request(entry,'')).status,401);
  assert.equal((await request(entry+'admin')).status,403);
  assert.ok(!(await (await request(entry)).text()).includes('새 개정으로 저장'));
  assert.ok((await (await request(entry+'admin','admin')).text()).includes('새 개정으로 저장'));
  assert.equal((await request(entry+'viewer.js')).status,200);
  assert.ok((await (await request(api+'spaces')).json()).every(s=>s.building==='가동'));
  assert.equal((await request(url.replace('가동','나동'))).status,403);
  assert.equal((await request(url+'&revision=1')).status,404);
  assert.equal(await (await request(url.replace('1층','2층'))).json(),null);
  const original=await (await request(url)).json();assert.equal(original.revision,2);
  const edit={revision:2,index:0,box:[.2,.3,.2,.2]};
  assert.equal((await request(url,'staff',edit)).status,403);
  assert.equal((await request(url,'admin',{...edit,box:[0,0,2,1]})).status,400);
  const statuses=await Promise.all([request(url,'admin',edit),request(url,'admin',edit)]);
  assert.deepEqual(statuses.map(r=>r.status).sort(),[200,409]);
  const changed=await (await request(url)).json();
  assert.equal(changed.revision,3);assert.deepEqual(changed.zones[0].box,edit.box);
  assert.deepEqual(changed.walls,original.walls);
  await new Promise(resolve=>server.close(resolve));
  const restored=mkdtempSync(join(tmpdir(),'drawing-restore-'));
  copyFileSync(join(dir,'map-trial.sqlite'),join(restored,'map-trial.sqlite'));
  const db=new DatabaseSync(join(restored,'map-trial.sqlite'));
  const records=db.prepare('SELECT revision,zones FROM drawings WHERE building=? ORDER BY revision').all('가동');
  assert.equal(records.length,3);assert.deepEqual(JSON.parse(records[1].zones),original.zones);
  assert.deepEqual(JSON.parse(records[2].zones),changed.zones);db.close();
});