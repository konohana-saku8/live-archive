import * as T from 'three';
import { paintProp } from './gate-props.js';
import { makeTraveler, makeSkiff } from './gate-traveler.js';
import { makeWishCloud } from './gate-cloud.js';
import { makeHeadland } from './gate-headland.js';
import { fallenLeaves } from './gate-world.js';

// 平滑加速段的积分。位置只取决于音轨时刻，拖动进度和掉帧不会改变路线。
function ramp(t, start, end) {
  if(t<=start)return 0;
  if(t>=end)return t-(start+end)/2;
  const u=(t-start)/(end-start);
  return (end-start)*u*u*u*(1-u/2);
}
export function glideDistance(t) {
  return 1.75*ramp(t,1.6,2.4) + .8*ramp(t,16,25) + .6*ramp(t,54,65)
    + 1.85*ramp(t,132,170) - 5*ramp(t,180,190);
}
export const journey=glideDistance(190);

// 门槛固定在 z=0、y=.96，穿门后继续沿负 z 方向走到岩岬。
const shoreLength=19.5;
export function gatePath(beat,stop,w,h,f,reduce){
  const smooth=T.MathUtils.smoothstep;
  const depth=Math.max(3.8,6.6*f/h);
  const start=stop-depth, end=4.62-shoreLength;
  const travel=(start-end)*(ramp(beat,201,204)-ramp(beat,217,220))/16;
  const z=start-travel;
  const lake=smooth(-z,depth,depth+5);
  const wide=reduce?lake:smooth(beat,226,254);
  const narrow=1-smooth(w/h,.63,1.3);
  const focal=T.MathUtils.lerp(f,Math.min(w*1.04,h*.94),lake);
  const gap=T.MathUtils.lerp(depth,T.MathUtils.lerp(6.1-1.7*narrow,8.7-2.45*narrow,wide),lake);
  const offset=T.MathUtils.lerp(.21-.25*narrow,.239-.163*narrow,wide)*lake;
  return {z,travel,lake,distance:z+gap,focal,drift:-offset*gap*w/focal,
    eye:1.57+1.25*smooth(travel,0,start+1)+.56*wide,
    horizon:h*T.MathUtils.lerp(.54,.515+.06*narrow,lake),
    speed:smooth(beat,201,204)*(1-smooth(beat,217,220))};
}

