import * as T from 'three';
import { twinKnots } from './knots.js';
import { joint, plushForm } from './forms.js';

const {sin,cos,PI}=Math;
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const depthRatio=.92;
const gold=0xffb323;

const doughProfile=[[0,0],[.34,0],[.55,.035],[.695,.126],[.765,.267],[.767,.417],
  [.71,.619],[.591,.826],[.418,.979],[.219,1.068],[0,1.098]];
// 花瓣从花心向外展开，边缘内卷，外圈留一条受光的薄边。
function petal(radius,width,angle,layer){
  const g=new T.SphereGeometry(1,20,12);
  const pos=g.attributes.position, rgb=[];
  const base=new T.Color([0x981127,0xc51519,0xe92c12][layer]);
  const edge=new T.Color([0xff5332,0xff7027,0xffaf40][layer]);
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=(pos.getY(i)+1)*.5,d=pos.getZ(i);
    const x=u*width*(.62+.53*v),y=.012+radius*v;
    const z=.028*d+.036*u*u+.026*(1-v)**2+.026*v**4+.032*u+.016*layer;
    pos.setXYZ(i,x*cos(angle)-y*sin(angle),y*cos(angle)+x*sin(angle),z);
    const tint=base.clone().lerp(edge,.14*v+.63*v**9);
    rgb.push(tint.r,tint.g,tint.b);
  }
  g.computeVertexNormals();
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return g;
}

