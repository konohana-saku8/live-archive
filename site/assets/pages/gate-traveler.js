import * as T from 'three';
import { joint, plushForm } from '../models/forms.js';
import { makeHinome } from '../models/hinome.js';

const {sin,cos,PI}=Math;
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const sides=[-1,1];
// 沿曲面采样耳朵的轮廓和颜色。
function surface(parent,material,cols,rows,sample){
  const g=new T.PlaneGeometry(1,1,cols,rows);
  const pos=g.attributes.position, rgb=new Float32Array(pos.count*3);
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=j*(cols+1)+i;
    const [x,y,z,c]=sample(i/cols,j/rows);
    pos.setXYZ(k,x,y,z);
    c.toArray(rgb,k*3);
  }
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  const mesh=new T.Mesh(g,material);
  parent.add(mesh);
  return mesh;
}

function pigFace(plush){
  const g=plushForm([[0,-.151],[.085,-.136],[.145,-.11],[.176,-.074],
    [.172,-.041],[.165,.028],[.147,.089],[.112,.139],[.056,.166],[0,.173]],.91,56);
  const pos=g.attributes.position, colors=[];
  const blush=new T.Color(0xd7a08d), cream=new T.Color(plush);
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i);
    // 只在两侧捏出脸颊，背面顺着后脑的弧度收拢。
    const cheek=Math.exp(-(((y+.067)/.022)**2));
    pos.setX(i,pos.getX(i)*(1+.088*cheek*ease(x,.135,.176)));
    pos.setZ(i,z*(1-.08*ease(-y,.025,.135)*(1-ease(z,-.14,0))));
    const amount=.5*ease(z,.04,.1)*Math.exp(-(((x-.114)/.04)**2+((y+.062)/.024)**2));
    const c=cream.clone().lerp(blush,amount);
    colors.push(c.r,c.g,c.b);
  }
  g.computeVertexNormals();
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

// 耳根拱起、耳尖外翻，内侧绒布随着折弯逐渐露出。
function pigEar(head,material,s){
  const ear=new T.Group();
  head.add(ear);
  ear.position.set(.105*s,.109,.002);
  const curve=new T.SplineCurve([[0,0],[.035,.038],[.074,.032],[.11,-.023],
    [.136,-.082],[.181,-.105]].map(([x,y])=>new T.Vector2(x,y)));
  surface(ear,material,20,28,(u,v)=>{
    const a=2*PI*u, p=curve.getPoint(v), tangent=curve.getTangent(v);
    const w=Math.pow(Math.max(0,sin(PI*v)),.49);
    const rim=.046*w*cos(a);
    const c=new T.Color(0xbfa790).lerp(new T.Color(0x8b705c),
      ease(sin(a-.65),.72,.99)*ease(v,.12,.54)*(1-ease(v,.68,.94)));
    c.multiplyScalar(.77+.22*cos(a)*tangent.x+.12*sin(a)-.22*(1-v));
    return [s*(p.x-rim*tangent.y),p.y+rim*tangent.x,.061*w*sin(a)-.014*v,c];
  });
  return ear;
}

