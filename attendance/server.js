'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const PORT=+(process.env.PORT||3001),BASE=(process.env.BASE_PATH||'/attendance').replace(/\/$/,''),DB=process.env.DB_PATH||path.join(__dirname,'data','attendance.db'),ADMIN=process.env.ADMIN_PASSWORD;
if(!ADMIN||ADMIN.length<12)throw Error('Set ADMIN_PASSWORD (12+ chars)');
fs.mkdirSync(path.dirname(DB),{recursive:true});
const db=new DatabaseSync(DB);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
db.exec("CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY,name TEXT,role TEXT,shift_type TEXT,pin_salt TEXT,pin_hash TEXT,active INTEGER DEFAULT 1);CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY,employee_id INTEGER REFERENCES employees(id),work_date TEXT,clock_in TEXT,clock_out TEXT,created_at TEXT,updated_at TEXT);CREATE INDEX IF NOT EXISTS ix_attendance_emp ON attendance(employee_id,work_date);CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY,actor TEXT,action TEXT,target_id INTEGER,reason TEXT,created_at TEXT);");
const initial=[['관리소장','관리','day'],['미화원 1','미화','day'],['미화원 2','미화','day'],['기전직원 1','기전','alternate'],['기전직원 2','기전','alternate'],['경비원 1','경비','alternate'],['경비원 2','경비','alternate']];
if(!db.prepare('SELECT COUNT(*) n FROM employees').get().n){const insert=db.prepare('INSERT INTO employees(name,role,shift_type) VALUES(?,?,?)');initial.forEach(person=>insert.run(...person));}
const get=key=>db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value;
const put=(key,value)=>db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,value);
if(!get('anchor_date'))put('anchor_date','');
else if(get('anchor_date')==='2026-12-16'&&!db.prepare("SELECT 1 FROM audit_log WHERE action='anchor_date' LIMIT 1").get())put('anchor_date','');
const sessions=new Map(),fails=new Map(),iso=()=>new Date().toISOString();
const kstDate=value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(value||new Date());
function local(){return{date:kstDate(),time:new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date())};}
function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return false;const date=new Date(value+'T00:00:00Z');return !Number.isNaN(date.valueOf())&&date.toISOString().slice(0,10)===value;}
function addDays(value,count){const date=new Date(value+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+count);return date.toISOString().slice(0,10);}
function plan(employee,date){
  if(employee.shift_type==='day')return employee.role==='관리'?{start:'09:00',end:'18:00',endNext:false}:{start:'08:00',end:'15:30',endNext:false};
  const anchor=get('anchor_date');if(!anchor||!validDate(anchor))return null;
  const days=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(anchor+'T00:00:00Z'))/86400000);
  const first=employee.role==='기전'?4:6,on=((days%2)+2)%2===(employee.id===first?0:1);
  return on?{start:employee.role==='기전'?'07:30':'05:00',end:employee.role==='기전'?'07:30':'05:00',endNext:true}:null;
}
function scheduleLabel(schedule){return schedule?schedule.start+' – '+schedule.end+(schedule.endNext?' 익일':''):'휴무';}
function shiftBounds(date,schedule){
  const start=Date.parse(date+'T'+schedule.start+':00+09:00');
  const endDate=schedule.endNext?addDays(date,1):date;
  const end=Date.parse(endDate+'T'+schedule.end+':00+09:00');
  return{start,end};
}
function statusFor(employee,date,now){
  const schedule=plan(employee,date);
  const todayRecord=db.prepare('SELECT id,clock_in,clock_out,work_date FROM attendance WHERE employee_id=? AND work_date=? ORDER BY id DESC LIMIT 1').get(employee.id,date);
  const open=db.prepare('SELECT id,clock_in,clock_out,work_date FROM attendance WHERE employee_id=? AND clock_out IS NULL ORDER BY id DESC LIMIT 1').get(employee.id);
  if(open){
    const openSchedule=plan(employee,open.work_date);
    const bounds=openSchedule&&shiftBounds(open.work_date,openSchedule);
    if(bounds&&now>=bounds.end)return{status:'퇴근 미기록',onDuty:false,clockIn:open.clock_in,recordId:open.id,schedule,scheduleLabel:scheduleLabel(schedule)};
    const unknown=employee.shift_type==='alternate'&&!get('anchor_date');
    const late=Boolean(bounds&&Date.parse(open.clock_in)>bounds.start);
    const label=unknown&&open.work_date===date?'기준일 확인 필요':open.work_date===date?scheduleLabel(schedule):'전일 시작 근무';
    return{status:late?'지각':'근무 중',onDuty:true,clockIn:open.clock_in,recordId:open.id,schedule,scheduleLabel:label};
  }
  if(todayRecord){
    if(!schedule){
      const unknown=employee.shift_type==='alternate'&&!get('anchor_date');
      return{status:todayRecord.clock_out?'출근 기록 완료':'근무 중',onDuty:!todayRecord.clock_out,clockIn:todayRecord.clock_in,recordId:todayRecord.id,schedule:null,scheduleLabel:unknown?'기준일 확인 필요':'휴무'};
    }
    const bounds=shiftBounds(date,schedule),late=Date.parse(todayRecord.clock_in)>bounds.start;
    return{status:late?(todayRecord.clock_out?'지각 후 퇴근':'지각'):(todayRecord.clock_out?'퇴근 완료':'근무 중'),onDuty:!todayRecord.clock_out,clockIn:todayRecord.clock_in,recordId:todayRecord.id,schedule,scheduleLabel:scheduleLabel(schedule)};
  }
  if(employee.shift_type==='alternate'&&!get('anchor_date'))return{status:'기준일 미설정',onDuty:false,clockIn:null,recordId:null,schedule:null,scheduleLabel:'기준일 확인 필요'};
  if(!schedule)return{status:'휴무',onDuty:false,clockIn:null,recordId:null,schedule:null,scheduleLabel:'휴무'};
  const bounds=shiftBounds(date,schedule);
  if(now<bounds.start)return{status:'출근 예정',onDuty:false,clockIn:null,recordId:null,schedule,scheduleLabel:scheduleLabel(schedule)};
  if(now<bounds.end)return{status:'지각',onDuty:false,clockIn:null,recordId:null,schedule,scheduleLabel:scheduleLabel(schedule)};
  return{status:'결근',onDuty:false,clockIn:null,recordId:null,schedule,scheduleLabel:scheduleLabel(schedule)};
}
const hashPin=(pin,salt)=>crypto.scryptSync(pin,salt,64).toString('hex');
const safeEqual=(left,right)=>{const a=Buffer.from(left),b=Buffer.from(right);return a.length===b.length&&crypto.timingSafeEqual(a,b);};
function json(res,status,payload,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(payload));}
function session(req){const match=(req.headers.cookie||'').match(/att_session=([a-f0-9]+)/),value=match&&sessions.get(match[1]);if(!value||value.exp<Date.now())return null;return value;}
function setCookie(res,token){res.setHeader('Set-Cookie','att_session='+token+'; HttpOnly; SameSite=Strict; Path='+BASE+'; Max-Age=28800'+(process.env.SECURE_COOKIE==='false'?'':'; Secure'));}
function clearCookie(res){res.setHeader('Set-Cookie','att_session=; HttpOnly; SameSite=Strict; Path='+BASE+'; Max-Age=0'+(process.env.SECURE_COOKIE==='false'?'':'; Secure'));}
function readBody(req){return new Promise((resolve,reject)=>{let body='';req.on('data',chunk=>{body+=chunk;if(body.length>12000)reject(Error('Too large'));});req.on('end',()=>{try{resolve(body?JSON.parse(body):{});}catch{reject(Error('Invalid JSON'));}});});}
function audit(action,id,reason){db.prepare('INSERT INTO audit_log(actor,action,target_id,reason,created_at) VALUES(?,?,?,?,?)').run('admin',action,id,reason,iso());}
function seoulTimestamp(value){
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(value||'')))return null;
  const date=value.slice(0,10),time=value.slice(11);
  if(!validDate(date))return null;
  const result=new Date(value+':00+09:00');
  if(Number.isNaN(result.valueOf()))return null;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(result);
  const getPart=type=>parts.find(item=>item.type===type).value;
  if(getPart('year')+'-'+getPart('month')+'-'+getPart('day')+'T'+getPart('hour')+':'+getPart('minute')!==date+'T'+time)return null;
  return result.toISOString();
}
const publicDir=path.join(__dirname,'public'),mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8'};
http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://local'),pathname=decodeURIComponent(url.pathname);
    if(pathname===BASE){res.writeHead(302,{Location:BASE+'/'});return res.end();}
    if(!pathname.startsWith(BASE+'/')){res.writeHead(404);return res.end();}
    const route=pathname.slice(BASE.length);
    if(route==='/api/employees'&&req.method==='GET')return json(res,200,{employees:db.prepare('SELECT id,name,role,shift_type,active,(pin_hash IS NOT NULL) pin_set FROM employees ORDER BY id').all()});
    if(route==='/api/me'&&req.method==='GET'){const value=session(req);return json(res,200,{session:value?{kind:value.kind,employeeId:value.id}:null});}
    if(route==='/api/admin/login'&&req.method==='POST'){
      const body=await readBody(req),key='admin:'+req.socket.remoteAddress,attempt=fails.get(key)||{count:0,until:0};
      if(attempt.until>Date.now()||!safeEqual(String(body.password||''),ADMIN)){attempt.count++;if(attempt.count>=5){attempt.count=0;attempt.until=Date.now()+600000;}fails.set(key,attempt);return json(res,401,{error:'비밀번호 오류 또는 잠금 상태입니다.'});}
      fails.delete(key);const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{kind:'admin',exp:Date.now()+28800000});setCookie(res,token);return json(res,200,{ok:true});
    }
    if(route==='/api/employee/login'&&req.method==='POST'){
      const body=await readBody(req),employee=db.prepare('SELECT * FROM employees WHERE id=? AND active=1').get(+body.employeeId);
      if(!employee||!employee.pin_hash||!/^\d{4,8}$/.test(String(body.pin||''))||!safeEqual(hashPin(String(body.pin),employee.pin_salt),employee.pin_hash))return json(res,401,{error:'직원 또는 PIN을 확인해 주세요.'});
      const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{kind:'employee',id:employee.id,exp:Date.now()+1800000});setCookie(res,token);return json(res,200,{ok:true,name:employee.name});
    }
    if(route==='/api/logout'&&req.method==='POST'){const match=(req.headers.cookie||'').match(/att_session=([a-f0-9]+)/);if(match)sessions.delete(match[1]);clearCookie(res);return json(res,200,{ok:true});}
    if(route==='/api/clock'&&req.method==='POST'){
      const value=session(req);if(!value||value.kind!=='employee')return json(res,401,{error:'직원 인증이 필요합니다.'});
      const employee=db.prepare('SELECT * FROM employees WHERE id=? AND active=1').get(value.id),open=db.prepare('SELECT * FROM attendance WHERE employee_id=? AND clock_out IS NULL ORDER BY id DESC LIMIT 1').get(value.id),now=local(),timestamp=iso();
      if(open){db.prepare('UPDATE attendance SET clock_out=?,updated_at=? WHERE id=?').run(timestamp,timestamp,open.id);return json(res,200,{action:'out',message:'퇴근이 기록되었습니다.',time:now.time});}
      db.prepare('INSERT INTO attendance(employee_id,work_date,clock_in,created_at,updated_at) VALUES(?,?,?,?,?)').run(employee.id,now.date,timestamp,timestamp,timestamp);return json(res,200,{action:'in',message:'출근이 기록되었습니다.',time:now.time});
    }
    if(route==='/api/my-status'&&req.method==='GET'){
      const value=session(req);if(!value||value.kind!=='employee')return json(res,401,{error:'인증이 필요합니다.'});
      return json(res,200,{open:db.prepare('SELECT work_date,clock_in FROM attendance WHERE employee_id=? AND clock_out IS NULL ORDER BY id DESC LIMIT 1').get(value.id)||null,recent:db.prepare('SELECT work_date,clock_in,clock_out FROM attendance WHERE employee_id=? ORDER BY id DESC LIMIT 5').all(value.id)});
    }
    if(route.startsWith('/api/admin/')){
      const value=session(req);if(!value||value.kind!=='admin')return json(res,401,{error:'관리자 로그인이 필요합니다.'});
      if(route==='/api/admin/dashboard'&&req.method==='GET'){
        const date=local().date,now=Date.now(),people=db.prepare('SELECT * FROM employees WHERE active=1 ORDER BY id').all().map(employee=>({id:employee.id,name:employee.name,role:employee.role,...statusFor(employee,date,now)}));
        return json(res,200,{date,employees:people});
      }
      if(route==='/api/admin/schedule'&&req.method==='GET'){
        const from=url.searchParams.get('from')||local().date;if(!validDate(from))return json(res,400,{error:'일정 시작일을 확인해 주세요.'});
        const days=Array.from({length:7},(_,index)=>{const date=addDays(from,index),employees=db.prepare('SELECT id,name,role,shift_type FROM employees WHERE active=1 ORDER BY id').all().map(employee=>{const schedule=plan(employee,date),unknown=employee.shift_type==='alternate'&&!get('anchor_date');return{id:employee.id,name:employee.name,role:employee.role,schedule,unknown,label:unknown?'기준일 확인 필요':scheduleLabel(schedule)};});return{date,employees};});
        return json(res,200,{from,anchorDate:get('anchor_date')||null,employees:db.prepare('SELECT id,name,role FROM employees WHERE active=1 ORDER BY id').all(),days});
      }
      if(route==='/api/admin/settings'&&req.method==='GET')return json(res,200,{anchorDate:get('anchor_date')||null});
      if(route==='/api/admin/anchor'&&req.method==='POST'){
        const body=await readBody(req);if(!validDate(body.date))return json(res,400,{error:'기준일 날짜를 확인해 주세요.'});
        put('anchor_date',body.date);audit('anchor_date',null,'교대 기준일을 '+body.date+'로 설정');return json(res,200,{ok:true});
      }
      if(route==='/api/admin/pin'&&req.method==='POST'){
        const body=await readBody(req),id=Number(body.id),pin=String(body.pin||''),employee=db.prepare('SELECT id FROM employees WHERE id=? AND active=1').get(id);
        if(!employee||!/^\d{4,8}$/.test(pin))return json(res,400,{error:'직원 또는 PIN 형식을 확인해 주세요.'});
        const salt=crypto.randomBytes(16).toString('hex');db.prepare('UPDATE employees SET pin_salt=?,pin_hash=? WHERE id=?').run(salt,hashPin(pin,salt),id);audit('pin',id,'직원 PIN 설정');return json(res,200,{ok:true});
      }
      if(route==='/api/admin/records'&&req.method==='GET'){
        const rows=db.prepare('SELECT a.id,e.name,e.role,a.work_date,a.clock_in,a.clock_out FROM attendance a JOIN employees e ON e.id=a.employee_id ORDER BY a.id DESC LIMIT 1000').all();
        return json(res,200,{rows});
      }
      if(route==='/api/admin/record-correction'&&req.method==='POST'){
        const body=await readBody(req),recordId=Number(body.recordId),clockIn=seoulTimestamp(body.clockIn),clockOut=body.clockOut?seoulTimestamp(body.clockOut):null,reason=String(body.reason||'').trim();
        if(!Number.isInteger(recordId)||recordId<1)return json(res,400,{error:'정정할 기록을 선택해 주세요.'});
        if(!clockIn||body.clockOut&&!clockOut)return json(res,400,{error:'출퇴근 날짜와 시각을 확인해 주세요.'});
        if(clockOut&&Date.parse(clockOut)<=Date.parse(clockIn))return json(res,400,{error:'퇴근 시각은 출근 시각 이후여야 합니다.'});
        if(reason.length<3||reason.length>240)return json(res,400,{error:'정정 사유는 3~240자로 입력해 주세요.'});
        const before=db.prepare('SELECT id,employee_id,work_date,clock_in,clock_out FROM attendance WHERE id=?').get(recordId);
        if(!before)return json(res,404,{error:'출퇴근 기록을 찾을 수 없습니다.'});
        if(!clockOut&&db.prepare('SELECT id FROM attendance WHERE employee_id=? AND clock_out IS NULL AND id<>?').get(before.employee_id,recordId))return json(res,409,{error:'이 직원에게 퇴근 전 기록이 이미 있습니다.'});
        const after={work_date:kstDate(new Date(clockIn)),clock_in:clockIn,clock_out:clockOut},auditDetail=JSON.stringify({reason,before:{workDate:before.work_date,clockIn:before.clock_in,clockOut:before.clock_out},after:{workDate:after.work_date,clockIn:after.clock_in,clockOut:after.clock_out}});
        db.exec('BEGIN IMMEDIATE');
        try{db.prepare('UPDATE attendance SET work_date=?,clock_in=?,clock_out=?,updated_at=? WHERE id=?').run(after.work_date,after.clock_in,after.clock_out,iso(),recordId);audit('record_correction',recordId,auditDetail);db.exec('COMMIT');}
        catch(error){db.exec('ROLLBACK');throw error;}
        return json(res,200,{ok:true});
      }
      if(route==='/api/admin/export.csv'&&req.method==='GET'){
        const rows=db.prepare('SELECT e.name,e.role,a.work_date,a.clock_in,a.clock_out FROM attendance a JOIN employees e ON e.id=a.employee_id ORDER BY a.id DESC').all(),quote=value=>'"'+String(value??'').replace(/"/g,'""')+'"';
        const csv=['직원,직종,근무일,출근,퇴근',...rows.map(row=>[row.name,row.role,row.work_date,row.clock_in,row.clock_out].map(quote).join(','))].join('\r\n');
        res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="attendance.csv"'});return res.end('\uFEFF'+csv);
      }
      if(route==='/api/admin/audit'&&req.method==='GET')return json(res,200,{rows:db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 100').all()});
    }
    if(route==='/api/'){res.writeHead(302,{Location:BASE+'/'});return res.end();}
    const relative=route==='/'?'index.html':route.slice(1),file=path.resolve(publicDir,relative);
    if(!file.startsWith(publicDir+path.sep))return json(res,403,{error:'forbidden'});
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);});
  }catch(error){console.error(error);if(!res.headersSent)json(res,500,{error:'서버 오류'});}
}).listen(PORT,'0.0.0.0',()=>console.log('Attendance server '+PORT+' '+BASE));