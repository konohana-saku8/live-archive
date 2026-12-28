import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 刚性部件按关节合批。颜色烘到顶点，正片与地面的镜像共用几何体。
export function joint(parent,material,build){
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

// 按毛绒玩偶的轮廓放样，横截面可压扁，避免脸颊、肚子和大腿出现球形接缝。
export function plushForm(profile,depth=1,segments=32){
  const curve=new T.SplineCurve(profile.map(([r,y])=>new T.Vector2(r,y)));
  return new T.LatheGeometry(curve.getPoints(segments),segments).scale(1,1,depth);
}
