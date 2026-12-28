import * as T from 'three';
import { joint } from './forms.js';

const { PI, sin, cos } = Math;
const red=0xe43c24, vermilion=0xfa602d, gold=0xffbf54;

// 每一瓣都是从结心绕出又回到结心的一段绳。初代为圆角菱形，二代为水滴形。
function loop(add,angle,color,radius,diamond,depth=0,dy=0){
  const shape=diamond
    ? [[0,0],[.052,.056],[.091,.074],[.139,.043],[.166,0],[.139,-.043],[.091,-.074],[.052,-.056]]
    : [[0,0],[.058,.046],[.117,.061],[.158,.04],[.17,0],[.158,-.04],[.117,-.061],[.058,-.046]];
  const points=shape.map(([x,y])=>new T.Vector3(x*cos(angle)-y*sin(angle),
    x*sin(angle)+y*cos(angle),depth+.11*x));
  const curve=new T.CatmullRomCurve3(points,true);
  add(new T.TubeGeometry(curve,40,radius,10,true),color,0,dy,0);
}

function tassel(body,material,mount){
  // 红绳从结心背面出发，绕过团子的弧面，再竖直垂到金帽。
  const pivot=new T.Group();
  body.add(pivot);
  mount.updateMatrix();
  pivot.position.set(0,0,.055).applyMatrix4(mount.matrix);
  pivot.rotation.y=Math.atan2(pivot.position.x,pivot.position.z);
  const cord=new T.CubicBezierCurve3(new T.Vector3(),
    new T.Vector3(0,-.095,.018),new T.Vector3(0,-.18,.17),new T.Vector3(0,-.29,.17));
  joint(pivot,material,(o,rod,add)=>{
    add(new T.TubeGeometry(cord,24,.012,10,false),0xaa1922,0,0,0);
  });
  const fringe=joint(pivot,material,(o,rod,add)=>{
    o(0xffcf62,0,-.044,0,.018,.018,.018);
    add(new T.CylinderGeometry(.016,.046,.054,24),gold,0,-.068,0);
    rod(0xffdb75,0,-.094,0,.048,.011);
    add(new T.CylinderGeometry(.038,.058,.246,32),0xbd1727,0,-.218,0);
    for(let i=0;i<18;i++){
      const a=i*PI/9;
      const g=new T.CylinderGeometry(.008,.011,.244,8);
      g.rotateX(-.082).rotateY(a);
      add(g,[0xf94235,0xe7292a,0xff6950][i%3],.047*sin(a),-.218,.047*cos(a));
    }
  });
  fringe.position.copy(cord.v3);
  // 金帽顶端位于流苏局部原点下方 .04。
  fringe.position.y+=.04;
  return pivot;
}

export function twinKnots(body,material,first){
  const fringes=[];
  for(const side of [-1,1]){
    const mount=new T.Group();
    body.add(mount);
    mount.position.set(side*.448,.877,.298);
    mount.rotation.set(-.27,.39*side,0,'YXZ');
    if(first){
      mount.position.set(side*.48,.88,.35);
      mount.rotation.set(-.55,.55*side,0,'YXZ');
      joint(mount,material,(o,rod,add)=>{
        o(0xab201a,0,0,.018,.041,.041,.099);
        for(let i=0;i<4;i++)loop(add,i*PI/2,i%2?vermilion:red,.026,true,.083);
        o(0xdf3020,0,0,.09,.046,.046,.036);
        o(0xff7337,0,0,.118,.023,.023,.011);
      });
      fringes.push(tassel(body,material,mount));
    }else{
      // 前后两副完整的蝴蝶结以同一个橙色结心束住。
      joint(mount,material,(o,rod,add)=>{
        o(0xa83417,0,0,0,.044,.044,.082);
        for(const a of [0,PI]){
          loop(add,a-side*.66,red,.026,false,.074,-.047);
          loop(add,a-side*.85,0xffda83,.023,false,.129,.008);
        }
        o(0xe0491c,0,0,.105,.033,.056,.06,-side*.73);
        o(0xff902c,0,0,.151,.026,.046,.021,-side*.73);
      });
    }
  }
  return (phase,speed,motion,breeze,t,hop)=>{
    for(const [i,fringe] of fringes.entries()){
      fringe.rotation.z=motion*(.14*speed*sin(phase-.76+i*.24)+(.01+.07*breeze)*sin(t*2.2+i));
      fringe.rotation.x=-.042*hop;
    }
  };
}
