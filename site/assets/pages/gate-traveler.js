import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const sides=[-1,1];
const gold=0xffb323;

// 刚性部件按关节合批。颜色烘到顶点，正片与地面的镜像共用几何体。
function joint(parent,material,build){
  const parts=[];
  function add(g,color,x,y,z,roll=0,pitch=0,yaw=0){
    g.rotateX(pitch).rotateY(yaw).rotateZ(roll).translate(x,y,z);
    const n=g.attributes.normal, colors=[], tint=new T.Color(color);
    const albedo=g.attributes.color;
    for(let i=0;i<n.count;i++){
      if(albedo)tint.fromBufferAttribute(albedo,i);
      const light=.84+.26*n.getY(i)-.1*n.getX(i);
      const rim=Math.pow(Math.max(0,n.getY(i)*.82-n.getX(i)*.55),6)*.41;
      colors.push(tint.r*light+rim,tint.g*light+rim*.71,tint.b*light+rim*.44);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    parts.push(g);
  }
  function oval(color,x,y,z,w,h,d,...angles){
    const g=new T.SphereGeometry(1,w>.3?36:16,w>.3?24:12);
    add(g.scale(w,h,d),color,x,y,z,...angles);
  }
  function rod(color,x,y,z,r,h,angle=0){
    add(new T.CylinderGeometry(r,r,h,12),color,x,y,z,angle);
  }
  build(oval,rod,add);
  const mesh=new T.Mesh(mergeGeometries(parts),material);
  parts.forEach(g=>g.dispose());
  parent.add(mesh);
  return mesh;
}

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

// 团子侧剖面的半径，用来把流苏贴着弧面摆放，避免绳身陷进模型。
const doughProfile=[[0,0],[.34,0],[.55,.035],[.695,.126],[.765,.267],[.767,.417],
  [.71,.619],[.591,.826],[.418,.979],[.219,1.068],[0,1.098]];
function doughRadius(y){
  for(let i=1;i<doughProfile.length;i++){
    const [r0,y0]=doughProfile[i-1], [r1,y1]=doughProfile[i];
    if(y<=y1)return r0+(r1-r0)*Math.min(1,Math.max(0,(y-y0)/(y1-y0)));
  }
  return 0;
}

// 团子在某个方位角上的表面径向距离（身体深度方向压扁到 .92），用来判断绳结和流苏离体表多远。
function shellRadius(y,az){
  const p=doughRadius(y), s=Math.sin(az), c=Math.cos(az);
  return p/Math.sqrt(s*s+c*c/(.92*.92));
}

function camellia(body,material){
  const flower=new T.Group();
  body.add(flower);
  // 头饰沿团子表面从侧肩往正面挪一点，让花下四股流苏都落在正面可见区域。
  flower.position.set(.491,.86,0);
  flower.scale.setScalar(1.12);
  // 蝴蝶结往前贴到花面下缘，金珠和横扣正好压住四股流苏的挂环，侧面看也连在花上。
  const knot=new T.Vector3(.004,-.132,.152);
  joint(flower,material,(o,rod,add)=>{
    for(let i=0;i<7;i++){
      const a=i*2*PI/7;
      o(0xaf1322,.112*sin(a),.112*cos(a),0,.103,.11,.07,-a);
      o(0xf13713,.09*sin(a+.4),.09*cos(a+.4),.057,.076,.089,.056,-a-.4,.38);
      o(0xff5318,.058*sin(a),.058*cos(a),.101,.048,.069,.04,-a,.57);
      o(gold,.04*sin(a),.04*cos(a),.148,.013,.017,.015);
    }
    o(0xffcc38,0,0,.137,.036,.036,.031);
    for(const s of sides){
      add(new T.TorusGeometry(.078,.013,6,24).scale(.55,1,1),0xb70e22,knot.x+s*.058,knot.y-.012,knot.z-.028,s*.38);
    }
    // 花下的红绳结收在花面下缘，金珠与横扣把四股流苏的挂环连成一体。
    o(0xa81620,knot.x,knot.y,knot.z-.018,.048,.042,.076);
    o(gold,knot.x,knot.y,knot.z,.034,.033,.033);
    o(gold,knot.x,knot.y,knot.z+.006,.066,.021,.024);
  });
  // 花下一根红绳系成蝴蝶结，垂下两股带金色装饰的红流苏；旁边另有两股更短更细的纯金流苏。
  // 两红两金交叉排列、彼此靠拢，四条都是从上到下笔直垂下的直线，挂在团子最宽轮廓外侧。
  const cords=[['red',-.0455,-.118,.072,.45],['gold',-.0109,-.138,.072,.285],
    ['red',.0140,-.118,.072,.47],['gold',.0553,-.138,.072,.255]].map(([kind,x,y,z,len])=>{
    const cord=new T.Group();
    body.add(cord);
    const red=kind==='red';
    const L=1.12*len, drop=L+(red?.0202:.018), rad=red?.0216:.013, gap=red?.015:.012, seg=28;
    // 花贴在团子上，流苏又要笔直垂在团子最宽处外侧：对每根流苏求一个最小的挂点外移量，
    // 模拟花在正面、背面两种姿态以及左右摆动时的挂点，确保整条竖线都离表面留出间隙。
    let lo=0, hi=.24;
    for(let k=0;k<36;k++){
      const M=(lo+hi)/2;
      let ok=true;
      for(let u=0;u<=1;u++)for(const roll of [-.095,0,.095]){
        const yaw=.51+2.04*u, px=.433+.058*u, pz=.359-.712*u;
        const cr=Math.cos(roll), sr=Math.sin(roll);
        const lx0=x*1.12, ly0=y*1.12, lz0=(z+M/1.047)*1.12;
        const lx=lx0*cr-ly0*sr, ly=lx0*sr+ly0*cr;
        const c=Math.cos(yaw), s=Math.sin(yaw);
        const wx=px+c*lx+s*lz0, wz=pz-s*lx+c*lz0, rho=Math.hypot(wx,wz);
        const az=Math.atan2(wx,wz), ay=.86+ly;
        for(let j=0;j<=16;j++){
          if(rho<shellRadius(ay-drop*j/16,az)+rad+gap){ok=false;break;}
        }
        if(!ok)break;
      }
      if(ok)hi=M; else lo=M;
    }
    // 挂点仍在花下蝴蝶结这一侧，只沿花朝外挪一点，绳结和挂环直接相接。
    const local=new T.Vector3(x,y,z+hi/1.047);
    const pts=[];
    for(let i=0;i<=seg;i++) pts.push(new T.Vector3(0,-drop*(i/seg),0));
    const tail=0;
    joint(cord,material,(o,rod,add)=>{
      if(red){
        add(new T.TorusGeometry(.019,.0067,6,16),0xb51622,0,.002,0,0,0,PI/2);
        o(gold,0,-.0168,0,.0146,.0123,.0134);
        add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),44,.0128,8,false),0xa81620,0,0,0);
        rod(gold,tail,.047-L,0,.020,.13);
        o(gold,tail,-(L+.0291),0,.0216,.036,.0216);
      }else{
        add(new T.TorusGeometry(.0125,.0045,6,16),gold,0,.002,0,0,0,PI/2);
        o(gold,0,-.012,0,.0092,.009,.0092);
        add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),36,.0068,8,false),gold,0,0,0);
        rod(gold,tail,-L-.002,0,.0105,.05);
        o(gold,tail,-(L+.030),0,.013,.024,.013);
      }
    });
    cord.userData.anchor=local;
    cord.userData.red=red;
    return cord;
  });
  return {flower,cords};
}

