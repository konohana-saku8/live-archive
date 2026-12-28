import * as T from 'three';
import { wishes } from './gate-wishes.js';

const {sin,cos,PI}=Math;
const {lerp,smoothstep:smooth}=T.MathUtils;
function hash(i){
  const v=sin(i*127.1+311.7)*43758.5453;
  return v-Math.floor(v);
}

// 每段文字亮起后留下自己的星点。按音轨时刻计算，拖动进度不重置星群。
function schedule(){
  const ending=['大小姐晚安','明天见','希望大小姐越来越好','晚安晚安','晚安了大小姐','明天见，拜拜']
    .map(text=>wishes.findLast(w=>w.text===text)).filter(Boolean);
  const lanes=Array(6).fill(-10);
  return [...wishes.filter(w=>!ending.includes(w)),...ending].map((w,i)=>{
    const start=3+185*(i/(wishes.length-1))**.72;
    const last=ending.indexOf(w);
    const count=1+Math.floor((start-3)/35);
    const slot=last>=0?last:start>183.5?-1:lanes.findIndex((t,k)=>k<count&&start-t>3.65);
    if(slot>=0)lanes[slot]=start;
    const depart=last<0?190+hash(i+234)*3.5:190.35+last*.49;
    return {start,slot,depart,text:w.zh||w.text,flight:2+hash(i+17),
      dissolve:last<0?start+2.66:depart+.46,angle:i*2.3999632,phase:hash(i+13)*6.283,
      radius:.69+.37*hash(i+19),size:hash(i+5)};
  });
}

// 六张可复用的透明字面与角色共用深度缓冲、透视和地面反射。
function makeLabel(group){
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=320;
  const ctx=canvas.getContext('2d');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,side:T.DoubleSide});
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),mat);
  group.add(mesh);
  let last='';
  function paint(text){
    if(last===text)return;
    last=text;
    ctx.clearRect(0,0,640,320);
    ctx.font='600 44px "Songti SC",SimSun,serif';
    const lines=[];
    let line='';
    for(const ch of text){
      if(ctx.measureText(line+ch).width>552){lines.push(line);line='';}
      line+=ch;
    }
    lines.push(line);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.save();
    ctx.translate(320,160);
    const scale=Math.min(1,4.8/lines.length);
    ctx.scale(scale,scale);
    ctx.shadowColor='#4e1a0a';ctx.shadowBlur=9;
    ctx.strokeStyle='#492737e6';ctx.lineWidth=5;
    ctx.fillStyle='#fff8df';
    lines.forEach((l,i)=>{
      const y=(i-(lines.length-1)/2)*57;
      ctx.strokeText(l,0,y);ctx.fillText(l,0,y);
    });
    ctx.restore();map.needsUpdate=true;
  }
  return {mesh,paint,map};
}

export function makeWishCloud(scene){
  const events=schedule(),group=new T.Group();
  scene.add(group);
  const labels=Array.from({length:6},()=>makeLabel(group));
  const geometry=new T.BufferGeometry();
  const capacity=events.length+6*24;
  const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const lights=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('lightData',lights);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 lightData;
      varying vec2 intensity;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=lightData.x/max(.1,gl_Position.w);
        intensity=lightData.yz;
      }`,
    fragmentShader:`
      varying vec2 intensity;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;
        float d=length(p);
        float ray=exp(-min(p.x,p.y)*36.)*max(0.,1.-d)*intensity.y;
        float light=exp(-d*d*9.)*.48+exp(-d*d*92.)+ray;
        gl_FragColor=vec4(mix(vec3(1.,.65,.22),vec3(1.,1.,.94),min(light,1.)),light*intensity.x);
      }`
  });
  const stars=new T.Points(geometry,material);
  stars.frustumCulled=false;
  group.add(stars);
  let count=0;
  function dot(x,y,z,r,a,flare){
    positions.setXYZ(count,x,y,z);
    lights.setXYZ(count++,r,a,flare);
  }
  function update({beat,w,h,f,distance,reduce},pos,ratio){
    group.visible=beat>=3&&beat<196.6;
    if(!group.visible)return;
    for(const {mesh} of labels)mesh.visible=false;
    count=0;
    const portrait=w/h<1.16;
    const unit=(distance-pos.z)/f;
    const radius=Math.min(w*.28,h*.395)*unit;
    const t=reduce?0:beat;
    const pixel=ratio*(distance-pos.z);
    for(const n of events){
      const age=beat-n.start;
      if(age<=0)break;
      const fly=smooth(beat,n.depart,n.depart+n.flight);
      if(fly>=1)continue;
      const show=n.slot>=0&&(!portrait||n.slot<4);
      const dissolve=smooth(beat,n.dissolve,n.dissolve+.72);
      const release=show?smooth(beat,n.dissolve+.61,n.dissolve+2.1):1;
      const a=n.angle+t*.16;
      let x=radius*n.radius*cos(a),z=radius*.69*n.radius*sin(a);
      let y=.76+.56*sin(n.phase+t*.85)+.19*cos(a);
      const bow=reduce?0:sin(PI*fly);
      let width=0;
      if(release<1){
        const dir=n.slot%2?1:-1,row=Math.floor(n.slot/2);
        const drift=reduce?0:sin(n.phase+age*.94);
        const rise=reduce?0:smooth(age,0,3.5);
        const lx=dir*radius*((portrait?.68:.66)+.053*drift-.078*row);
        const ly=(portrait?1.19:.71)+row*(portrait?.51:.59)+.32*rise+.085*drift;
        const lz=.32*drift+.24-.31*row;
        x=lerp(lx,x,release);y=lerp(ly,y,release);z=lerp(lz,z,release);
        width=unit*Math.min(w*(portrait?.42:.218),Math.max(204,Math.min(296,h*.31)));
      }
      x=lerp(pos.x+x,0,fly)+bow*cos(a)*radius*.33;
      y=lerp(pos.y+y,3.98,fly)+bow*.59;
      z=lerp(pos.z+z,.12,fly);
      const alpha=smooth(age,0,.45)*(1-smooth(fly,.84,1));
      if(show&&dissolve<1){
        const {mesh,paint}=labels[n.slot];
        paint(n.text);
        mesh.visible=true;
        mesh.position.set(x,y,z);
        mesh.rotation.y=-.17*Math.sign(x);
        const size=width*(.83+.17*smooth(age,0,.55))*(1-.32*fly);
        mesh.scale.set(size*(1-.85*dissolve),size*.5*(1-.54*dissolve),1);
        mesh.material.opacity=alpha*(1-dissolve);
        if(!reduce&&dissolve>0){
          const spark=sin(PI*dissolve);
          for(let j=0;j<24;j++){
            const u=j/23-.5;
            dot(x+width*u*(1-dissolve)*.78,y+spark*.21*sin(j*4.3+n.phase),z+.08,
              pixel*(7+8*hash(j)),spark,.64);
          }
        }
      }
      const flash=show&&!reduce?sin(PI*smooth(beat,n.dissolve+.22,n.dissolve+1.23)):0;
      const power=alpha*(show?dissolve:1);
      const twinkle=.74+.22*sin(t*2+n.phase);
      dot(x,y,z,pixel*(5+9*n.size+flash*47+bow*5),power*(twinkle+.85*flash),flash*1.6+.35*n.size);
    }
    geometry.setDrawRange(0,count);
    positions.needsUpdate=lights.needsUpdate=true;
  }
  return {update,maps:labels.map(l=>l.map)};
}
