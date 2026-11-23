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
  let room, marking=false;
  function shape(tag,attrs,label){
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(label)n.textContent=label;
    scene.append(n);return n;
  }
  let drag, yaw=0, tilt=0;
  scene.style.touchAction='none';
  scene.style.background='#f2f1ed';
  scene.setAttribute('viewBox','0 0 720 410');
  scene.style.maxHeight='65vh';
  const note=panel.querySelector('small');
  note.textContent='평면도 기준 실내 투시도 · 높이와 마감은 예시';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function draw(){
    scene.replaceChildren();
    const w=room[3],d=room[4],h=Math.min(w,d)*.82;
    const eye=[0,-d*.32,h*.54], cs=Math.cos(yaw),sn=Math.sin(yaw);
    const ct=Math.cos(tilt),st=Math.sin(tilt), focal=273;
    function camera([x,y,z]){
      const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],depth=sn*dx+cs*dy;
      return [cs*dx-sn*dy,ct*dz-st*depth,ct*depth+st*dz];
    }
    function face(points,fill){
      const vertices=points.map(camera), clipped=[];
      vertices.forEach((b,i)=>{
        const a=vertices[(i+vertices.length-1)%vertices.length];
        if((a[2]>1)!==(b[2]>1)){
          const k=(1-a[2])/(b[2]-a[2]);
          clipped.push(a.map((v,j)=>v+k*(b[j]-v)));
        }
        if(b[2]>1)clipped.push(b);
      });
      if(clipped.length<3)return;
      return shape('polygon',{points:clipped.map(([x,y,z])=>[360+focal*x/z,205-focal*y/z].join(',')).join(' '),fill,'pointer-events':'none'});
    }
    const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
    const names=['도면 위쪽 벽','도면 오른쪽 벽','발코니 쪽 벽','도면 왼쪽 벽'];
    scene.insertAdjacentHTML('afterbegin','<defs><linearGradient id="gl" x2=".35" y2="1"><stop stop-color="#a8c2cf"/><stop offset=".55" stop-color="#e8f1ef"/><stop offset="1" stop-color="#cfdbd5"/></linearGradient><linearGradient id="paint" x2="0" y2="1"><stop stop-color="#e9e3da"/><stop offset=".26" stop-color="#f5f1e9"/><stop offset="1" stop-color="#d7cebf"/></linearGradient></defs>');
    face(corners.map(p=>[...p,h]),'#eeeae2');
    const wood=['#c9ab88','#d6ba98','#d3b490','#cdb08e','#d8bf9f'];
    face(corners.map(p=>[...p,0]),'#b69a7d');
    for(let row=0;row<18;row++){
      for(let col=-1;col<4;col++){
        const x0=Math.max(0,(col+(row%3)/3)/4),x1=Math.min(1,(col+1+(row%3)/3)/4);
        if(x1<=x0)continue;
        const l=(x0-.5)*w,r=(x1-.5)*w-.001*w,t=(row/18-.5)*d,b=t+d*.0548;
        face([[l,t,0],[r,t,0],[r,b,0],[l,b,0]],wood[(row*3+col+5)%5]);
      }
    }
    const pin=pins.get(room[0]);let seen=false;
    corners.forEach(([x,y],i)=>{
      const [xx,yy]=corners[(i+1)%4];
      const pos=(u,v)=>[x+(xx-x)*u,y+(yy-y)*u,h*v];
      const rect=(a,b,l,t,color)=>face([pos(a,l),pos(b,l),pos(b,t),pos(a,t)],color);
      const wall=rect(0,1,0,1,i%2?'#d9d1c4':'url(#paint)');
      if(!wall)return;
      wall.dataset.wall=i;wall.setAttribute('pointer-events','visiblePainted');
      rect(0,1,0,.035,'#b7ab99');rect(0,1,.031,.038,'#ece6d9');
      rect(0,1,.988,1,'#d2cabe');
      for(const opening of (window.roomOpenings?.[index]?.[i]||[])){
        const [a,b,kind]=opening;const glass=kind==='glass',top=glass?.92:.87;
        rect(a,b,0,top,'#847e72');rect(a+.006,b-.006,0,top-.01,'#f7f3ea');
        const l=a+.014,r=b-.014;
        rect(l,r,.014,top-.025,glass?'url(#gl)':'#c8b59d');
        if(glass){
          const m=(l+r)/2;
          rect(m-.007,m+.007,.014,top-.025,'#f6f4eb');
          rect(m+.006,m+.009,.014,top-.025,'#abaea5');
          rect(l,r,.028,.036,'#a5afa8');
          rect(l+.003,l+.012,.036,top-.025,'#aabbbd');
          rect(m-.019,m-.012,.40,.48,'#858e8a');
          rect(l,r,top-.04,top-.025,'#b7c6c9');
        }else{
          rect(l+.018,r-.018,.035,top-.05,'#d7c7b1');
          rect(r-.043,r-.012,.42,.43,'#706d65');
        }
      }
      if(pin?.i===i){
        const [px,py,pz]=camera(pos(pin.along,pin.height));
        const cx=360+focal*px/pz,cy=205-focal*py/pz;
        seen=pz>1&&cx>=0&&cx<=720&&cy>=0&&cy<=410;
        if(seen)shape('circle',{cx,cy,r:7,fill:'#c24532',stroke:'white','stroke-width':2,'pointer-events':'none'});
      }
      wall.onclick=e=>{
        if(!marking)return;
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(scene.getScreenCTM().inverse());
        const right=(p.x-360)/focal,up=(205-p.y)/focal,forward=ct-st*up;
        const dir=[cs*right+sn*forward,-sn*right+cs*forward,st+ct*up];
        const axis=i%2?0:1,dist=([x,y][axis]-eye[axis])/dir[axis];
        const hit=eye.map((v,j)=>v+dir[j]*dist);
        pins.set(room[0],{i,along:clamp(i%2?(hit[1]-y)/(yy-y):(hit[0]-x)/(xx-x),0,1),height:clamp(hit[2]/h,0,1)});
        marking=false;toggle.setAttribute('aria-pressed','false');draw();
      };
    });
    info.textContent=marking?'물이 보인 벽면을 누르세요.':pin?room[0]+' · '+names[pin.i]+' · '+(pin.height>.85?'천장 부근':pin.height<.15?'바닥 부근':'벽면')+(seen?'':' · 회전해서 확인'):'화면을 드래그해 방 안을 둘러보세요.';
  }
  scene.onpointerdown=e=>{
    if(marking)return;
    drag=[e.clientX,e.clientY,yaw,tilt];scene.setPointerCapture(e.pointerId);
  };
  scene.onpointermove=e=>{
    if(!drag)return;
    yaw=drag[2]+(drag[0]-e.clientX)*4/scene.clientWidth;
    tilt=clamp(drag[3]+(e.clientY-drag[1])*2/scene.clientHeight,-.85,.85);draw();
  };
  scene.onlostpointercapture=()=>{drag=null;};
  function openRoom(index){
    room=areas[index];yaw=-.28;tilt=-.1;marking=false;toggle.setAttribute('aria-pressed','false');
    panel.querySelector('h2').textContent=room[0]+' 실내 투시도';panel.hidden=false;draw();
  }
  panel.querySelector('#turnL').onclick=()=>{yaw-=Math.PI/2;draw();};
  panel.querySelector('#turnR').onclick=()=>{yaw+=Math.PI/2;draw();};
  toggle.onclick=()=>{marking=!marking;toggle.setAttribute('aria-pressed',String(marking));draw();};
  const entry=document.createElement('button');entry.textContent='실내 투시도 보기';entry.disabled=true;
  const buttons=[...document.querySelectorAll('#rooms button')];
  document.querySelector('#rooms').append(entry);
  let index=-1;
  function select(i){index=i;entry.disabled=false;if(!panel.hidden)openRoom(i);}
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  document.querySelectorAll('.space').forEach((r,i)=>r.addEventListener('click',()=>select(i)));
  entry.onclick=()=>{openRoom(index);panel.scrollIntoView({block:'center'});};
})();