// 按毛绒玩偶的轮廓放样，横截面可压扁，避免脸颊、肚子和大腿出现球形接缝。
function plushForm(profile,depth=1,segments=32){
  const curve=new T.SplineCurve(profile.map(([r,y])=>new T.Vector2(r,y)));
  return new T.LatheGeometry(curve.getPoints(segments),segments).scale(1,1,depth);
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

// 五官直接绘在团子的表面。用模型坐标定位，侧身、眨眼和弹跳都共用身体的深度。
function dangoFace(material){
  const open={value:1};
  material.onBeforeCompile=shader=>{
    shader.uniforms.eyeOpen=open;
    shader.vertexShader='varying vec3 doughPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n doughPos=position;');
    shader.fragmentShader=`
      varying vec3 doughPos;
      uniform float eyeOpen;
      float ovalMask(vec2 p, vec2 r){
        float d=length(p/r);
        float aa=max(.001,.5*fwidth(d));
        return 1.0-smoothstep(1.0-aa,1.0+aa,d);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 face=vec2(abs(doughPos.x),doughPos.y);
      vec2 eye=(face-vec2(.16,.518))/vec2(1.,eyeOpen);
      float cheek=ovalMask(face-vec2(.359,.393),vec2(.094,.046));
      float outline=ovalMask(eye,vec2(.056,.148));
      float iris=ovalMask(eye+vec2(0.,.012),vec2(.046,.124));
      float pupil=ovalMask(eye-vec2(0.,.026),vec2(.032,.084));
      float shine=ovalMask(eye-vec2(-.005,.058),vec2(.027,.05));
      float glint=ovalMask(eye-vec2(.013,-.091),vec2(.011,.012));
      vec3 amber=mix(vec3(1.,.68,.035),vec3(.34,.028,.006),smoothstep(-.092,.024,eye.y));
      vec3 color=mix(vec3(.021,.006,.017),amber,iris);
      color=mix(color,vec3(.12,.015,.008),pupil);
      color=mix(color,vec3(1.,.96,.86),max(shine,glint)*smoothstep(.12,.45,eyeOpen));
      if(doughPos.z>0.){
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(1.,.085,.16),cheek*.9);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*color,outline);
      }
    `);
  };
  return open;
}