export function makeRoad(door,days,names) {
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:false});
  if(!context)throw Object.assign(new Error('WebGL 2 unavailable'),{code:'NO_WEBGL2'});
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:false});
  const info=context.getExtension('WEBGL_debug_renderer_info');
  const software=info && /swiftshader|llvmpipe/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=software?T.BasicShadowMap:T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(55,1,.08,journey+120);
  scene.fog=new T.FogExp2(0xffedde,.028);
  const sky=new T.HemisphereLight(0xfff5eb,0xb18f82,1.65);
  const key=new T.DirectionalLight(0xffe3b6,2);
  scene.add(sky,key,key.target);
  const travelers=new T.Group(), headland=makeHeadland(shoreLength);
  scene.add(travelers);
  headland.position.set(0,.96,-shoreLength);
  const walk=makeTraveler(travelers), skiff=makeSkiff(), cloud=makeWishCloud(scene);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.1,far:85});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.setScalar(software?512:1024);
  key.shadow.bias=-.00045;
  key.shadow.normalBias=.024;

  // 同一材质的石砖、灯座、柱身合并绘制。
  const stone=new T.MeshLambertMaterial(), gold=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry(), blocks=[], trim=[], bulbs=[];
  const box=(x,y,z,w,h,d,color,group=blocks)=>group.push([x,y,z,w,h,d,color]);
  function batch(list,material,cast) {
    const mesh=new T.InstancedMesh(cube,material,list.length);
    const mat=new T.Matrix4();
    list.forEach(([x,y,z,w,h,d,color],i)=>{
      mesh.setMatrixAt(i,mat.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,new T.Color(color));
    });
    mesh.castShadow=cast;
    mesh.receiveShadow=cast;
    scene.add(mesh);
    return mesh;
  }
  const length=journey+32, span=6.7;
  // 暖白石材铺面，嵌线和菱花与廊柱同节距。薄透表面覆盖镜像通道。
  const tile=document.createElement('canvas');
  tile.width=2048;tile.height=1024;
  const c=tile.getContext('2d');
  c.translate(1024,0);c.scale(1024/6.7,1024/6.7);
  c.fillStyle='#bbb6c1';c.fillRect(-7,0,14,6.7);
  c.fillStyle='#fff7eb';c.fillRect(-2.54,0,5.08,6.7);
  for(const side of [-1,1]){
    c.fillStyle='#a77a44';
    for(const x of [2.46,2.59,4.15])c.fillRect(side*x-.015,0,.03,6.7);
    c.fillStyle='#76637b';c.fillRect(side*2.72-.06,0,.12,6.7);
  }
  c.strokeStyle='#877d8555';c.lineWidth=.012;
  for(let i=0;i<4;i++)c.strokeRect(-7,i*1.675,14,1.675);
  for(const x of [-1.68,1.68])c.fillRect(x,0,.009,6.7);
  c.translate(0,3.35);c.rotate(Math.PI/4);
  c.strokeStyle='#b9965b';c.lineWidth=.024;
  for(const r of [.24,.37])c.strokeRect(-r,-r,r*2,r*2);
  const paving=new T.CanvasTexture(tile);
  paving.colorSpace=T.SRGBColorSpace;
  paving.wrapT=T.RepeatWrapping;
  paving.repeat.y=length/span;
  paving.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const floor=new T.Mesh(new T.PlaneGeometry(13.4,length),new T.MeshPhongMaterial({
    map:paving,transparent:true,opacity:.64,specular:0xffefd4,shininess:52
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.z=length/2;
  floor.receiveShadow=true;
  floor.renderOrder=-2;
  scene.add(floor);
  // 直接在石板的坐标系内画积叶、雨圈和雪沿，不另铺透明平面，避免与倒影争深度。
  const leaves=new T.CanvasTexture(fallenLeaves());
  leaves.wrapT=T.RepeatWrapping;
  leaves.anisotropy=paving.anisotropy;
  leaves.colorSpace=T.SRGBColorSpace;
  const weather=new T.Vector4();
  floor.material.onBeforeCompile=shader=>{
    shader.uniforms.seasons={value:weather};
    shader.uniforms.leafMap={value:leaves};
    shader.fragmentShader='uniform vec4 seasons;\nuniform sampler2D leafMap;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 road=(vMapUv-vec2(.5,0.))*vec2(13.4,6.7);
        float edge=abs(road.x);
        if(seasons.x>0.){
          vec4 leaf=texture2D(leafMap,vMapUv*vec2(1.,.5));
          float cover=leaf.a*seasons.x;
          diffuseColor.rgb=mix(diffuseColor.rgb,leaf.rgb,cover);
          diffuseColor.a=mix(diffuseColor.a,1.,cover);
        }
        if(seasons.y>0.){
          diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.64,.8),seasons.y);
          diffuseColor.a-=.17*seasons.y;
          vec2 grid=road*1.4;
          float seed=fract(dot(floor(grid),vec2(.317,.719)));
          float age=fract(seasons.w*1.46+seed*7.);
          vec2 center=vec2(seed,fract(seed*13.))*.34+.33;
          float ring=abs(length(fract(grid)-center)-.31*age);
          float aa=max(.012,fwidth(road.x)+fwidth(road.y));
          float ripple=(1.-smoothstep(0.,aa+.012,ring))*(1.-age)*(1.-smoothstep(.04,.14,aa))*seasons.y;
          diffuseColor.rgb+=vec3(.56,.73,.85)*ripple;
          diffuseColor.a+=.34*ripple;
        }
        if(seasons.z>0.){
          float drift=.26*sin(road.y*1.5)+.16*sin(road.y*3.7+road.x)+.07*sin(road.y*9.);
          float bank=smoothstep(1.94,2.58,edge+drift+seasons.z*.57);
          float frost=min(1.,seasons.z)*(.17+.83*bank);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.94,1.)*(.96+.08*drift),frost);
          diffuseColor.a=mix(diffuseColor.a,.93,frost);
        }
      `);
  };

  // 尖拱的两半共用同一条三次曲线。外框、金线和内肋沿中轴重复。
  const pillars=[];
  for(let z=5;z<length;z+=span){

    for(const side of [-1,1]){
      const x=side*4.85, h=5.15;
      pillars.push({x,z,h});
      box(x,h/2,z,.48,h,.48,0xfff5df);
      box(x,.12,z,.91,.24,.91,0x807482);
      box(x,.39,z,.74,.34,.74,0xd4c5b8);
      box(x,.58,z,.8,.09,.8,0xb99655);
      box(x,.7,z,.62,.16,.62,0xfff5e6);
      box(x,h,z,.96,.21,.96,0xf4e4d0);
      box(x,h-.19,z,.76,.16,.76,0xd5bda5);
      box(x,h+.15,z,1.02,.08,1.02,0xb78d4f);
      for(const y of [.8,h-.45,h-.32])box(x,y,z,.57,.052,.57,0xd3a24f);
      for(const dx of [-.21,-.12,.12,.21])box(x+dx,h/2+.17,z+.25,.037,h-1.3,.045,0xe5d5c1);
      // 朝内一面留深色石板衬托金色刻名。
      box(x-side*.244,2.25,z,.012,2.8,.46,0x664354);
      box(x,5.31,z+3.35,.46,.28,6.71,0xe9d6bf);
      box(x,5.15,z+3.35,.5,.046,6.71,0xe2af58,trim);
    }
  }

  // 只实例化镜头前约 90 米内的拱肋。每跨一根柱子复用整组。
  const vault=new T.Group();
  scene.add(vault);
  const count=14;
  function rib(inset,width,depth,material){
    const path=new T.Shape();
    const r=4.85-inset, peak=9.35-inset;
    path.moveTo(r,5.2);
    path.bezierCurveTo(r,7.1-inset,2.55,peak-.83,0,peak);
    path.lineTo(0,peak+width*1.25);
    path.bezierCurveTo(2.55,peak-.83+width,r+width,7.1-inset,r+width,5.2);
    path.closePath();
    const geometry=new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:16});
    geometry.translate(0,0,-depth/2);
    const mesh=new T.InstancedMesh(geometry,material,count*2);
    for(const side of [-1,1]){
      const m=new T.Matrix4().makeRotationY(side<0?Math.PI:0);
      for(let i=0;i<count;i++)mesh.setMatrixAt(i*2+(side>0?1:0),m.setPosition(0,0,-i*span));
    }
    mesh.userData.perBay=2;
    vault.add(mesh);
  }
  rib(.24,.48,.36,new T.MeshLambertMaterial({color:0xfff5e4}));
  rib(.18,.052,.39,new T.MeshBasicMaterial({color:0xf5c473}));
  rib(-.09,.115,.46,new T.MeshLambertMaterial({color:0xeedac0}));
  // 拱心的金环与四芒星，沿着中轴标记每一跨。
  const star=new T.Shape();
  star.moveTo(0,.48);
  star.lineTo(.057,.068);star.lineTo(.27,0);star.lineTo(.057,-.068);
  star.lineTo(0,-.48);star.lineTo(-.057,-.068);star.lineTo(-.27,0);star.lineTo(-.057,.068);
  star.closePath();
  const medallion=new T.MeshBasicMaterial({color:0xffde90});
  for(const geometry of [new T.RingGeometry(.31,.335,40),new T.ShapeGeometry(star)]){
    const mesh=new T.InstancedMesh(geometry,medallion,count);
    const m=new T.Matrix4();
    for(let i=0;i<count;i++)mesh.setMatrixAt(i,m.makeTranslation(0,8.67,-i*span));
    mesh.userData.perBay=1;
    vault.add(mesh);
  }
  // 12-24 声援里出现过的昵称刻在路旁石柱上：金漆阴刻，一柱两列，从启程处一路排到门前。
  // 只刻朝路心的一面：一面石壁正对镜头经过，一面刻字就够在整段路上读清。
  // 全部名字画进两张 2048 见方的图集；柱面只是同一平面上的贴图块，整条路只多两次绘制。
  const engravings=[];
  if(names?.length){
    const CELL_W=34, CELL_H=384, COLS=60, PER=COLS*5;
    const slots=[];
    for(const p of pillars.filter(p=>p.z<journey+8).sort((a,b)=>b.z-a.z || a.x-b.x)){
      const side=p.x>0?1:-1;
      slots.push({p,side,dx:.108},{p,side,dx:-.108});
    }
    const cells=Math.min(names.length,slots.length);
    const sheets=[];
    for(let a=0;a<Math.ceil(cells/PER);a++){
      const cv=document.createElement('canvas');
      cv.width=cv.height=2048;
      sheets.push({cv,c:cv.getContext('2d')});
    }
    for(let i=0;i<cells;i++){
      const {c}=sheets[Math.floor(i/PER)];
      const k=i%PER, ox=(k%COLS)*CELL_W, oy=Math.floor(k/COLS)*CELL_H;
      const chars=Array.from(String(names[i]));
      const pitch=Math.min(44,(CELL_H-24)/chars.length);
      const size=Math.min(30,pitch*.9);
      c.font='600 '+size.toFixed(1)+'px "Songti SC",SimSun,"Noto Serif CJK SC",serif';
      c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round';
      const grad=c.createLinearGradient(0,oy,0,oy+CELL_H);
      grad.addColorStop(0,'#ffecc6'); grad.addColorStop(.55,'#f9cd8a'); grad.addColorStop(1,'#e6a95f');
      let y=oy+(CELL_H-pitch*chars.length)/2+pitch/2;
      for(const ch of chars){
        c.lineWidth=Math.max(1.2,size*.12);
        c.strokeStyle='rgba(44,15,10,.6)';
        c.strokeText(ch,ox+CELL_W/2,y);
        c.fillStyle=grad;
        c.fillText(ch,ox+CELL_W/2,y);
        y+=pitch;
      }
    }
    sheets.forEach(({cv},a)=>{
      const from=a*PER, to=Math.min(cells,from+PER);
      const pos=[],uvs=[],idx=[];
      let vi=0;
      const quad=(p0,p1,p2,p3,u0,v0,u1,v1)=>{
        pos.push(...p0,...p1,...p2,...p3);
        uvs.push(u0,v0, u1,v0, u1,v1, u0,v1);
        idx.push(vi,vi+1,vi+2, vi,vi+2,vi+3);
        vi+=4;
      };
      for(let i=from;i<to;i++){
        const {p,side,dx}=slots[i], k=i-from, y0=1.03, y1=3.45, half=.095;
        const u0=(k%COLS)*CELL_W/2048, u1=u0+CELL_W/2048;
        const v1=1-Math.floor(k/COLS)*CELL_H/2048, v0=v1-CELL_H/2048;
        // 只刻朝路心的一面：从左往右读的方向随柱子左右翻转
        const xi=p.x-side*.252, zc=p.z+side*dx;
        const zl=zc-side*half, zr=zc+side*half;
        quad([xi,y0,zl],[xi,y0,zr],[xi,y1,zr],[xi,y1,zl],u0,v0,u1,v1);
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      geometry.setIndex(idx);
      const map=new T.CanvasTexture(cv);
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      map.needsUpdate=true;
      const material=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.03,depthWrite:false,side:T.DoubleSide});
      const mesh=new T.Mesh(geometry,material);
      mesh.renderOrder=1;
      scene.add(mesh);
      engravings.push(material);
    });
  }
  // 日期灯在相应的夜晚到达路边，按镜头速度排布。
  for(let i=0;i<days;i++){
    const z=journey-glideDistance(Math.min(190,191*i/(days-.3)))+3.8;
    const x=(i%2?1:-1)*2.78;
    box(x,.48,z,.18,1.04,.18,0x523640);
    box(x,.09,z,.49,.22,.49,0x524a51);
    for(const y of [.91,1.46])box(x,y,z,.56,.09,.56,0x613939);
    box(x,1.55,z,.37,.1,.37,0x43313a);
    box(x,1.18,z,.4,.47,.4,0xffce86,bulbs);
  }
  for(let i=0;i<6;i++){
    const z=(5-i)*.48+.24;
    box(0,.08+i*.16,z,5.4-i*.16,.16,.48,0xaf9490);
    box(0,.14+i*.16,z+.236,5.4-i*.16,.022,.02,0xffcc86,trim);
  }
  const chunks=new Map();
  for(const block of blocks){
    const index=Math.floor(block[2]/18);
    if(!chunks.has(index))chunks.set(index,[]);
    chunks.get(index).push(block);
  }
  const segments=Array.from(chunks,([index,items])=>({z:index*18,mesh:batch(items,stone,true)}));
  batch(trim,gold,false);
  const lights=batch(bulbs,new T.MeshBasicMaterial(),false);
  const lit=new T.Color(0xffda86), dark=new T.Color(0x966057);
  const hinges=[];
  const art=new T.Texture(door);
  art.colorSpace=T.SRGBColorSpace;
  art.needsUpdate=true;
  const brass=new T.MeshBasicMaterial({map:art,side:T.DoubleSide,fog:false});
  for(const side of [-1,1]){
    const hinge=new T.Group();
    hinge.position.set(side*1.74,.96,0);
    const face=new T.PlaneGeometry(1.74,5.8);
    const uv=face.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+(side>0?.5:0));
    const leaf=new T.Mesh(face,brass);
    leaf.position.set(-side*.87,2.9,0);
    leaf.castShadow=true;
    hinge.add(leaf);scene.add(hinge);hinges.push(hinge);
  }

  const warm=new T.Color(0xffe7c7), cool=new T.Color(0x99acff), sunset=new T.Color(0xffb489);
  const fogDay=new T.Color(0xfff6df),fogNight=new T.Color(0x695573);
  const autumn=new T.Color(0xffba72),overcast=new T.Color(0x8098b6),ice=new T.Color(0xc2e3ff);
  let lastDay=-1, lastShadow=-1;
  renderer.shadowMap.autoUpdate=false;
  renderer.autoClear=false;
  // 手绘物件放入世界坐标，按像素与石柱、灯、台阶一起做深度测试。
  // 同类物件共享一张纹理，远处不上传，半透明光晕按相机深度从远到近混合。
  const animatedTypes=new Set(['lantern','campfire','ema','piglet','kotatsu','stickers','prpr',
    'keychain','carp','goldfish','aquarium','onsen','fireworks','ramen','hotpot','omelette',
    'curry','potato','marshmallow','clock']);
  const artByType=new Map(), props=[], plane=new T.PlaneGeometry(1,1);
  function setScenery(items){
    for(const mesh of props)scene.remove(mesh);
    props.length=0;
    for(const p of items){
      let entry=artByType.get(p.type);
      if(!entry){
        const image=document.createElement('canvas');
        image.width=image.height=256;
        const map=new T.CanvasTexture(image);
        map.colorSpace=T.SRGBColorSpace;
        const material=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.008,depthTest:true,depthWrite:true});
        const size=p.type==='campfire'?4.8:p.type==='lantern'?3.4:2.8;
        // 日夜色调由材质处理。仅动画和发光物件需要重新画纹理。
        const animated=animatedTypes.has(p.type);
        entry={material,size,animated,c:image.getContext('2d'),stamp:-1};
        artByType.set(p.type,entry);
      }
      const mesh=new T.Mesh(plane,entry.material);
      mesh.scale.setScalar(entry.size);
      mesh.position.set(p.side*p.off,entry.size*.5-.17,p.z);
      mesh.userData={entry,p};
      scene.add(mesh);props.push(mesh);
    }
  }
  function updateScenery(env){
    const bay=Math.floor((env.distance-5+.5)/span);
    vault.visible=bay>=0;
    vault.position.z=5+bay*span;
    for(const mesh of vault.children)mesh.count=Math.max(0,Math.min(count,bay+1))*mesh.userData.perBay;
    const front=env.distance-90;
    for(const {z,mesh} of segments){
      mesh.visible=z+18>=front && z<env.distance+8;
      mesh.castShadow=z+18>=env.distance-30 && z<env.distance+8;
    }
    const stamp=Math.floor(env.beat*12);
    // 同类道具共用材质：每帧只按夜色刷一次颜色，不随网格数重复写 uniform 来源。
    let painted=null;
    for(const mesh of props){
      const depth=env.distance-mesh.position.z;
      mesh.visible=depth>.1 && depth<85;
      if(!mesh.visible)continue;
      const {entry,p}=mesh.userData;
      const {c,size,material,animated}=entry;
      if(material!==painted){
        painted=material;
        material.color.setRGB(1-.25*env.night,1-.21*env.night-.09*env.dusk,1-.12*env.dusk);
      }
      const frame=animated ? stamp : 0;
      if(entry.stamp===frame || (entry.stamp!==-1 && depth>32))continue;
      entry.stamp=frame;
      const px=c.canvas.width/size;
      c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);
      c.setTransform(px,0,0,px,c.canvas.width/2,c.canvas.height-.17*px);
      paintProp(c,p,{beat:env.beat,night:animated?env.night:0,dusk:animated?env.dusk:0,px});
      material.map.needsUpdate=true;
    }
  }
  // 只降低连续慢帧时的三维分辨率，文字和二维图层保持原来的清晰度。
  let pressure=0,quality=1;
  function pace(dt,time){
    if(time>=214 || dt<=0 || dt>=.24)return;
    // 门前声援最密的一段还叠着星屑与弹幕，更早一点收紧三维分辨率；真机流畅时不会触发。
    const heavy=time>168 && time<200;
    pressure=Math.max(0,pressure+(dt>(heavy?.026:.03)?1:-.5));
    if(pressure>=(heavy?4:6) && quality>.56){
      quality=Math.max(.56,quality-.12);
      pressure=0;
    }
  }
  function draw(env){
    const {w,h,dpr,x,horizon,f,distance,eye,drift,opening,night,dusk,az,alt,day,beat}=env;
    updateScenery(env);
    // 跟随路程加快步频，冲刺时拉长步幅。进度条来回拖动也能回到同一姿势。
    const run=Math.min(beat,190);
    const stride=2.85*ramp(run,1.6,2.4)+.5*ramp(run,16,25)+.4*ramp(run,54,65)
      +.85*ramp(run,132,170)-4.6*ramp(run,180,190);
    const pos=walk(env,stride+(env.path?.travel??0)/.48);
    const ratio=Math.min(dpr,(software?850:1550)/Math.max(w,h))*quality;
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    cloud.update(env,pos,width/w);
    camera.position.set(drift,eye,distance);
    camera.aspect=w/h;
    camera.fov=2*Math.atan(h/(2*f))*180/Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=distance>0 ? 1-2*(x+f*drift/distance)/w : 0;
    camera.projectionMatrix.elements[9]=2*horizon/h-1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    hinges[0].rotation.y=-opening*1.69;
    hinges[1].rotation.y=opening*1.69;
    brass.color.setScalar(.36+.64*Math.min(1,36/distance));
    const z=Math.max(3,distance-10);
    key.target.position.set(0,0,z);
    key.position.set(az*26,6+alt*26,z-15);
    key.color.copy(warm).lerp(sunset,dusk).lerp(cool,night);
    key.intensity=Math.min(1,alt*5)*(1.2+alt*1.45)*(1-night*.48);
    const {leaf,rain,snow}=env;
    weather.set(leaf,rain,snow,env.reduce?0:beat);
    sky.color.copy(warm).lerp(autumn,.42*leaf).lerp(overcast,.66*rain).lerp(ice,.78*snow).lerp(cool,night);
    key.intensity*=1-.57*rain-.21*snow;
    sky.intensity=1.52-night*.81+.4*(1-alt);
    scene.fog.color.copy(fogDay).lerp(sunset,dusk*.28).lerp(fogNight,night);
    scene.fog.color.lerp(autumn,.32*leaf).lerp(overcast,.58*rain).lerp(ice,.45*snow*(1-.65*night));
    gold.color.setScalar(.65+.35*night);
    for(const material of engravings)material.color.setScalar(.76+.24*night);
    scene.fog.density=(.022+.014*Math.max(0,1-beat/21)+.015*rain+.009*snow)*(1-(env.path?.lake??0));
    if(lastDay!==day){
      bulbs.forEach((_,i)=>lights.setColorAt(i,i<=day?lit:dark));
      lights.instanceColor.needsUpdate=true;
      lastDay=day;
    }
    // 门完全打开后太阳方位及投影物不再变化，镜头前移不必重新生成阴影；
    // 走路前进只有几米每秒，阴影降到约十帧一次也看不出滞后，太阳落到地平线下时直接跳过。
    const shadowFrame=Math.floor(Math.min(beat,205)*(software?5:(beat>168&&beat<200?4:8)));
    if(shadowFrame!==lastShadow){
      lastShadow=shadowFrame;
      if(alt>.04)renderer.shadowMap.needsUpdate=true;
    }
    // 在同一深度缓冲内先画地面以下的镜像，再铺半透明石材。
    // 镜像只占画面下部，沿用主场景的实例、纹理，不重复生成阴影贴图。
    renderer.clear();
    skiff.draw(renderer,env);
    // 门外保留地砖倒影。相机越过门槛后，地面与廊柱已在身后。
    if(distance>0){
      const shadowDirty=renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate=false;
      key.shadow.intensity=0;
      floor.visible=false;
      scene.scale.y=-1;
      renderer.setScissor(0,0,width,Math.ceil(height*(1-horizon/h)));
      renderer.setScissorTest(true);
      renderer.render(scene,camera);
      renderer.setScissorTest(false);
      renderer.clearDepth();
      scene.scale.y=1;
      floor.visible=true;
      key.shadow.intensity=1;
      renderer.shadowMap.needsUpdate=shadowDirty;
    }
    // 崖岸与门扇、角色共用相机和深度缓冲，门框出画后自动解除裁切。
    if(opening>0){
      const half=distance>0?Math.min(width/2,1.74*f*width/(distance*w)):width/2;
      renderer.setScissor(Math.floor(width/2-half),0,Math.ceil(2*half),height);
      renderer.setScissorTest(true);
      renderer.render(headland,camera);
      renderer.setScissorTest(false);
    }
    renderer.render(scene,camera);
  }
  function dispose(){
    const assets=new Set([art,key.shadow,paving,leaves,...cloud.maps]);
    for(const material of engravings)assets.add(material.map);
    for(const {material} of artByType.values()){assets.add(material.map);assets.add(material);}
    for(const layer of [scene,headland,skiff.scene])layer.traverse(obj=>{
      if(obj.isInstancedMesh)assets.add(obj);
      if(obj.isMesh){assets.add(obj.geometry);assets.add(obj.material);}
    });
    assets.forEach(asset=>asset.dispose());
    renderer.dispose();
    canvas.remove();
  }
  return {canvas,setScenery,draw,pace,dispose};
}
