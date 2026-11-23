import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const entry = '/modules/map3d/';
const api = '/api/v1/map3d/';
const catalogue = [
  {building:'가동',floor:'1층'}, {building:'가동',floor:'2층'}, {building:'나동',floor:'1층'}
];
function zones(split) {
  return [
    {name:'자료실',layer:'건축',box:[.08,.12,split-.08,.33]},
    {name:'작업실',layer:'건축',box:[split,.12,.92-split,.33]},
    {name:'설비실',layer:'기계',box:[.08,.60,.45,.27]},
    {name:'창고',layer:'건축',box:[.53,.60,.39,.27]}
  ];
}
export function start(directory, users, port=0) {
  mkdirSync(directory,{recursive:true});
  const db = new DatabaseSync(join(directory,'map-trial.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS drawings(
    id INTEGER PRIMARY KEY, building TEXT, floor TEXT, revision INTEGER, approved INTEGER,
    walls TEXT, zones TEXT, UNIQUE(building,floor,revision))`);
  const insert=db.prepare('INSERT INTO drawings(building,floor,revision,approved,walls,zones) VALUES(?,?,?,?,?,?)');
  if (!db.prepare('SELECT id FROM drawings LIMIT 1').get()) {
    db.exec('BEGIN');
    try {
      for(const [building,revision,split] of [['가동',1,.48],['가동',2,.57],['나동',1,.43]]) {
        const areas=zones(split);
        insert.run(building,'1층',revision,1,JSON.stringify(areas.map(z=>z.box)),JSON.stringify(areas));
      }
      db.exec('COMMIT');
    } catch(error) { db.exec('ROLLBACK'); throw error; }
  }
  const current=db.prepare('SELECT * FROM drawings WHERE building=? AND floor=? AND approved=1 ORDER BY revision DESC LIMIT 1');
  const latest=db.prepare('SELECT * FROM drawings WHERE building=? AND floor=? ORDER BY revision DESC LIMIT 1');
  const html=readFileSync(new URL('./viewer.html',import.meta.url),'utf8');
  const js=readFileSync(new URL('./viewer.js',import.meta.url));
  const server=http.createServer(async(req,res)=>{
    const send=(status,body,type='application/json; charset=utf-8')=>{
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});
      res.end(type.startsWith('application/json')?JSON.stringify(body):body);
    };
    try {
      const credentials=Buffer.from((req.headers.authorization||'').replace(/^Basic /,''),'base64').toString();
      const user=users.find(u=>credentials===u.name+':'+u.password);
      if(!user){res.setHeader('WWW-Authenticate','Basic realm="Map trial"');return send(401,{});}
      const url=new URL(req.url,'http://localhost');
      const admin=user.role==='admin';
      if(req.method==='GET'){
        if(url.pathname===entry || url.pathname===entry+'admin'){
          const edit=url.pathname.endsWith('admin');
          if(edit&&!admin)return send(403,{});
          return send(200,html.replace('<!--EDITOR-->',edit?'<button id="save" disabled>초안 저장</button><button id="approve" disabled>검토한 초안 승인</button>':''),'text/html; charset=utf-8');
        }
        if(url.pathname===entry+'viewer.js')return send(200,js,'text/javascript; charset=utf-8');
        if(url.pathname===api+'spaces')return send(200,catalogue.filter(s=>user.buildings.includes(s.building)));
      }
      const review=url.pathname===api+'review';
      if(review&&!admin)return send(403,{});
      if(!review&&url.pathname!==api+'drawing')return send(404,{});
      const building=url.searchParams.get('building'), floor=url.searchParams.get('floor');
      if(!user.buildings.includes(building))return send(403,{});
      if(url.searchParams.has('revision'))return send(404,{});
      if(!catalogue.some(s=>s.building===building&&s.floor===floor))return send(404,{});
      if(req.method==='GET'){
        const row=(review?latest:current).get(building,floor);
        return send(200,row?{revision:row.revision,approved:Boolean(row.approved),walls:JSON.parse(row.walls),zones:JSON.parse(row.zones)}:null);
      }
      if(req.method!=='PUT'&&!(review&&req.method==='POST'))return send(405,{});
      if(!admin||req.headers.origin!=='http://'+req.headers.host)return send(403,{});
      if(req.headers['content-type']!=='application/json')return send(415,{});
      let payload='',size=0;
      for await(const chunk of req){size+=chunk.length;if(size>2048)return send(413,{});payload+=chunk;}
      let edit;
      try{edit=JSON.parse(payload);}catch{return send(400,{});}
      if(req.method==='POST'){
        if(!Number.isInteger(edit?.revision))return send(400,{});
        const updated=db.prepare(`UPDATE drawings SET approved=1 WHERE id=(
          SELECT id FROM drawings WHERE building=? AND floor=? ORDER BY revision DESC LIMIT 1
        ) AND revision=? AND approved=0`).run(building,floor,edit.revision);
        return updated.changes?send(200,{revision:edit.revision}):send(409,{});
      }
      if(!edit||!Number.isInteger(edit.revision)||!Number.isInteger(edit.index)||
        !Array.isArray(edit.box)||edit.box.length!==4||!edit.box.every(Number.isFinite))return send(400,{});
      const [x,y,w,h]=edit.box;
      if(x<0||y<0||w<.02||h<.02||x+w>1||y+h>1)return send(400,{});
      db.exec('BEGIN IMMEDIATE');
      try{
        const row=latest.get(building,floor);
        if(!row||row.revision!==edit.revision){db.exec('ROLLBACK');return send(409,{});}
        const areas=JSON.parse(row.zones);
        if(!areas[edit.index]){db.exec('ROLLBACK');return send(400,{});}
        areas[edit.index].box=edit.box;
        insert.run(building,floor,row.revision+1,0,row.walls,JSON.stringify(areas));
        db.exec('COMMIT');
        return send(200,{revision:row.revision+1});
      }catch(error){db.exec('ROLLBACK');throw error;}
    }catch{return send(500,{});}
  });
  server.on('close',()=>db.close());
  return server.listen(port,'127.0.0.1');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const directory=process.argv[2]||mkdtempSync(join(tmpdir(),'map3d-trial-'));
  const users=['staff','admin'].map(name=>({name,role:name,buildings:['가동','나동'],password:randomBytes(12).toString('hex')}));
  const server=start(directory,users,Number(process.env.MAP_TRIAL_PORT||0));
  server.on('listening',()=>{
    console.log('시험 데이터 폴더',directory);
    for(const user of users)console.log(user.name,user.password,'http://127.0.0.1:'+server.address().port+entry+(user.role==='admin'?'admin':''));
  });
}