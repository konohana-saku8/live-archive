import * as T from 'three';

// 湖上方的岩岬。台面、断层和草叶共用一批顶点，轮廓由世界坐标固定。
export function makeHeadland(length){
  const scene=new T.Scene();
  const positions=[],colors=[];
  const tint=new T.Color();
  const random=i=>T.MathUtils.euclideanModulo(Math.sin(i*78.233+1.87)*43758.5453,1);
  function tri(a,b,c,color,light=1){
    positions.push(...a,...b,...c);
    tint.set(color).multiplyScalar(light);
    for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
  }
  const rim=[];
  for(let i=0;i<=44;i++){
    const x=9-i*.23;
    rim.push([x,0,3.35+.22*Math.sin(x*2.9)+.21*random(i)]);
  }
  for(let i=1;i<=64;i++){
    const apron=.95*T.MathUtils.smoothstep(i,7,45);
    rim.push([-.94-.18*Math.sin(i*.27)-.19*random(i+55)-i*.004-apron,0,3.58+i*(length-3.58)/64]);
  }
  rim.push([9,0,length],rim[0]);
  const ledges=[rim];
  for(const [layer,y] of [-.08,-.21,-.85,-1.55,-4.8].entries()){
    ledges.push(rim.map(([x,,z],i)=>{
      const d=layer<2?.03:random(i+layer*16)*.16;
      return [x+d,y-random(i+layer)*Math.abs(y)*.24,z+d*.58];
    }));
  }
  // 与岸顶错开的低矮岩柱，靠近时岩壁与远处的湖面产生视差。
  for(let i=0;i<18;i++){
    const x=-1.36-random(i+3)*.5,z=3.7+i*.28;
    const y=-.17-.47*random(i+5),r=.21+.22*random(i+7);
    const ring=[];
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3+i;
      ring.push([x+r*Math.cos(a),y-.12*random(51*i+j),z+r*Math.sin(a)]);
    }
    for(let j=0;j<6;j++){
      const a=ring[j],b=ring[(j+1)%6],light=.58+.51*random(i*10+j);
      tri(a,b,[x,y,z],0xbb815c,light);
      const p=[a[0]+.16,-5,a[2]],q=[b[0]+.16,-5,b[2]];
      tri(a,b,p,0x744655,light);
      tri(b,p,q,0x54354b,light);
    }
  }
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],b=rim[i];
    tri(a,b,[2,0,8],0x6b553f,.97+.035*random(i));
    for(let j=0;j<5;j++){
      const [p,q]=[ledges[j],ledges[j+1]];
      const color=[0xf9c86f,0xaa6b42,0x835054,0x583d50,0x392f48][j];
      const l=.65+.48*random(i);
      tri(p[i-1],p[i],q[i],color,l);
      tri(q[i],q[i-1],p[i-1],color,l*.76);
    }
    // 日出勾亮崖沿的草穗。
    if(a[2]>length-.3 || b[2]>length-.3)continue;
    for(let j=0;j<19;j++){
      const k=i*71+j*11, t=random(k);
      const x=a[0]+t*(b[0]-a[0])+random(k+1)*.21;
      const z=a[2]+t*(b[2]-a[2])+random(k+2)*.28;
      const h=.025+.16*random(k+3)**3;
      tri([x,0,z],[x+.025,0,z+.014],[x+.074*random(k+4),h,z-.04],
        j%5?0xd49c4e:0xffdb8d,.5+random(k+5)*.72);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  return scene;
}