// 湖面与鸟居采用同一个画幅坐标系，崖岸在船前渲染遮挡。
export function makeSkiff(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5000);
  camera.position.z=2000;
  const stage=new T.Group(),boat=new T.Group();
  scene.add(stage); stage.add(boat);
  stage.rotation.x=.08;
  const root=new T.Group(), torso=new T.Group();
  boat.add(root); root.add(torso);
  torso.position.y=.364;
  // 单独控制暖象牙色，不让火羽的粉色材质或远景雾冲淡眼睛和鼻孔。
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
  const plush=0xb39a83, hoof=0x8d7563, green=0x4d6042;
  const shape=(parent,build)=>joint(parent,material,build);
  shape(torso,(o,rod,add)=>{
    add(plushForm([[0,-.147],[.096,-.126],[.141,-.075],[.15,.005],
      [.13,.117],[.104,.196],[.061,.222],[0,.231]],.91),plush,0,0,0);
    o(green,0,.2,0,.132,.038,.119);
    o(0x697e54,0,.215,0,.127,.031,.122);
    for(const s of sides)o(0x687f56,s*.05,.146,.123,.031,.081,.021,s*.66);
    o(green,0,.194,.134,.028,.034,.027);
    add(new T.TorusGeometry(.029,.01,7,20,PI*1.72),hoof,0,-.045,-.132,.33);
  });
  const head=shape(torso,(o,rod,add)=>{
    add(pigFace(plush),plush,0,0,0);
    // 扁圆的灰褐色鼻盘略微下宽，鼻孔嵌在正面。
    o(0x8a7262,0,-.068,.155,.069,.049,.038);
    o(0xc2a590,0,-.064,.164,.067,.046,.036);
    for(const s of sides){
      o(0x5d4a3e,s*.023,-.065,.198,.0075,.011,.004);
      o(0xa58c78,s*.078,-.009,.139,.026,.028,.013);
      o(0x25344b,s*.078,-.014,.147,.021,.024,.013);
      o(0x76add4,s*.078,-.018,.155,.018,.019,.009);
      o(0x141a29,s*.077,-.012,.16,.011,.014,.006);
      o(0xffffff,s*.074-.003,-.003,.166,.0058,.006,.003);
    }
  });
  head.position.y=.375;
  const limbs=sides.map(s=>{
    const ear=pigEar(head,material,s);
    const arm=shape(torso,o=>o(plush,0,-.062,0,.045,.104,.046));
    const elbow=new T.Group();
    arm.add(elbow);
    elbow.position.y=-.126;
    shape(elbow,o=>{
      o(plush,0,-.049,0,.043,.09,.043);
      for(const toe of sides)o(hoof,toe*.015,-.132,0,.021,.037,.033);
    });
    arm.position.set(s*.103,.149,0);
    const oar=new T.Group();
    boat.add(oar);
    oar.position.set(s*.365,.34,.12);
    shape(oar,(o,rod)=>{
      rod(0x79402c,s*.18,0,0,.024,.93,PI/2);
      o(0xc58148,s*.73,0,0,.196,.069,.025);
      o(0xffbe69,s*.82,0,0,.018,.067,.026);
    });
    return {ear,arm,elbow,oar,s};
  });
  // 两侧船舷向船首、船尾上翘，露出木色内膛与金边。
  const boards=[0x48242b,0x813728,0xb95e37,0x913c2c,0xf6b65b,0x582c26];
  surface(boat,material,48,12,(u,v)=>{
    const a=u*2*PI, r=v===1?0:.78+.22*v;
    const y=v===1?.23:.34*v+.135*v*cos(a)**6;
    return [.38*r*sin(a),y,1.13*r*cos(a),
      new T.Color(boards[Math.min(5,Math.floor(v*5.7))]).multiplyScalar(.85+.17*sin(a))];
  });
  shape(boat,(o,rod,add)=>{
    for(const z of [-.5,.51])add(new T.BoxGeometry(.63,.044,.15),0xe69c55,0,.322,z);
  });
  const ripples=Array.from({length:6},(_,i)=>{
    const ring=new T.Mesh(new T.RingGeometry(.96,1,48),
      new T.MeshBasicMaterial({color:0xffe6b2,transparent:true,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-PI/2;
    scene.add(ring);
    return ring;
  });
  // 沿同一条曲线计算船位与切线。按湖面的俯角还原纵深，船首始终朝向前进方向。
  function course(t,w,h,narrow,reduce){
    const u=T.MathUtils.clamp(t/47,0,1);
    const glide=reduce?0:.042*sin(3.85*t)*sin(PI*u);
    const left=1-u-glide/47;
    const power=4.7-.97*narrow, rise=.215-.122*narrow;
    const x=-.74*w*left**power;
    const y=-h*(.108+rise*left**1.4);
    const yaw=-Math.atan2(.74*w*power*left**(power-1.4)*sin(stage.rotation.x),h*rise*1.4);
    const scale=Math.min(w*.124,h*.116)*(1-.81*ease(u,.17,1));
    return {x,y,yaw,scale};
  }
  function draw(renderer,{w,h,beat,reduce}){
    if(beat<210)return;
    const t=beat-210, narrow=1-ease(w/h,.65,1.35);
    const stroke=reduce?0:3.85*t;
    const {x,y,yaw,scale}=course(t,w,h,narrow,reduce);
    camera.left=-w/2; camera.right=w/2; camera.top=h/2; camera.bottom=-h/2;
    camera.updateProjectionMatrix();
    stage.position.set(x,y,0);
    stage.scale.setScalar(scale);
    stage.rotation.y=yaw;
    boat.position.y=.018*sin(stroke);
    boat.rotation.x=.025*sin(stroke-.5);
    torso.rotation.x=.14*sin(stroke);
    head.rotation.x=-.09-.09*sin(stroke);
    for(const {arm,ear,elbow,oar,s} of limbs){
      arm.rotation.set(-.68-.65*sin(stroke),0,s*.28);
      elbow.rotation.x=-1.34+.54*sin(stroke);
      ear.rotation.z=s*.09*sin(stroke-.6);
      oar.rotation.y=s*.62*sin(stroke);
      oar.rotation.z=-s*(.36+.23*cos(stroke));
    }
    // 每次划桨的涟漪留在入水处，不随船转动。
    const strokes=stroke/(2*PI);
    for(let i=0;i<ripples.length;i+=2){
      const age=(strokes%1+i/2)/3;
      const at=course(t-age*6*PI/3.85,w,h,narrow,reduce);
      for(let j=0;j<2;j++){
        const ring=ripples[i+j], side=sides[j]*at.scale*.94;
        ring.position.set(at.x+side*cos(at.yaw),at.y+side*sin(at.yaw)*sin(stage.rotation.x),-2*at.scale);
        ring.rotation.copy(stage.rotation);
        ring.rotateX(-PI/2);
        ring.scale.set(at.scale*(.1+age*.76),at.scale*(.18+age),1);
        ring.material.opacity=reduce?0:.55*(1-age)*ease(age,0,.06);
      }
    }
    renderer.render(scene,camera);
    renderer.clearDepth();
  }
  return {scene,draw};
}

export function makeTraveler(scene) {
  const {root,pose}=makeHinome();
  scene.add(root);
  return function walk({beat:t,distance,f,w,h,drift,night,dusk,reduce,path},stride){
    const near=1-ease(t,1.1,4.2);
    const depth=Math.max(3.8,6.6*f/h)*(1-.21*near);
    const z=path?.z??distance-depth;
    const lake=path?.lake??0;
    const motion=reduce?0:1;
    const stairs=Math.max(0,2.88-z);
    const climb=Math.min(.96,stairs/3);
    const speed=motion*(path ? path.speed : ease(t,1.6,2.4)*(1-ease(t,184,190)));
    const run=ease(t,132,170)*(1-ease(t,180,187));
    const turn=1-ease(t,.85,1.98);

    const glance=lake*(.16+.025*motion*sin(t*.84))+motion*(.24*sin(t*.84)+.54*sin(t*.33)**11)*(1-ease(t,176,186));
    // 窄屏时跟随镜头横移，侧边给引文留白。
    const narrow=1-ease(w/h,.52,.92);
    const follow=drift*(1-depth/Math.max(1,distance))*(1-lake)+.095*(1-2*turn);
    const size=1-.26*narrow*(1-lake);
    const center=T.MathUtils.lerp(motion*.17*sin(t*.66)*(1-ease(t,178,188)),follow,narrow);
    root.position.set(center*(1-lake),climb,z);
    root.rotation.y=PI*(1-turn);
    root.scale.setScalar(size*.9);
    pose({time:t,stride,speed,run,glance,motion,night,dusk,breeze:lake,
      shadow:stairs===0||z<-.48});
    return root.position;
  };
}
