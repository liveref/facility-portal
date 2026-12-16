'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const kstDate=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'});\nconst kstTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const kstDateTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const api=async(path,options={})=>{
  const response=await fetch('./api'+path,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})},...options});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok)throw Error(data.error||'요청을 처리하지 못했습니다.');
  return data;
};
let employees=[],attendanceRows=[],scheduleDays=[],editingRecordId=null,currentView='overview';
const localToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const niceDate=value=>new Intl.DateTimeFormat('ko-KR',{timeZone:'UTC',month:'long',day:'numeric',weekday:'short'}).format(new Date(value+'T12:00:00Z'));
const shortDate=value=>new Intl.DateTimeFormat('ko-KR',{timeZone:'UTC',month:'2-digit',day:'2-digit',weekday:'short'}).format(new Date(value+'T12:00:00Z'));
const fmtTime=value=>value?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value)):'—';
const fmtDateTime=value=>value?kstDateTime.format(new Date(value)):'—';
const addDays=(value,amount)=>{const date=new Date(value+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+amount);return date.toISOString().slice(0,10);};
function message(id,text,kind=''){const node=$(id);node.textContent=text;node.classList.toggle('success',kind==='success');node.classList.toggle('error',kind==='error');}
function stateClass(state){if(state==='근무 중')return 'working';if(state==='지각'||state==='지각 후 퇴근')return 'late';if(state==='결근'||state==='퇴근 미기록')return 'absent';if(state==='출근 예정')return 'upcoming';if(state==='기준일 미설정')return 'unset';return 'off';}
function tick(){const now=new Date();$('todayDate').textContent=kstDate.format(now);$('liveClock').textContent=kstTime.format(now);if(!$('adminApp').hidden)$('adminToday').textContent=fmtDateTime(now);}
function showStaff(){ $('staffApp').hidden=false;$('adminLoginView').hidden=true;$('adminApp').hidden=true; }
function showLogin(){ $('staffApp').hidden=true;$('adminLoginView').hidden=false;$('adminApp').hidden=true;$('adminPassword').focus(); }
function showAdmin(){ $('staffApp').hidden=true;$('adminLoginView').hidden=true;$('adminApp').hidden=false;openView('overview'); }
async function loadEmployees(){
  const data=await api('/employees');employees=data.employees.filter(person=>person.active);
  $('employee').innerHTML='<option value="" selected disabled>직원을 선택하세요</option>'+employees.map(person=>'<option value="'+person.id+'">'+esc(person.name)+' · '+esc(person.role)+'</option>').join('');
  if(!employees.length)$('employee').innerHTML='<option value="">등록된 직원이 없습니다.</option>';
}
function localInput(value){if(!value)return '';const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));const get=name=>parts.find(part=>part.type===name).value;return get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour')+':'+get('minute');}
async function loadMyStatus(){
  const data=await api('/my-status'),open=data.open;
  $('statusStrip').classList.toggle('off',!open);
  $('clockState').textContent=open?'현재 근무 중':'출근 전';
  $('lastClock').textContent=open?'출근 '+fmtTime(open.clock_in):'';
  $('clockButton').textContent=open?'퇴근 기록하기':'출근 기록하기';
  $('clockButton').classList.toggle('out',Boolean(open));
  $('clockButton').disabled=false;
  $('recentRecords').innerHTML=data.recent.length?data.recent.map(record=>'<div class="recent-row"><span>'+esc(record.work_date)+'</span><span><time>'+esc(fmtTime(record.clock_in))+'</time> – <time>'+esc(fmtTime(record.clock_out))+'</time></span></div>').join(''):'<p class="empty-note">아직 기록이 없습니다.</p>';
}
async function loginEmployee(event){
  event.preventDefault();
  const button=$('employeeLogin');button.disabled=true;message('staffMessage','인증 중입니다.');
  try{
    const person=employees.find(item=>String(item.id)===$('employee').value);
    if(!person)throw Error('직원 이름을 선택해 주세요.');
    const result=await api('/employee/login',{method:'POST',body:JSON.stringify({employeeId:person.id,pin:$('pin').value})});
    $('employeeName').textContent=result.name;$('employeeRole').textContent=person.role;
    $('personInitial').textContent=result.name.slice(0,1);$('authFields').hidden=true;$('clockPanel').hidden=false;$('pin').value='';
    message('staffMessage','본인 확인이 완료되었습니다.','success');await loadMyStatus();
  }catch(error){message('staffMessage',error.message,'error');$('pin').select();}
  finally{button.disabled=false;}
}
async function logout(){
  try{await api('/logout',{method:'POST',body:'{}'});}catch{}
  $('authFields').hidden=false;$('clockPanel').hidden=true;$('pin').value='';message('staffMessage','');
  showStaff();
}
async function clockAction(){
  const button=$('clockButton');button.disabled=true;
  try{const result=await api('/clock',{method:'POST',body:'{}'});message('staffMessage',result.message+' '+result.time,'success');await loadMyStatus();}
  catch(error){message('staffMessage',error.message,'error');if(error.message.indexOf('인증')>=0)await logout();}
  finally{button.disabled=false;}
}
function feedback(text,kind=''){message('adminFeedback',text,kind);}
function openView(view){
  currentView=view;
  document.querySelectorAll('.nav-item').forEach(button=>button.classList.toggle('active',button.dataset.view===view));
  document.querySelectorAll('.admin-view').forEach(section=>section.hidden=section.id!=='view-'+view);
  const titles={overview:'근태 현황',schedule:'교대 일정',records:'출퇴근 기록',employees:'직원 관리'};
  $('adminPageTitle').textContent=titles[view];feedback('');
  if(view==='overview')loadDashboard();
  if(view==='schedule'){if(!$('scheduleStart').value)$('scheduleStart').value=localToday();loadSchedule();loadSettings();}
  if(view==='records')loadRecords();
  if(view==='employees')renderEmployees();
}
async function loadDashboard(){
  try{
    const data=await api('/admin/dashboard'),list=data.employees;
    $('adminToday').textContent=data.date+' · KST';
    $('scheduledEmployees').textContent=list.filter(person=>person.schedule).length;
    $('workingEmployees').textContent=list.filter(person=>person.onDuty).length;
    $('lateEmployees').textContent=list.filter(person=>person.status==='지각'||person.status==='지각 후 퇴근').length;
    $('absentEmployees').textContent=list.filter(person=>person.status==='결근').length;
    $('staffRows').innerHTML=list.map(person=>'<tr><td><strong>'+esc(person.name)+'</strong></td><td>'+esc(person.role)+'</td><td>'+esc(person.scheduleLabel)+'</td><td><span class="state-pill '+stateClass(person.status)+'">'+esc(person.status)+'</span></td><td>'+esc(fmtTime(person.clockIn))+'</td><td>'+(person.recordId?'<button class="small-action" data-open-records type="button">기록 보기</button>':'<span class="muted">—</span>')+'</td></tr>').join('');
    $('staffRows').querySelectorAll('[data-open-records]').forEach(button=>button.addEventListener('click',()=>openView('records')));
    $('dashboardUpdated').textContent='갱신 '+kstTime.format(new Date());
  }catch(error){feedback(error.message,'error');}
}
function renderSchedule(data){
  scheduleDays=data.days;$('scheduleRange').textContent=shortDate(data.days[0].date)+' – '+shortDate(data.days[data.days.length-1].date);
  $('scheduleGrid').innerHTML='<table><thead><tr><th>직원</th>'+data.days.map(day=>'<th>'+esc(shortDate(day.date))+'</th>').join('')+'</tr></thead><tbody>'+data.employees.map(person=>'<tr><th scope="row"><strong>'+esc(person.name)+'</strong><small>'+esc(person.role)+'</small></th>'+data.days.map(day=>{const shift=day.employees.find(item=>item.id===person.id);return '<td><span class="shift-chip '+(shift.unknown?'unset':shift.schedule?'':'off')+'">'+esc(shift.label)+'</span></td>';}).join('')+'</tr>').join('')+'</tbody></table>';
  $('scheduleDaySelect').innerHTML=data.days.map((day,index)=>'<option value="'+index+'">'+esc(niceDate(day.date))+'</option>').join('');
  renderScheduleDay(0);
  $('scheduleNote').textContent=data.anchorDate?'격일 근무는 '+data.anchorDate+' 기준일을 반영합니다.':'격일 교대 일정은 기준일을 확인한 뒤 표시됩니다.';
}
function renderScheduleDay(index){
  const day=scheduleDays[index];if(!day)return;
  $('scheduleDayList').innerHTML=day.employees.map(person=>'<div class="schedule-person"><div><strong>'+esc(person.name)+'</strong><small>'+esc(person.role)+'</small></div><span class="shift-chip '+(person.unknown?'unset':person.schedule?'':'off')+'">'+esc(person.label)+'</span></div>').join('');
}
async function loadSchedule(){
  try{
    const from=$('scheduleStart').value||localToday(),data=await api('/admin/schedule?from='+encodeURIComponent(from));
    renderSchedule(data);
  }catch(error){feedback(error.message,'error');}
}
async function loadSettings(){
  try{const data=await api('/admin/settings');$('anchorDate').value=data.anchorDate||'';$('anchorHelp').textContent=data.anchorDate?'현재 기준일은 '+data.anchorDate+'입니다. 실제 교대표와 대조한 뒤 변경하세요.':'실제 기준일을 입력하기 전에는 기전직원과 경비원의 격일 일정을 계산하지 않습니다.';}
  catch(error){feedback(error.message,'error');}
}
async function saveAnchor(){
  const value=$('anchorDate').value;
  if(!value){feedback('실제 교대표의 기준일을 입력해 주세요.','error');return;}
  try{await api('/admin/anchor',{method:'POST',body:JSON.stringify({date:value})});feedback('교대 기준일을 저장했습니다.','success');await Promise.all([loadDashboard(),loadSchedule(),loadSettings()]);}
  catch(error){feedback(error.message,'error');}
}
function renderEditForm(record){
  return '<tr class="edit-row"><td colspan="7"><form class="edit-form" data-edit-form="'+record.id+'"><div class="edit-fields"><label>출근 시각<input name="clockIn" type="datetime-local" value="'+esc(localInput(record.clock_in))+'" required></label><label>퇴근 시각<input name="clockOut" type="datetime-local" value="'+esc(localInput(record.clock_out))+'"></label><label class="reason-field">정정 사유<input name="reason" type="text" minlength="3" maxlength="240" placeholder="예: 단말기 기록 오류 확인" required></label></div><div class="edit-actions"><button class="button button-dark" type="submit">정정 저장</button><button class="small-action" data-cancel-edit type="button">취소</button></div><p class="edit-help">퇴근 시각을 비워 두면 현재 근무 중인 기록으로 저장합니다.</p></form></td></tr>';
}
function renderRecords(){
  $('recordRows').innerHTML=attendanceRows.length?attendanceRows.map(record=>{
    const status=record.clock_out?'완료':'퇴근 전';
    return '<tr><td>'+esc(record.work_date)+'</td><td><strong>'+esc(record.name)+'</strong></td><td>'+esc(record.role)+'</td><td>'+esc(fmtDateTime(record.clock_in))+'</td><td>'+esc(fmtDateTime(record.clock_out))+'</td><td><span class="state-pill '+(record.clock_out?'off':'working')+'">'+status+'</span></td><td><button class="small-action" data-edit-id="'+record.id+'" type="button">기록 정정</button></td></tr>'+(editingRecordId===record.id?renderEditForm(record):'');
  }).join(''):'<tr><td colspan="7" class="empty-cell">저장된 출퇴근 기록이 없습니다.</td></tr>';
}
function auditReason(value){
  try{const data=JSON.parse(value);if(data&&data.reason)return data.reason+' · 출근 '+fmtDateTime(data.before.clockIn)+' → '+fmtDateTime(data.after.clockIn)+' · 퇴근 '+fmtDateTime(data.before.clockOut)+' → '+fmtDateTime(data.after.clockOut);}catch{}
  return value||'—';
}
async function loadRecords(){
  try{
    const [records,audit]=await Promise.all([api('/admin/records'),api('/admin/audit')]);
    attendanceRows=records.rows;editingRecordId=null;renderRecords();
    $('auditRows').innerHTML=audit.rows.length?audit.rows.map(row=>'<tr><td>'+esc(fmtDateTime(row.created_at))+'</td><td>'+esc(row.action==='record_correction'?'출퇴근 정정':row.action==='anchor_date'?'교대 기준일 변경':row.action==='pin'?'PIN 설정':row.action)+'</td><td>'+esc(row.target_id==null?'—':'직원 / 기록 '+row.target_id)+'</td><td class="audit-reason">'+esc(auditReason(row.reason))+'</td></tr>').join(''):'<tr><td colspan="4" class="empty-cell">관리자 변경 내역이 없습니다.</td></tr>';
  }catch(error){feedback(error.message,'error');}
}
async function submitCorrection(form){
  const values=new FormData(form),recordId=Number(form.dataset.editForm),clockIn=values.get('clockIn'),clockOut=values.get('clockOut'),reason=String(values.get('reason')||'').trim();
  if(!clockIn||reason.length<3){feedback('출근 시각과 3자 이상의 정정 사유를 입력해 주세요.','error');return;}
  if(clockOut&&new Date(clockOut)<=new Date(clockIn)){feedback('퇴근 시각은 출근 시각보다 뒤여야 합니다.','error');return;}
  try{
    await api('/admin/record-correction',{method:'POST',body:JSON.stringify({recordId,clockIn,clockOut,reason})});
    editingRecordId=null;feedback('출퇴근 기록을 정정하고 변경 내역을 저장했습니다.','success');
    const [records,audit]=await Promise.all([api('/admin/records'),api('/admin/audit')]);
    attendanceRows=records.rows;renderRecords();
    $('auditRows').innerHTML=audit.rows.length?audit.rows.map(row=>'<tr><td>'+esc(fmtDateTime(row.created_at))+'</td><td>'+esc(row.action==='record_correction'?'출퇴근 정정':row.action==='anchor_date'?'교대 기준일 변경':row.action==='pin'?'PIN 설정':row.action)+'</td><td>'+esc(row.target_id==null?'—':'직원 / 기록 '+row.target_id)+'</td><td class="audit-reason">'+esc(auditReason(row.reason))+'</td></tr>').join(''):'<tr><td colspan="4" class="empty-cell">관리자 변경 내역이 없습니다.</td></tr>';
  }catch(error){feedback(error.message,'error');}
}
function renderEmployees(){
  $('employeeManagement').innerHTML=employees.map(person=>'<div class="employee-manage-row"><div class="employee-manage-info"><span class="mini-avatar">'+esc(person.name.slice(0,1))+'</span><div><strong>'+esc(person.name)+'</strong><small>'+esc(person.role)+'</small></div></div><span class="pin-state">'+(person.pin_set?'PIN 등록':'PIN 미등록')+'</span><form class="pin-form" data-pin-form="'+person.id+'"><label class="visually-hidden" for="pin-'+person.id+'">'+esc(person.name)+' PIN</label><input id="pin-'+person.id+'" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" maxlength="8" placeholder="숫자 PIN" required><button class="small-action" type="submit">'+(person.pin_set?'변경':'설정')+'</button></form></div>').join('');
}
async function savePin(form){
  const id=Number(form.dataset.pinForm),pin=new FormData(form).get('pin');
  try{await api('/admin/pin',{method:'POST',body:JSON.stringify({id,pin})});feedback('직원 PIN을 저장했습니다.','success');const data=await api('/employees');employees=data.employees.filter(person=>person.active);renderEmployees();}catch(error){feedback(error.message,'error');}
}
async function start(){
  $('employeeLoginForm').addEventListener('submit',loginEmployee);
  $('adminLoginForm').addEventListener('submit',async event=>{event.preventDefault();const button=$('adminLoginButton');button.disabled=true;message('adminMessage','로그인 중.');try{await api('/admin/login',{method:'POST',body:JSON.stringify({password:$('adminPassword').value})});$('adminPassword').value='';showAdmin();}catch(error){message('adminMessage',error.message,'error');}finally{button.disabled=false;}});
  $('adminOpen').addEventListener('click',showLogin);$('backToStaff').addEventListener('click',showStaff);
  $('employeeLogout').addEventListener('click',logout);$('clockButton').addEventListener('click',clockAction);
  $('adminLogout').addEventListener('click',async()=>{await logout();});
  document.querySelectorAll('.nav-item').forEach(button=>button.addEventListener('click',()=>openView(button.dataset.view)));
  $('refreshDashboard').addEventListener('click',loadDashboard);$('saveAnchor').addEventListener('click',saveAnchor);
  $('scheduleStart').addEventListener('change',loadSchedule);
  $('previousWeek').addEventListener('click',()=>{$('scheduleStart').value=addDays($('scheduleStart').value||localToday(),-7);loadSchedule();});
  $('nextWeek').addEventListener('click',()=>{$('scheduleStart').value=addDays($('scheduleStart').value||localToday(),7);loadSchedule();});
  $('scheduleDaySelect').addEventListener('change',event=>renderScheduleDay(Number(event.target.value)));
  $('recordRows').addEventListener('click',event=>{const edit=event.target.closest('[data-edit-id]'),cancel=event.target.closest('[data-cancel-edit]');if(edit){editingRecordId=Number(edit.dataset.editId);renderRecords();}if(cancel){editingRecordId=null;renderRecords();}});
  $('recordRows').addEventListener('submit',event=>{const form=event.target.closest('[data-edit-form]');if(form){event.preventDefault();submitCorrection(form);}});
  $('employeeManagement').addEventListener('submit',event=>{const form=event.target.closest('[data-pin-form]');if(form){event.preventDefault();savePin(form);}});
  $('scheduleStart').value=localToday();tick();setInterval(tick,1000);
  try{
    await loadEmployees();
    const current=await api('/me');
    if(current.session&&current.session.kind==='admin'){showAdmin();return;}
    if(current.session&&current.session.kind==='employee'){
      const person=employees.find(item=>item.id===current.session.employeeId);
      if(person){$('employee').value=String(person.id);$('employeeName').textContent=person.name;$('employeeRole').textContent=person.role;$('personInitial').textContent=person.name.slice(0,1);$('authFields').hidden=true;$('clockPanel').hidden=false;await loadMyStatus();return;}
    }
    showStaff();
  }catch(error){message('staffMessage',error.message,'error');showStaff();}
}
start();