function camellia(body,material){
  // 与身体共用旋转剖面；深度压缩后，表面法线按逆转置缩放。
  const profile=new T.SplineCurve(doughProfile.map(([r,y])=>new T.Vector2(r,y)));
  const u=.705,az=.88;
  const {x:r,y}=profile.getPoint(u), tangent=profile.getTangent(u);
  const base=new T.Vector3(r*sin(az),y,r*cos(az)*depthRatio);
  const axis=new T.Vector3(tangent.y*sin(az),-tangent.x,tangent.y*cos(az)/depthRatio).normalize();
  const yaw=Math.atan2(axis.x,axis.z),pitch=-Math.asin(axis.y);
  const right=new T.Vector3(cos(yaw),0,-sin(yaw));
  const up=new T.Vector3().crossVectors(axis,right);
  const at=depth=>base.clone().addScaledVector(axis,depth);
  // 花托沿花心轴向外架起，圆底中心通过短花柄贴住身体，下缘留出穿绳的空隙。
  const gap=.042,calyxDepth=.052;
  const calyx=at(gap+calyxDepth);
  const knot=at(gap/2);
  const crown=d=>at(d+gap+.033);
  const lower=up.clone().multiplyScalar(-.16);
  const outward=new T.Vector3(sin(yaw),0,cos(yaw));
  const hangs=[[-.065,.574,true],[-.020,.396,false],[.020,.367,false],[.065,.602,true]];
  joint(body,material,(o,rod,add)=>{
    o(0x92172a,...knot,.020,.020,gap*.66,0,pitch,yaw);
    o(0xa51221,...calyx,.174,.164,calyxDepth,0,pitch,yaw);
    for(const [layer,count] of [7,6,5].entries()){
      for(let j=0;j<count;j++){
        const angle=2*PI*j/count+.63*layer+.1;
        const g=petal(.218-.048*layer,.113-.017*layer,angle,layer);
        add(g,0xffffff,...crown(.008+layer*.032),0,pitch,yaw);
      }
    }
    o(0xff8109,...crown(.132),.05,.049,.046,0,pitch,yaw);
    for(let i=0;i<10;i++){
      const a=2*PI*i/10,r=i%2?.034:.049;
      const tip=crown(.167).addScaledVector(right,r*cos(a)).addScaledVector(up,r*sin(a));
      o(0xffda4b,...tip,.013,.015,.013);
    }
    o(0xffed87,...crown(.179),.018,.018,.018);
  });
  // 花下的绳圈和四股流苏共用摆轴。局部 +Z 朝外，绳圈留在前层。
  const pivot=new T.Group(),pendant=new T.Group();
  body.add(pivot);
  pivot.position.copy(knot);
  pivot.rotation.y=yaw;
  pivot.add(pendant);
  // 从挂点按高度采样团子外轮廓，到最宽处后沿重力方向垂下。
  const shellScale=Math.hypot(outward.x,outward.z/depthRatio);
  const clearance=gap/2*axis.dot(outward);
  function drape(drop){
    let lo=.45,hi=u+.03;
    for(let i=0;i<18;i++){
      const mid=(lo+hi)/2;
      if(profile.getPoint(mid).y<knot.y-drop)lo=mid;else hi=mid;
    }
    const delta=(profile.getPoint(hi).x-r)/shellScale-clearance;
    return delta+.024*ease(drop,0,.115);
  }
  joint(pendant,material,(o,rod,add)=>{
    // 外宽含绳径，后圈稍短，向外错开。
    const rope=.011;
    const halfWidth=(hangs[3][0]+.0135)*.90-rope;
    for(const front of [false,true]){
      const end=front?.263:.231;
      const point=(x,d)=>{
        const offset=(front?-.012:.024)*ease(d,.048,end-.035);
        const layer=.042*ease(d,0,.13)+.004*ease(d,.082,.135)+(front ? .036*ease(d,.095,.20) : 0);
        return new T.Vector3(x*halfWidth+offset,-d,drape(d)+layer);
      };
      // 两侧向外倾 10°，用 80° 内角的圆弧过渡到底边。
      const radius=.028;
      const side=sign=>[new T.Vector3(),point(sign*.46,.084),
        point(sign*.84,end-.09),...[-10,15,40,65,90].map(deg=>{
          const a=T.MathUtils.degToRad(deg);
          return point(sign*(1-radius*(1-Math.cos(a))/halfWidth),
            end-radius*(1-Math.sin(a)));
        })];
      const loop=new T.CatmullRomCurve3([
        ...side(-1),point(0,end),...side(1).reverse()
      ]);
      add(new T.TubeGeometry(loop,56,rope,12,false),front?0xb7122c:0x8f0d24,0,0,0);
    }
  });
  const cords=hangs.map(([dx,drop,red])=>{
    const cord=new T.Group();
    pendant.add(cord);
    joint(cord,material,(o,rod,add)=>{
      // 四股与绳圈共用结心和摆动原点，横向间距只在结下逐渐展开。
      const len=drop-lower.y,dz=drape(len);
      const points=[new T.Vector3()];
      for(let i=1;i<=32;i++){
        const d=len*i/32;
        points.push(new T.Vector3(dx*ease(d,0,.165),-d,drape(d)));
      }
      const line=new T.CatmullRomCurve3(points);
      add(new T.TubeGeometry(line,36,red?.0135:.007,10,false),red?0xb50924:gold,0,0,0);
      rod(0xffb524,dx,.067-len,dz,red?.019:.011,red?.135:.096);
      o(0xffdf7f,dx,(red?.136:.116)-len,dz,red?.019:.012,.01,.014);
      o(0xffc43a,dx,-len-.009,dz,red?.022:.014,.025,.016);
    });
    return cord;
  });
  return (phase,speed,motion,breeze,t,hop)=>{
    pendant.rotation.z=motion*(.205*speed*sin(phase-.94)+(.004+.065*breeze)*sin(t*2.2));
    pendant.rotation.x=-.018*hop;
    for(const [i,cord] of cords.entries()){
      const lag=(i===1||i===2) ? .36 : 1.14;
      cord.rotation.z=.004*motion*(speed*sin(phase-lag-i*.3)+breeze*sin(t*2.4+i));
      cord.rotation.x=-.006*speed*(1+cos(phase-lag));
    }
  };
}

export const expressions=['normal','happy','wink','sparkle','pout','sleepy'];

