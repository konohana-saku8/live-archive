import * as T from 'three';
import { makeHinome, expressions } from '../models/hinome.js';
import { quiet } from '../core/view.js';
import { tr } from '../core/i18n.js';

export function mountDango(box){
  const view=box.querySelector('.dango-view');
  const menu=box.querySelector('.dango-faces');
  const toggle=box.querySelector('.dango-pig');
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const canvas=renderer.domElement;
  let pet=makeHinome();
  scene.add(pet.root);
  let pig=false, yaw=-.15, drag, jump=-1000, expression='normal';
  camera.position.set(0,1.05,5);
  camera.lookAt(0,.63,0);
  function resize(){
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h)return;
    const scale=Math.max(pig?1.15:.95,1.05*h/w);
    camera.left=-scale*w/h;camera.right=-camera.left;
    camera.top=scale;camera.bottom=-scale;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(w,h,false);
  }
  function showPig(on){
    pig=on;
    pet.showPig(on);
    pet.root.position.y=on?-.19:0;
    toggle.textContent=on?tr('隐藏小猪','子ブタを隠す','Hide pig'):tr('显示小猪','子ブタをのせる','Show pig');
    toggle.setAttribute('aria-pressed',on);
    resize();
  }
  const labels=[tr('日常','いつも','Normal'),tr('开心','にっこり','Happy'),
    tr('眨眼','ウインク','Wink'),tr('星星眼','キラキラ','Starry'),
    tr('气鼓鼓','ぷんぷん','Pout'),tr('犯困','うとうと','Sleepy')];
  expressions.forEach((name,i)=>{
    const b=document.createElement('button');
    b.textContent=labels[i];
    b.setAttribute('aria-pressed',name===expression);
    b.onclick=()=>{
      expression=name;
      for(const item of menu.children)item.setAttribute('aria-pressed',item===b);
    };
    menu.append(b);
  });
  toggle.onclick=()=>showPig(!pig);
  const styles=box.querySelector('.dango-styles');
  const variants=[
    ['first',tr('初代','初代','First')],
    ['second',tr('二代','二代目','Second')],
    ['camellia',tr('山茶花','椿','Camellia')]
  ];
  for(const [style,label] of variants){
    const button=document.createElement('button');
    button.textContent=label;
    button.setAttribute('aria-pressed',style==='camellia');
    button.onclick=()=>{
      if(button.getAttribute('aria-pressed')==='true')return;
      pet.dispose();
      pet=makeHinome({style});
      scene.add(pet.root);
      showPig(pig);
      for(const item of styles.children)item.setAttribute('aria-pressed',item===button);
    };
    styles.append(button);
  }
  styles.hidden=false;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw};
  };
  canvas.onpointermove=e=>{
    if(drag&&e.isPrimary)yaw=drag.yaw+(e.clientX-drag.x)*.012;
  };
  canvas.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)jump=performance.now();
    drag=null;
  };
  canvas.onpointercancel=()=>drag=null;
  canvas.ondblclick=()=>{yaw=0;};
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',tr('左右键旋转，空格弹跳，回车回正','左右キーで回転、スペースでジャンプ、Enterで正面','Arrow keys to rotate, Space to jump, Enter to reset'));
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft')yaw-=.22;
    else if(e.key==='ArrowRight')yaw+=.22;
    else if(e.key===' ')jump=performance.now();
    else if(e.key==='Enter')yaw=0;
    else return;
    e.preventDefault();
  };
  view.replaceChildren(canvas);
  menu.hidden=toggle.hidden=false;
  box.querySelector('p').textContent=tr('拖动旋转　·　轻点弹跳　·　双击回正','ドラッグで回転　·　タップでジャンプ　·　ダブルタップで正面','Drag to rotate · Tap to jump · Double-tap to reset');
  showPig(false);
  const observer=new ResizeObserver(resize);
  observer.observe(view);
  renderer.setAnimationLoop(ms=>{
    const u=T.MathUtils.clamp((ms-jump)/750,0,1);
    pet.pose({expression,time:ms/1000,motion:quiet?0:1,stride:u*2,speed:Math.min(pig?.57:.85,u*21,(1-u)*21)});
    pet.root.rotation.y=yaw;
    renderer.render(scene,camera);
  });
  return ()=>{
    observer.disconnect();
    renderer.setAnimationLoop(null);
    pet.dispose();
    renderer.dispose();
  };
}
