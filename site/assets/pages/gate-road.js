import * as T from 'three';
import { paintProp } from './gate-props.js';

// 平滑加速段的积分。位置只取决于音轨时刻，拖动进度和掉帧不会改变路线。
function ramp(t, start, end) {
  if(t<=start)return 0;
  if(t>=end)return t-(start+end)/2;
  const u=(t-start)/(end-start);
  return (end-start)*u*u*u*(1-u/2);
}
export function glideDistance(t) {
  return 1.75*t + .8*ramp(t,16,25) + .6*ramp(t,54,65)
    + 1.85*ramp(t,132,170) - 5*ramp(t,180,190);
}
export const journey=glideDistance(190);

export function makeRoad(door,days,names) {
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:false});
  if(!context)return null;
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
  const length=journey+32;
  box(0,-.19,length/2,180,.18,length,0x918587);
  box(0,-.07,length/2,5.44,.1,length,0x65545a);
  for(let i=0;i<length;i++) {
    for(let j=-1;j<=1;j++){
      box(j*1.65,-.06,i+.5,1.64,.12,.98,[0xd0bfb0,0xdacabc,0xc9b8ad,0xd2c4bd][(i*7+j*j+i%3)%4]);
    }
  }
  const pillars=[];
  for(const side of [-1,1]){
    box(side*2.61,.04,length/2,.23,.14,length,0x70535a);
    box(side*2.51,.115,length/2,.035,.016,length,0xffbe67,trim);
    for(let z=5;z<length;z+=6.7){
      const x=side*4.85, h=4.25+.3*Math.sin(z);
      pillars.push({x,z,h});
      box(x,h/2,z,.48,h,.48,0x9e5144);
      box(x,.3,z,.77,.63,.77,0x534454);
      box(x,h,z,.89,.19,.89,0x453644);
      box(x,h+.15,z,.66,.12,.66,0x773f37);
      for(const y of [.64,h-.33,h-.2])box(x,y,z,.55,.065,.55,0xe7a556);
      box(x-side*.241,h/2,z,.016,h-.5,.025,0xf6bd75);
    }
  }
  // 12-24 声援里出现过的昵称刻在路旁石柱上：金漆阴刻，一柱两列，从启程处一路排到门前。
  // 全部名字画进两张 2048 见方的图集；每根柱子的正面和朝路心的一面共用同一块贴图，
  // 走近、擦身而过时都能读到名字。柱面只是同一平面上的贴图块，整条路只多两次绘制。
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
        // 正面（朝向镜头来路）
        const zf=p.z+.252, x0=p.x+dx-half, x1=p.x+dx+half;
        quad([x0,y0,zf],[x1,y0,zf],[x1,y1,zf],[x0,y1,zf],u0,v0,u1,v1);
        // 朝路心的一面：从左往右读的方向随柱子左右翻转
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
  // 按路段裁剪阴影和主画面，长地面与路沿单独保留。
  const chunks=new Map(), ground=[];
  for(const block of blocks){
    if(block[5]>24){ground.push(block);continue;}
    const index=Math.floor(block[2]/18);
    if(!chunks.has(index))chunks.set(index,[]);
    chunks.get(index).push(block);
  }
  batch(ground,stone,false).receiveShadow=true;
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

  const warm=new T.Color(0xffe7c7), cool=new T.Color(0x99acff), sunset=new T.Color(0xff9261);
  const fogDay=new T.Color(0xffebce),fogNight=new T.Color(0x695573);
  let lastDay=-1, lastShadow=-1;
  renderer.shadowMap.autoUpdate=false;
  // 手绘物件放入世界坐标，按像素与石柱、灯、台阶一起做深度测试。
  // 同类物件共享一张纹理，远处不上传，半透明光晕按相机深度从远到近混合。
  const animatedTypes=new Set(['lantern','campfire','ema','piglet','kotatsu','stickers','prpr',
    'keychain','carp','goldfish','aquarium','onsen','fireworks','ramen','hotpot','omelette',
    'curry','potato','marshmallow','clock']);
  const artByType=new Map(), props=[], plane=new T.PlaneGeometry(1,1);
  const grassGeometry=new T.BufferGeometry();
  const grass=new T.Mesh(grassGeometry,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  grass.receiveShadow=true;
  scene.add(grass);
  let grassDepths=[];
  function setScenery(items,tufts){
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
    const verts=[],colors=[];
    tufts.sort((a,b)=>a.z-b.z);
    grassDepths=tufts.map(t=>t.z);
    for(const t of tufts){
      const x=t.side*t.off,z=t.z,s=t.size;
      const color=new T.Color(t.hue?0x6c7e64:0x929a78);
      for(let j=-1;j<=1;j++){
        verts.push(x-s*.1,-.1,z,x+s*.1,-.1,z,x+j*.47*s,(j?.82:1)*s-.1,z);
        for(let k=0;k<3;k++)colors.push(color.r,color.g,color.b);
      }
    }
    grassGeometry.dispose();
    grassGeometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    grassGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    grassGeometry.computeVertexNormals();
    grassGeometry.computeBoundingSphere();
  }
  function updateScenery(env){
    const front=env.distance-90;
    for(const {z,mesh} of segments){
      mesh.visible=z+18>=front && z<env.distance+8;
      mesh.castShadow=z+18>=env.distance-30 && z<env.distance+8;
    }
    const start=grassDepths.findIndex(z=>z>=env.distance-48);
    const end=grassDepths.findIndex(z=>z>=env.distance);
    grassGeometry.setDrawRange(start*9,((end<0?grassDepths.length:end)-start)*9);
    const stamp=Math.floor(env.beat*15);
    for(const mesh of props){
      const depth=env.distance-mesh.position.z;
      mesh.visible=depth>.1 && depth<85;
      if(!mesh.visible)continue;
      const {entry,p}=mesh.userData;
      const {c,size,material,animated}=entry;
      const frame=animated ? stamp : 0;
      material.color.setRGB(1-.25*env.night,1-.21*env.night-.09*env.dusk,1-.12*env.dusk);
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
    pressure=Math.max(0,pressure+(dt>.038?1:-.5));
    if(pressure>=8 && quality>.64){
      quality=Math.max(.64,quality-.16);
      pressure=0;
    }
  }
  function draw(env){
    const {w,h,dpr,x,horizon,f,distance,eye,drift,opening,night,dusk,az,alt,day,beat}=env;
    updateScenery(env);
    const ratio=Math.min(dpr,(software?850:1550)/Math.max(w,h))*quality;
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    camera.position.set(drift,eye,distance);
    camera.aspect=w/h;
    camera.fov=2*Math.atan(h/(2*f))*180/Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=1-2*(x+f*drift/distance)/w;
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
    sky.color.copy(warm).lerp(cool,night);
    sky.intensity=1.52-night*.81+.4*(1-alt);
    scene.fog.color.copy(fogDay).lerp(sunset,dusk*.54).lerp(fogNight,night);
    gold.color.setScalar(.65+.35*night);
    for(const material of engravings)material.color.setScalar(.76+.24*night);
    scene.fog.density=.022+.014*Math.max(0,1-beat/21);
    if(lastDay!==day){
      bulbs.forEach((_,i)=>lights.setColorAt(i,i<=day?lit:dark));
      lights.instanceColor.needsUpdate=true;
      lastDay=day;
    }
    // 门完全打开后太阳方位及投影物不再变化，镜头前移不必重新生成阴影；
    // 走路前进只有几米每秒，阴影降到约十帧一次也看不出滞后，太阳落到地平线下时直接跳过。
    const shadowFrame=Math.floor(Math.min(beat,205)*(software?6:10));
    if(shadowFrame!==lastShadow){
      lastShadow=shadowFrame;
      if(alt>.04)renderer.shadowMap.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  function dispose(){
    const assets=new Set([art,key.shadow]);
    for(const material of engravings)assets.add(material.map);
    for(const {material} of artByType.values()){assets.add(material.map);assets.add(material);}
    scene.traverse(obj=>{
      if(obj.isInstancedMesh)assets.add(obj);
      if(obj.isMesh){assets.add(obj.geometry);assets.add(obj.material);}
    });
    assets.forEach(asset=>asset.dispose());
    renderer.dispose();
    canvas.remove();
  }
  return {canvas,setScenery,draw,pace,dispose};
}
