'use strict';
const el=id=>document.getElementById(id);
const map=el('map'), viewport=el('viewport'), save=el('save');
let spaces=[], drawing=null, selected=-1, zoom=1, generation=0, corner=null, pending=null;
const approve=el('approve');
const endpoint=()=>'/api/v1/map3d/'+(save?'review?':'drawing?')+new URLSearchParams({building:el('building').value,floor:el('floor').value});
function options(id,items){el(id).replaceChildren(...[...new Set(items)].map(s=>new Option(s,s)));}
function svg(tag,attrs,parent=map){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);return node;
}
function rect(box,attrs,parent){
  const [x,y,w,h]=box;
  return svg('rect',{x:x*100,y:y*70,width:w*100,height:h*70,...attrs},parent);
}
function scale(value){
  zoom=Math.max(1,Math.min(4,value));
  map.style.width=zoom*100+'%';map.style.height=zoom*100+'%';
}
// Touch scrolling is native. Mouse dragging uses the same scroll viewport.
let pan=null, moved=false;
viewport.onpointerdown=e=>{
  moved=false;
  if(e.pointerType==='mouse'&&e.button===0&&zoom>1)pan=[e.clientX,e.clientY,viewport.scrollLeft,viewport.scrollTop];
};
viewport.onpointermove=e=>{
  if(!pan||!e.buttons){pan=null;return;}
  const dx=e.clientX-pan[0],dy=e.clientY-pan[1];
  if(Math.hypot(dx,dy)>4){moved=true;viewport.setPointerCapture(e.pointerId);}
  if(moved)viewport.scrollTo(pan[2]-dx,pan[3]-dy);
};
viewport.onpointerup=viewport.onpointercancel=()=>{pan=null;};
viewport.addEventListener('click',e=>{if(moved){e.stopPropagation();moved=false;}},true);
function clearSelection(){selected=-1;corner=null;pending=null;}
function choose(index,center){
  clearSelection();selected=index;render();
  if(center){
    scale(Math.max(2,zoom));
    const bounds=map.querySelector('.selected').getBoundingClientRect(), frame=viewport.getBoundingClientRect();
    viewport.scrollBy(bounds.x+bounds.width/2-frame.x-frame.width/2,bounds.y+bounds.height/2-frame.y-frame.height/2);
  }
}
function render(){
  map.replaceChildren();el('matches').replaceChildren();
  el('detail').textContent='';if(save){save.disabled=!pending;approve.disabled=!drawing||drawing.approved||Boolean(pending)||Boolean(corner);}
  if(!drawing)return;
  for(const box of drawing.walls)rect(box,{fill:'#fbfcf8',stroke:'#385766','stroke-width':1});
  const term=el('query').value.trim();
  drawing.zones.forEach((zone,i)=>{
    if(el('layer').value!=='전체'&&zone.layer!==el('layer').value)return;
    const box=i===selected&&pending?pending:zone.box;
    const group=svg('g',{class:'area'+(i===selected?' selected':'')});
    rect(box,{},group);
    svg('text',{x:(box[0]+box[2]/2)*100,y:(box[1]+box[3]/2)*70,'text-anchor':'middle'},group).textContent=zone.name;
    group.onclick=event=>{if(!(save&&selected>=0)){event.stopPropagation();choose(i,false);}};
    if(zone.name.includes(term)){
      const button=document.createElement('button');button.textContent=zone.name;
      button.onclick=()=>choose(i,!save);el('matches').append(button);
    }
  });
  if(!el('matches').children.length)el('matches').textContent='일치하는 구역이 없습니다.';
  if(selected>=0){
    const zone=drawing.zones[selected];
    el('detail').textContent=[el('building').value,el('floor').value,zone.name,zone.layer].join(' · ');
    if(save)el('detail').textContent+=' — 도면에서 구역의 두 대각 꼭짓점을 차례로 선택하세요.';
  }
}
map.addEventListener('click',event=>{
  if(!save||selected<0||!drawing)return;
  const pos=new DOMPoint(event.clientX,event.clientY).matrixTransform(map.getScreenCTM().inverse());
  const point=[pos.x/100,pos.y/70];
  if(point.some(n=>n<0||n>1))return;
  if(!corner){corner=point;pending=null;save.disabled=true;approve.disabled=true;el('status').textContent='반대쪽 꼭짓점을 선택하세요.';return;}
  const [a,b]=corner;corner=null;
  const box=[Math.min(a,point[0]),Math.min(b,point[1]),Math.abs(a-point[0]),Math.abs(b-point[1])];
  pending=box[2]>=.02&&box[3]>=.02?box:null;
  el('status').textContent=pending?'선택 범위를 확인한 뒤 저장하세요.':'구역이 너무 작습니다. 두 점을 다시 선택하세요.';render();
});
async function load(){
  const token=++generation;drawing=null;clearSelection();scale(1);render();
  el('status').textContent='도면을 불러오는 중입니다.';
  try{
    const response=await fetch(endpoint());if(!response.ok)throw Error();
    const data=await response.json();if(token!==generation)return;
    drawing=data;render();el('status').textContent=data?'시험 도면 · 개정 '+data.revision+(data.approved?' · 승인본':' · 검토 대기'):'이 층에는 승인된 도면이 없습니다.';
  }catch{if(token===generation)el('status').textContent='도면을 불러오지 못했습니다. 연결을 확인하고 다시 조회하세요.';}
}
function floors(){options('floor',spaces.filter(s=>s.building===el('building').value).map(s=>s.floor));return load();}
el('building').onchange=floors;el('floor').onchange=load;
el('layer').onchange=()=>{clearSelection();render();};el('query').oninput=render;
el('minus').onclick=()=>scale(zoom/1.5);el('plus').onclick=()=>scale(zoom*1.5);
el('reset').onclick=()=>{scale(1);viewport.scrollTo(0,0);};
if(approve)approve.onclick=async()=>{
  const token=generation;
  approve.disabled=true;
  try{
    const response=await fetch(endpoint(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:drawing.revision})});
    if(token!==generation)return;
    if(response.status===409){await load();el('status').textContent='개정 상태가 변경되었습니다. 최신 도면을 다시 확인하세요.';return;}
    if(!response.ok)throw Error();
    await load();
  }catch{if(token===generation){el('status').textContent='승인 결과를 확인하지 못했습니다. 새로고침해 주세요.';}}
};
if(save)save.onclick=async()=>{
  const token=generation;save.disabled=true;
  try{
    const r=await fetch(endpoint(),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:drawing.revision,index:selected,box:pending})});
    if(token!==generation)return;
    if(r.status===409){await load();el('status').textContent='개정이 변경되었습니다. 최신 도면에서 범위를 다시 선택하세요.';return;}
    if(!r.ok)throw Error();await load();
  }catch{if(token===generation){el('status').textContent='저장 결과를 확인하지 못했습니다. 다시 조회하거나 재시도하세요.';render();}}
};
(async()=>{
  try{const r=await fetch('/api/v1/map3d/spaces');if(!r.ok)throw Error();
    spaces=await r.json();options('building',spaces.map(s=>s.building));await floors();
  }catch{el('status').textContent='공간 목록을 불러오지 못했습니다. 새로고침해 주세요.';}
})();