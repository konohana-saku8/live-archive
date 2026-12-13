const { spawn } = require('child_process');
const WebSocket = require('ws');
const http = require('http');
const CHROME='C://Program Files\\Google\\Chrome\\Application\\chrome.exe', PORT=9340, PROXY='http://127.0.0.1:14971';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function getJSON(p){return new Promise((res,rej)=>http.get({host:'127.0.0.1',port:PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej))}
(async()=>{
  const chrome=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox','--proxy-server='+PROXY,'--user-data-dir=C://Temp//fresh'+Date.now(),'--remote-debugging-port='+PORT,'about:blank'],{stdio:'ignore'});
  let pages=[];for(let i=0;i<40;i++){try{pages=await getJSON('/json');if(pages.length)break}catch(e){}await sleep(250)}
  const ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));
  let id=0;const pending={};const errs=[];let navCount=0;
  ws.on('message',raw=>{const m=JSON.parse(raw);if(m.id&&pending[m.id]){pending[m.id](m.result);delete pending[m.id];return}
    if(m.method==='Page.frameNavigated'&&m.params.frame.parentId===undefined)navCount++;
    if(m.method==='Runtime.exceptionThrown')errs.push('EXC: '+(m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description||m.params.exceptionDetails.text));
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errs.push('CONSOLE: '+m.params.args.map(a=>a.value||a.description||'').join(' '));
  });
  const send=(method,params={})=>new Promise(r=>{const i=++id;pending[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
  await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
  await send('Page.navigate',{url:'https://konohana-saku8.github.io/live-archive/'});
  await sleep(12000);
  const d=await send('Runtime.evaluate',{expression:'({len:document.getElementById("app")?document.getElementById("app").innerHTML.length:-1, txt:(document.getElementById("app")||document.body).innerText.slice(0,120), sw:navigator.serviceWorker.controller?navigator.serviceWorker.controller.scriptURL:"none", token:localStorage.getItem("la-sw-reset-v6")})',returnByValue:true});
  console.log('=== 新浏览器访问首页（12秒后）===');
  console.log('导航次数(可能含reload):',navCount);
  console.log('DOM:',JSON.stringify(d.result.value));
  console.log('=== 错误 ==='); errs.slice(0,10).forEach(e=>console.log(e)); if(!errs.length)console.log('(无)');
  ws.close();chrome.kill();process.exit(0);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
