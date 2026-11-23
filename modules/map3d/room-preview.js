// Room coordinates use the selected plan rectangle. Height is illustrative.
(() => {
  const ns = 'http://www.w3.org/2000/svg';
  const panel = document.createElement('section');
  panel.hidden = true;
  panel.innerHTML = `<h2 id="roomHeading"></h2><small>평면 비율을 적용한 간이 모델 · 천장 높이와 창·문 형상은 현장 미확인</small>
  <svg id="roomScene" viewBox="0 0 560 340" style="display:block;width:100%;height:auto;max-height:54vh;background:#f5f8f8;touch-action:pan-y" aria-label="선택한 침실의 입체 모형"></svg>
  <nav><button type="button" id="turnL">왼쪽 회전</button><button type="button" id="turnR">오른쪽 회전</button><button type="button" id="markWall" aria-pressed="false">누수 흔적 표시</button></nav><p role="status" id="wallInfo"></p><small>표시는 이 화면에서만 유지됩니다.</small>`;
  document.querySelector('main section').after(panel);
  const scene=panel.querySelector('svg'), toggle=panel.querySelector('#markWall'), info=panel.querySelector('#wallInfo');
  const pins=new Map();
  let room, angle, marking=false;
  function shape(tag,attrs,label){
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(label)n.textContent=label;
    scene.append(n);return n;
  }
  function draw(){
    scene.replaceChildren();
    const [, , ,w,d]=room, h=Math.min(w,d)*.69;
    const c=Math.cos(angle), s=Math.sin(angle);
    const factor=Math.min(450/(Math.abs(w*c)+Math.abs(d*s)),235/(.43*(Math.abs(w*s)+Math.abs(d*c))+.9*h));
    function project(x,y,z){return [280+factor*(c*x-s*y),182+factor*(.43*(s*x+c*y)-.9*(z-h*.5))];}
    const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
    const names=['도면 위쪽 벽','도면 오른쪽 벽','도면 아래쪽 벽','도면 왼쪽 벽'];
    const polygon=(p,fill)=>shape('polygon',{points:p.map(a=>a.join(',')).join(' '),fill,stroke:'#58767a','stroke-width':1.5});
    polygon(corners.map(([x,y])=>project(x,y,0)),'#d1ded7');
    let seen=false;
    corners.forEach(([x,y],i)=>{
      const [xx,yy]=corners[(i+1)%4];
      if((x+xx)*s+(y+yy)*c>=0)return;
      const a=project(x,y,0),b=project(xx,yy,0),u=project(x,y,h);
      const wall=polygon([a,b,project(xx,yy,h),u],i%2?'#c1d7d9':'#e2eae8');
      wall.dataset.wall=String(i);wall.style.cursor=marking?'crosshair':'default';
      const mid=project((x+xx)/2,(y+yy)/2,h*.82);
      shape('text',{x:mid[0],y:mid[1],'text-anchor':'middle','font-size':13,fill:'#254349','pointer-events':'none'},names[i]);
      wall.onclick=e=>{
        if(!marking)return;
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(scene.getScreenCTM().inverse());
        const clamp=n=>Math.max(0,Math.min(1,n));
        const along=clamp((p.x-a[0])/(b[0]-a[0]));
        const height=clamp((p.y-a[1]-along*(b[1]-a[1]))/(u[1]-a[1]));
        pins.set(room[0],{i,along,height});marking=false;toggle.setAttribute('aria-pressed','false');draw();
      };
      const pin=pins.get(room[0]);
      if(pin?.i===i){
        seen=true;
        const p=project(x+(xx-x)*pin.along,y+(yy-y)*pin.along,h*pin.height);
        shape('circle',{cx:p[0],cy:p[1],r:6,fill:'#bd4936',stroke:'white','stroke-width':2,'pointer-events':'none'});
      }
    });
    const pin=pins.get(room[0]);
    info.textContent=marking?'물이 보인 벽을 누르세요. 모서리 가까이 또는 천장 가까이에도 표시할 수 있습니다.':pin?
      room[0]+' · '+names[pin.i]+' · '+(pin.height>.85?'천장 부근':pin.height<.15?'바닥 부근':'벽면')+(seen?' · 누수 흔적':' · 회전하면 표시가 보입니다.'):'회전하면 다른 벽이 보입니다.';
  }
  function openRoom(index){
    room=areas[index];angle=Math.PI/4;marking=false;toggle.setAttribute('aria-pressed','false');
    panel.querySelector('h2').textContent=room[0]+' 3D';panel.hidden=false;draw();
  }
  panel.querySelector('#turnL').onclick=()=>{angle-=Math.PI/2;draw();};
  panel.querySelector('#turnR').onclick=()=>{angle+=Math.PI/2;draw();};
  toggle.onclick=()=>{marking=!marking;toggle.setAttribute('aria-pressed',String(marking));draw();};
  const entry=document.createElement('button');entry.textContent='선택한 방 3D 보기';entry.disabled=true;
  const buttons=[...document.querySelectorAll('#rooms button')];
  document.querySelector('#rooms').append(entry);
  let index=-1;
  function select(i){index=i;entry.disabled=false;if(!panel.hidden)openRoom(i);}
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  document.querySelectorAll('.space').forEach((r,i)=>r.addEventListener('click',()=>select(i)));
  entry.onclick=()=>{openRoom(index);panel.scrollIntoView({block:'center'});};
})();