// 五官直接绘在团子的表面。用模型坐标定位，侧身、眨眼和弹跳都共用身体的深度。
function dangoFace(material,pig,style){
  const open={value:1},mood={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.eyeOpen=open;
    shader.uniforms.look={value:style==='first'?1:style==='second'?2:0};
    shader.uniforms.mood=mood;
    shader.uniforms.isPig={value:pig};
    shader.vertexShader='varying vec3 doughPos, doughNormal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n doughPos=position; doughNormal=normalMatrix*normal;');
    shader.fragmentShader=`
      varying vec3 doughPos, doughNormal;
      uniform float eyeOpen;
      uniform int mood;
      uniform int look;
      uniform bool isPig;
      float ink(float dist){
        float aa=max(.0001,.55*fwidth(dist));
        return 1.-smoothstep(-aa,aa,dist);
      }
      float stroke(vec2 p,vec2 a,vec2 b,float r){
        vec2 v=b-a;
        return ink(length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.))-r);
      }
      float ovalMask(vec2 p, vec2 r){
        float d=length(p/r);
        float aa=max(.001,.5*fwidth(d));
        return 1.0-smoothstep(1.0-aa,1.0+aa,d);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 face=vec2(abs(doughPos.x),doughPos.y);
      // 小猪以眼距为基准，眼宽约 22%，鼻盘宽约 80%。
      vec2 e=face-(isPig ? vec2(.256,.573) : vec2(.16,.518));
      vec2 eye=e/vec2(1.,eyeOpen);
      if(isPig)eye*=vec2(1.,2.12);
      vec2 blush=(face-vec2(.359,.393))/vec2(.103,.052);
      float cheek=1.-smoothstep(.38,1.32,length(blush));
      float outline=ovalMask(eye,vec2(.056,.148));
      float iris=ovalMask(eye+vec2(0.,.012),vec2(.046,.124));
      float pupil=ovalMask(eye-vec2(0.,.026),vec2(.032,.084));
      float shine=ovalMask(eye-vec2(-.005,.058),vec2(.027,.05));
      float glint=ovalMask(eye-vec2(.013,-.091),vec2(.011,.012));
      vec3 amber=mix(vec3(1.,.68,.035),vec3(.34,.028,.006),smoothstep(-.092,.024,eye.y));
      // 三代眼形共用同一轮廓，只让瞳孔、虹膜和反光有细微差别。
      vec3 center=vec3(.12,.015,.008);
      if(look==1){
        amber=mix(vec3(1.,.77,.19),vec3(.36,.068,.015),smoothstep(-.092,.024,eye.y));
        center=vec3(.15,.039,.014);
        pupil=ovalMask(eye-vec2(0.,.023),vec2(.028,.074));
        shine=ovalMask(eye-vec2(-.006,.065),vec2(.024,.042));
      }else if(look==2){
        float upper=smoothstep(-.01,.077,eye.y);
        amber=mix(vec3(1.,.51,.044),vec3(.48,.039,.009),smoothstep(-.109,.018,eye.y));
        amber=mix(amber,vec3(.012,.079,.073),upper);
        center=mix(center,vec3(.009,.036,.034),upper);
        glint=max(glint,ovalMask(eye-vec2(-.017,-.073),vec2(.006,.007)));
      }
      vec3 color=mix(vec3(.021,.006,.017),amber,iris);
      color=mix(color,center,pupil);
      color=mix(color,vec3(1.,.96,.86),max(shine,glint)*smoothstep(.12,.45,eyeOpen));
      float socket=0.,fold=0.,crest=0.;
      if(isPig){
        // 靠鼻侧的一点高光，虹膜上缘藏在眼窝的阴影里。
        vec2 q=eye/vec2(.056,.148);
        float r=length(q);
        socket=(1.-smoothstep(.86,1.46,length(q-vec2(0.,.13))))*smoothstep(-.55,.64,q.y);
        // 上睑的内缘压住虹膜，外缘向两角渐细。
        float arc=q.y+.52*q.x*q.x-.06*q.x;
        float taper=(1.-smoothstep(.65,1.24,abs(q.x)))*smoothstep(.28,.85,eyeOpen);
        fold=taper*(1.-smoothstep(.18,.48,abs(arc-1.12)));
        crest=taper*(1.-smoothstep(.04,.31,abs(arc-1.19)));
        outline*=1.-taper*smoothstep(.77,.92,arc);
        vec3 blue=mix(vec3(.145,.28,.46),vec3(.009,.023,.051),smoothstep(-.83,.65,q.y));
        blue*=1.-.42*smoothstep(.62,.96,r);
        color=mix(blue,vec3(.006,.012,.026),smoothstep(.82,1.,r));
        color=mix(color,vec3(.003,.005,.011),ovalMask(q-vec2(-.025,.01),vec2(.435,.399)));
        shine=ovalMask(q-vec2(-.27,.46),vec2(.245,.22));
        color=mix(color,vec3(1.),shine*smoothstep(.12,.45,eyeOpen));
        amber=blue;
      }
      vec3 brown=vec3(.044,.009,.013);
      if(mood==1 || mood==5){
        socket=0.;fold=0.;crest=0.;
        float bend=mood==1 ? 7. : -3.6;
        vec2 lid=vec2(e.x,e.y+bend*e.x*e.x+(mood==1 ? -.025 : .038));
        outline=stroke(lid,vec2(-.072,0.),vec2(.072,0.),.014);
        color=brown;
        if(mood==1)cheek*=1.22;
      }else if(mood==2){
        float closed=step(0.,doughPos.x);
        socket*=1.-closed;
        float wink=stroke(vec2(e.x,abs(e.y)),vec2(-.054,0.),vec2(.06,.041),.014);
        outline=mix(outline,wink,closed);
        color=mix(color,brown,closed);
      }else if(mood==3){
        vec2 star=abs(eye-vec2(0.,.024))/vec2(.055,.103);
        float light=ink(sqrt(star.x)+sqrt(star.y)-1.12);
        color=mix(vec3(.042,.008,.014),amber,iris);
        color=mix(color,vec3(1.,.94,.54),max(light,glint)*smoothstep(.12,.45,eyeOpen));
      }else if(mood==4){
        socket=0.;
        float lid=ink(eye.y-.025-.43*eye.x);
        outline=outline*lid;
        float brow=stroke(eye,vec2(-.06,-.001),vec2(.058,.05),.013);
        outline=max(outline,brow);
        color=mix(color,brown,brow);
        cheek*=1.26;
      }
      float rim=pow(1.-abs(dot(vec3(0.,0.,1.),normalize(doughNormal))),2.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.64,.37),.25*rim);
      if(doughPos.z>0.){
        diffuseColor.rgb*=1.-.55*socket;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*mix(vec3(.39,.224,.155),vec3(1.,.86,.73),crest),fold);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(1.,.085,.16),cheek*(isPig ? .16 : .76));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*color,outline);
      }
    `);
  };
  return {open,mood};
}

