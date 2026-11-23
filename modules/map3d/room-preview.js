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
  scene.style.maxHeight='none';scene.style.maxWidth='min(100%, 114vh)';scene.style.margin='0 auto';scene.style.aspectRatio='720 / 410';
  const note=panel.querySelector('small');
  note.textContent='평면도 기준 실내 투시도 · 높이, 마감, 채광 및 발코니 배경은 예시';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // Bake the material and daylight layers once per room, then sample them in world space.
  let surfaces, cachedRoom;
  function bakeSurfaces(w,d,h){
    let seed=7129;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const size=640;
    return Array.from({length:6},(_,side)=>{
      const tile=document.createElement('canvas');tile.width=tile.height=size;
      const g=tile.getContext('2d',{willReadFrequently:true});
      g.scale(size,size);
      const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
      function wash(x,y,r,stops){
        const grad=g.createRadialGradient(x,y,.001,x,y,r);
        stops.forEach(([p,c])=>grad.addColorStop(p,c));box(0,0,1,1,grad);
      }
      function gradient(x,y,xx,yy,stops){
        const grad=g.createLinearGradient(x,y,xx,yy);
        stops.forEach(([p,c])=>grad.addColorStop(p,c));return grad;
      }
      if(side===4){
        box(0,0,1,1,'#b69772');
        for(let j=0;j<22;j++){
          const offset=random()*.4;
          for(let k=-1;k<3;k++){
            const x=k*.4+offset,y=j/22,shade=69+random()*7;
            box(x,y,.399,1/22-.001,'hsl(33 38% '+shade+'%)');
            for(let n=0;n<28;n++){
              const sy=y+random()/22,span=.04+random()*.25,start=x+random()*(.4-span);
              g.beginPath();g.moveTo(start,sy);
              g.bezierCurveTo(start+span*.36,sy-.0018,start+span*.62,sy+.002,start+span,sy);
              g.strokeStyle=n%3?'rgba(106,75,43,.13)':'rgba(255,246,216,.32)';g.lineWidth=.0007;g.stroke();
            }
          }
        }
        box(0,0,1,1,gradient(0,0,.1,1,[[0,'#59443542'],[.8,'#fffffa00'],[1,'#fff5d635']]));
        // Daylight through the two panes, in floor coordinates.
        g.save();g.shadowBlur=11;g.shadowColor='#fff2c8';
        for(const [l,r] of [[.24,.49],[.51,.75]]){
          g.beginPath();g.moveTo(l,.995);g.lineTo(r,.995);g.lineTo(r-.19,.47);g.lineTo(l-.19,.47);
          g.closePath();g.fillStyle='rgba(255,244,208,.42)';g.fill();
        }
        g.restore();
      }else if(side===5){
        box(0,0,1,1,'#e4e0d8');wash(.48,1,.95,[[0,'#fffdf4'],[1,'#eeeae300']]);
      }else{
        box(0,0,1,1,['#e2dacf','#ece5d8','#e1dacf','#e9e2d6'][side]);
        const nearWindow=side===1?1:side===3?0:.5;
        wash(nearWindow,.60,.98,[[0,'rgba(255,255,245,.70)'],[1,'rgba(255,250,239,0)']]);
        box(0,0,1,1,gradient(0,0,1,0,[[0,'#63564330'],[.05,'#63564309'],[.20,'#63564300'],[.86,'#63564300'],[1,'#63564324']]));
        box(0,0,1,1,gradient(0,0,0,1,[[0,'#665b4f30'],[.045,'#665b4f08'],[.15,'#665b4f00'],[.93,'#665b4f00'],[1,'#665b4f28']]));
        box(0,.962,1,.038,gradient(0,.962,0,1,[[0,'#b4ab9c'],[.12,'#eee9df'],[.8,'#d8d1c6'],[1,'#aa9e8d']]));
        for(const [a,b,kind] of window.roomOpenings?.[index]?.[side]||[]){
          const width=b-a,glass=kind==='glass',y=glass?.08:.13;
          g.save();g.shadowColor='#453b2e66';g.shadowBlur=8;box(a,y,width,1-y,'#a39c8e');g.restore();
          box(a+.004,y+.005,width-.008,1-y-.005,'#faf8f0');
          if(glass){
            box(a+.014,y+.014,width-.028,1-y-.026,gradient(a,y,b,1,[[0,'#78827b'],[.18,'#a0aaa3'],[1,'#dedfd4']]));
            const l=a+.023,r=b-.023,top=y+.028,mid=(a+b)/2;
            g.save();g.beginPath();g.rect(l,top,r-l,.976-top);g.clip();
            box(l,top,r-l,1,gradient(0,top,0,.98,[[0,'#b4ccd2'],[.52,'#edf3ef'],[.72,'#f8f7ed'],[1,'#b3b5a9']]));
            // A neutral balcony recess gives depth without inventing a site-specific view.
            box(l,.68,r-l,.20,gradient(0,.68,0,.88,[[0,'#daded6'],[1,'#ecede5']]));
            box(l,.875,r-l,.12,gradient(0,.875,0,.99,[[0,'#b6bbaf'],[1,'#d6d5c6']]));
            for(const u of [.12,.83]){box(l+u*(r-l),top,.007,.77-top,'#c6cfca');box(l+u*(r-l)+.007,top,.003,.77-top,'#f3f4ed');}
            box(l,.68,r-l,.008,'#f4f5ec');box(l,.689,r-l,.003,'#c2cac4');
            const shine=gradient(l,top,r,.65,[[0,'#ffffff10'],[.36,'#ffffff38'],[.38,'#ffffff18'],[.76,'#ffffff00'],[1,'#ffffff20']]);
            box(l,top,r-l,1,shine);g.restore();
            box(mid-.009,top,.019,.974-top,gradient(mid-.009,0,mid+.01,0,[[0,'#858f88'],[.2,'#f7f7f0'],[.65,'#e9eae0'],[1,'#949d97']]));
            box(mid+.014,.52,.006,.065,'#717c76');box(mid+.016,.522,.003,.06,'#c4cac2');
            box(a+.008,.975,width-.016,.008,'#b1b7ab');box(a+.008,.986,width-.016,.004,'#7c877f');
          }else{
            box(a+.014,y+.018,width-.028,1-y-.022,gradient(a,0,b,0,[[0,'#bdaa91'],[.4,'#e2d3be'],[1,'#cfbea9']]));
            box(b-.045,.52,.012,.035,'#a59f94');box(b-.068,.527,.038,.009,'#72736c');
          }
        }
      }
      const pixels=g.getImageData(0,0,size,size);
      for(let p=0;p<pixels.data.length;p+=4){
        const grain=Math.round((random()-.5)*(side===4?5:3));
        for(let c=0;c<3;c++)pixels.data[p+c]+=grain;
      }
      return new Uint32Array(pixels.data.buffer);
    });
  }
  const painted=document.createElement('canvas');
  const paint=painted.getContext('2d');
  const layer=document.createElementNS(ns,'foreignObject');
  layer.setAttribute('width',720);layer.setAttribute('height',410);
  layer.style.pointerEvents='none';painted.style.cssText='display:block;width:720px;height:410px';layer.append(painted);
  function renderInterior(w,d,h,eye,cs,sn,ct,st,focal){
    if(cachedRoom!==index){surfaces=bakeSurfaces(w,d,h);cachedRoom=index;}
    const width=drag?480:Math.min(1200,Math.max(720,Math.round(scene.clientWidth*devicePixelRatio)));
    const height=Math.round(width*410/720);
    if(painted.width!==width||painted.height!==height){painted.width=width;painted.height=height;}
    const frame=paint.createImageData(width,height),out=new Uint32Array(frame.data.buffer);
    for(let y=0,n=0;y<height;y++){
      const up=(205-(y+.5)*410/height)/focal,forward=ct-st*up,dz=st+ct*up;
      const tz=dz===0?Infinity:((dz>0?h:0)-eye[2])/dz;
      for(let x=0;x<width;x++,n++){
        const right=((x+.5)*720/width-360)/focal;
        const dx=cs*right+sn*forward,dy=-sn*right+cs*forward;
        const tx=dx===0?Infinity:((dx>0?w/2:-w/2)-eye[0])/dx,ty=dy===0?Infinity:((dy>0?d/2:-d/2)-eye[1])/dy;
        const depth=Math.min(tx||Infinity,ty||Infinity,tz||Infinity);
        const u=(eye[0]+dx*depth)/w+.5,v=(eye[1]+dy*depth)/d+.5,z=1-(eye[2]+dz*depth)/h;
        let side,tu,tv=z;
        if(depth===tz){side=dz>0?5:4;tu=u;tv=v;}
        else if(depth===ty){side=dy>0?2:0;tu=dy>0?1-u:u;}
        else{side=dx>0?1:3;tu=dx>0?v:1-v;}
        out[n]=surfaces[side][clamp(tv*640|0,0,639)*640+clamp(tu*640|0,0,639)];
      }
    }
    paint.putImageData(frame,0,0);
    scene.insertBefore(layer,scene.querySelector('circle'));
  }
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
    renderInterior(w,d,h,eye,cs,sn,ct,st,focal);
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
  scene.onlostpointercapture=()=>{drag=null;draw();};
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