export function makeTraveler(scene) {
  const root=new T.Group(), body=new T.Group();
  scene.add(root); root.add(body);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  // 团子底部留一小片平面，缩放中心落在地上。
  const skin=material.clone();
  const eyeOpen=dangoFace(skin);
  joint(body,skin,(o,rod,add)=>{
    const dough=plushForm([[0,0],[.34,0],[.55,.035],[.695,.126],[.765,.267],
      [.767,.417],[.71,.619],[.591,.826],[.418,.979],[.219,1.068],[0,1.098]],.92,56);
    const pos=dough.attributes.position,colors=[];
    const peach=new T.Color(0xff7952),apricot=new T.Color(0xffbe82);
    for(let i=0;i<pos.count;i++){
      const c=peach.clone().lerp(apricot,ease(pos.getY(i),.1,1.08));
      colors.push(c.r,c.g,c.b);
    }
    dough.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    add(dough,0xffffff,0,0,0);
  });
  const {flower,cords}=camellia(body,material);
  const cordX=new T.Vector3(), cordY=new T.Vector3(0,1,0), cordZ=new T.Vector3();
  const cordBasis=new T.Matrix4();
  const shade=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({
    color:0x5c2930,transparent:true,opacity:.27,depthWrite:false
  }));
  shade.rotation.x=-PI/2;
  shade.position.y=.006;
  shade.renderOrder=-1;
  root.add(shade);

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
    // 每两步一跳。抛物线腾空，触地时蓄力再弹起。
    const cycle=(stride/2)%1;
    const air=T.MathUtils.clamp((cycle-.09)/.82,0,1);
    const hop=4*air*(1-air)*speed;
    const squash=(1-ease(Math.min(cycle,1-cycle),0,.135))*speed;
    const stretch=.105*hop-.19*squash+.013*motion*sin(t*3)*(1-speed);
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
    // 每一跳向左右交替偏身，落地回正，跳起来像在开心地晃。
    const cheer=sin(PI*stride/2);
    body.position.set(.105*hop*cheer,(.31+.17*run)*hop,0);
    body.rotation.set(-.06*hop,glance+.045*hop*cheer,.17*hop*cheer);
    const width=1/Math.sqrt(1+stretch);
    body.scale.set(width,1+stretch,width);
    eyeOpen.value=1-.96*motion*Math.max(0,1-Math.abs((t+.41)%3.52-.91)*10);
    flower.position.x=.491-.058*turn;
    flower.position.z=-.353+.712*turn;
    flower.rotation.y=2.55-2.04*turn;
    // 四股流苏共用同一摆角，再按挂点横向次序加一点固定差：右侧角度略小、左侧略大。
    // 这样不管正向还是反向摆动，它们在同一高度上只会比静止时略分开，不会互相追尾穿插。
    const sway=sin(PI*stride-.78)*speed;
    flower.rotation.z=.095*sway;
    const swing=.21*sway+.104*lake*motion*sin(t*2.2);
    for(let i=0;i<cords.length;i++){
      const cord=cords[i];
      cord.position.copy(cord.userData.anchor).multiplyScalar(flower.scale.x)
        .applyEuler(flower.rotation).add(flower.position);
      const r=Math.hypot(cord.position.x,cord.position.z)||1;
      cordX.set(cord.position.x/r,0,cord.position.z/r);
      cordZ.set(-cord.position.z/r,0,cord.position.x/r);
      cordBasis.makeBasis(cordX,cordY,cordZ);
      cord.quaternion.setFromRotationMatrix(cordBasis);
      // 绕径向轴左右摆，绳尾只在团子外侧扫动，不会往模型里穿。
      cord.rotateX(swing+.014*(i-1.5));
    }
    shade.scale.set(.68-.18*hop+.08*squash,.47-.12*hop,1);
    shade.position.x=.065*hop*cheer;
    shade.visible=stairs===0 || z<-.48;
    material.color.setRGB(1-night*.2,1-night*.18-dusk*.1,1-dusk*.13);
    skin.color.copy(material.color);
    return root.position;
  };
}