// 两颗团子沿中轴叠放，底缘略陷进下层的弧面。
function stackedPig(parent,material){
  const pig=new T.Group(),dough=new T.Group();
  parent.add(pig);
  pig.position.y=1.062;
  pig.add(dough);
  dough.scale.set(.40,.385,.40);
  const skin=material.clone(),face=paintDough(dough,skin,true);
  joint(dough,material,(o,rod,add)=>{
    // 在鼻盘上压出鼻孔，保留下沿的亮边。
    const nose=new T.SphereGeometry(1,144,80),pos=nose.attributes.position,colors=[];
    const rose=new T.Color(0xdba398),shade=new T.Color(0x75463e);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const d=Math.hypot((Math.abs(x)-.344)/.122,y/.218);
      const pit=z>0?1-ease(d,.58,1.05):0;
      pos.setXYZ(i,.205*x*(1-.10*y),.147*y,.094*z-.022*pit);
      const tint=rose.clone().lerp(shade,pit*(.75+.23*ease(y,-.15,.08)));
      colors.push(tint.r,tint.g,tint.b);
    }
    nose.computeVertexNormals();
    nose.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    add(nose,0xffffff,0,.412,.694);
    for(const s of [-1,1]){
      o(0x719361,s*.079,.133,.645,.054,.13,.035,s*.84,.32);
    }
    o(0x587848,0,.199,.67,.063,.052,.047);
    add(new T.TorusGeometry(.702,.046,12,80).scale(1,depthRatio,1),0x769765,0,.19,0,0,PI/2);
  });
  const ears=[-1,1].map(s=>{
    const ear=joint(dough,material,(o,rod,add)=>{
      const curve=new T.CatmullRomCurve3([[0,0,0],[.144,.097,.02],[.25,.052,.065],
        [.33,-.093,.119],[.44,-.172,.138]].map(([x,y,z])=>new T.Vector3(s*x,y,z)));
      const g=new T.PlaneGeometry(1,1,32,32),p=g.attributes.position,colors=[];
      for(let i=0;i<p.count;i++){
        const t=Math.floor(i/33)/32,a=s*(i%33)*PI/16;
        const c=curve.getPoint(t),v=curve.getTangent(t);
        const w=sin(PI*t)**.56,r=.093*w*cos(a);
        p.setXYZ(i,c.x-s*r*v.y,c.y+s*r*v.x,c.z+.151*w*sin(a));
        const tint=new T.Color(0xffdfcb).lerp(new T.Color(0xe48f86),
          ease(sin(a),.62,.98)*ease(t,.08,.36)*(1-ease(t,.69,.94)));
        colors.push(tint.r,tint.g,tint.b);
      }
      g.computeVertexNormals();
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      add(g,0xffffff,0,0,0);
    });
    ear.position.set(.345*s,.932,.075);
    return ear;
  });
  return {pig,ears,face,skin};
}

function paintDough(body,skin,pig,style){
  const face=dangoFace(skin,pig,style);
  joint(body,skin,(o,rod,add)=>{
    const dough=plushForm(doughProfile,depthRatio,80);
    const pos=dough.attributes.position,colors=[];
    const palette=pig?[0xeec1a9,0xffedda]:style==='first'?[0xe88d84,0xffd5b7]:
      style==='second'?[0xf16c3c,0xffcc9f]:[0xff7952,0xffbe82];
    const [peach,apricot]=palette.map(hex=>new T.Color(hex));
    for(let i=0;i<pos.count;i++){
      const c=peach.clone().lerp(apricot,ease(pos.getY(i),.1,1.08));
      colors.push(c.r,c.g,c.b);
    }
    dough.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    add(dough,0xffffff,0,0,0);
  });
  return face;
}

// 原点在底面中心，朝 +Z。小猪首次显示时才构建。
export function makeHinome({style='camellia'}={}){
  const root=new T.Group(),body=new T.Group();
  root.name='Hinome';
  root.add(body);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const skin=material.clone();
  const face=paintDough(body,skin,false,style);
  const swing=style==='first'||style==='second' ? twinKnots(body,material,style==='first') : camellia(body,material);
  let friend;
  function showPig(on){
    if(on && !friend)friend=stackedPig(body,material);
    if(friend)friend.pig.visible=on;
  }
  const shade=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({
    color:0x5c2930,transparent:true,opacity:.27,depthWrite:false
  }));
  shade.rotation.x=-PI/2;
  shade.position.y=.006;
  shade.renderOrder=-1;
  root.add(shade);

  // 纯时间采样，stride 每增加 2 完成一次跳跃。静止时只呼吸和眨眼。
  function pose({time:t=0,stride=0,speed=0,run=0,glance=0,motion=1,
    night=0,dusk=0,breeze=0,shadow=true,blink,expression='normal'}={}){
    // 每两步一跳。抛物线腾空，触地时蓄力再弹起。
    const cycle=(stride/2)%1;
    const air=T.MathUtils.clamp((cycle-.09)/.82,0,1);
    const hop=4*air*(1-air)*speed;
    const squash=(1-ease(Math.min(cycle,1-cycle),0,.135))*speed;
    const stretch=.105*hop-.19*squash+.013*motion*sin(t*3)*(1-speed);
    // 每一跳向左右交替偏身，落地回正，跳起来像在开心地晃。
    const cheer=sin(PI*stride/2);
    body.position.set(.105*hop*cheer,(.31+.17*run)*hop,0);
    body.rotation.set(-.06*hop,glance+.045*hop*cheer,.17*hop*cheer);
    const width=1/Math.sqrt(1+stretch);
    body.scale.set(width,1+stretch,width);
    const blinkTime=(t+1.26)%3.52;
    face.mood.value=Math.max(0,expressions.indexOf(expression));
    face.open.value=1-.955*(blink??motion*(1-ease(Math.abs(blinkTime-1.76),.014,.108)));
    // 主摆动整体同步，独立摆差限制在相邻绳股的净间距内。
    if(friend?.pig.visible){
      const {ears,pig}=friend;
      pig.scale.set(width**-.5,(1+stretch)**-.5,width**-.5);
      friend.face.open.value=1-.955*motion*(1-ease(Math.abs((t+.37)%4.12-2),.018,.124));
      friend.face.mood.value=expression==='sleepy'?5:0;
      ears[1].rotation.z=.19*hop-.14*squash+.022*motion*sin(t*3);
      ears[0].rotation.z=-ears[1].rotation.z;
    }
    swing(PI*stride,speed,motion,breeze,t,hop);
    shade.scale.set(.68-.18*hop+.08*squash,.47-.12*hop,1);
    shade.position.x=.065*hop*cheer;
    shade.visible=shadow;
    material.color.setRGB(1-night*.2,1-night*.18-dusk*.1,1-dusk*.13);
    skin.color.copy(material.color);
    friend?.skin.color.copy(material.color);
  }
  function dispose(){
    root.removeFromParent();
    friend?.skin.dispose();
    root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
    for(const mat of [material,skin,shade.material])mat.dispose();
  }
  pose();
  return {root,pose,showPig,dispose};
}
