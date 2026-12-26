// 只读导出 X 个人页中作者本人的动态，默认保存在 .data/x/<用户名>.json。
// npm install --prefix .data/x-tools --ignore-scripts playwright-core
// node tools/exporters/export_x.mjs --browser  在独立 Chrome 窗口登录，关闭窗口后再抓取
// node tools/exporters/export_x.mjs --login  可选，使用本地 Cookie 文件模式
// node tools/exporters/export_x.mjs --user hinomedayo --limit 30
// node tools/exporters/export_x.mjs --url https://x.com/用户名/status/数字ID
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';

const root = new URL('../../.data/', import.meta.url);
const local = name => fileURLToPath(new URL(name, root));
const cookiePath = local('x-cookie.txt');
const read = path => fs.existsSync(path) ? fs.readFileSync(path,'utf8').replace(/^\uFEFF/,'') : '';
function save(path, text) {
  const tmp = path + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, text, {flag:'wx', mode:0o600});
  fs.renameSync(tmp, path);
}

export function extract(posts) {
  return posts.flatMap(post => {
    const anchor = [...post.querySelectorAll('a[href*="/status/"]')].find(a=>/^\/\w+\/status\/\d+$/.test(a.pathname));
    if (!anchor) return [];
    const [,author,,id] = anchor.pathname.split('/');
    const timestamp = anchor.querySelector('time')?.dateTime;
    const body = post.querySelector('[data-testid="tweetText"]') || post.querySelector('[lang]');
    const text = body?.innerText || '';
    const media = [...post.querySelectorAll('img[src*="pbs.twimg.com/media/"]')].map(img=>img.src);
    return [{id, author, url:'https://x.com/'+author+'/status/'+id,
      published_at:timestamp || new Date(Number(BigInt(id)>>22n)+1288834974657).toISOString(),
      time_source:timestamp?'time':'snowflake', text, media,
      truncated:!!post.querySelector('[data-testid="tweet-text-show-more-link"]') ||
        /Show more|显示更多|さらに表示/.test(post.innerText)}];
  });
}

async function main() {
  const {values:args} = parseArgs({options:{
    user:{type:'string'}, url:{type:'string'}, limit:{type:'string',default:'30'},
    browser:{type:'boolean'}, login:{type:'boolean'}, show:{type:'boolean'}, headless:{type:'boolean'}, help:{type:'boolean'}
  }});
  if (args.help) return console.log(read(fileURLToPath(import.meta.url)).split('import fs')[0]);
  const link = args.url?.match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w+)\/status\/(\d+)(?:[?#].*)?$/i);
  if (args.url && !link) throw Error('请提供 X 动态的完整链接。');
  const user = (link?.[1] || args.user || read(local('x-user.txt')).trim() || 'hinomedayo').replace(/^@/,'').toLowerCase();
  const limit = Number(args.limit);
  if (!/^[a-z0-9_]{1,15}$/.test(user) || !Number.isInteger(limit) || limit < 1 || limit > 500)
    throw Error('请检查用户名和数量（1–500）。');
  const {chromium} = createRequire(local('x-tools/package.json'))('playwright-core');
  fs.mkdirSync(local('x'), {recursive:true});
  const profile = local('x-chrome');
  if (args.browser) {
    const chrome = [process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA]
      .filter(Boolean).map(dir=>path.join(dir,'Google/Chrome/Application/chrome.exe')).find(file=>fs.existsSync(file));
    if (!chrome) throw Error('未找到本地 Chrome。');
    fs.mkdirSync(profile,{recursive:true});
    const child = spawn(chrome,['--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
      '--new-window','https://x.com/i/flow/login'],{detached:true,stdio:'ignore'});
    child.unref();
    return console.log('请在独立 Chrome 窗口登录 X，进入主页后关闭这个独立窗口。登录状态保存在 .data/x-chrome/。');
  }
  // 手动保存的 X Cookie 优先，支持请求头和开发者工具复制的表格。
  const raw = args.login ? '' : read(cookiePath).trim().replace(/^cookie:\s*/i,'');
  const fields = new Map();
  for (const [,name,value] of raw.matchAll(/(?:^|[;\n])\s*(auth_token|ct0)(?:=|\t)([^;\s]+)/g)) {
    fields.set(name,value);
  }
  if (raw && !fields.has('auth_token')) throw Error('x-cookie.txt 中未找到 auth_token，请检查格式。');
  const cookies = Array.from(fields, ([name,value])=>({
    name,value,domain:'.x.com',path:'/',secure:true,httpOnly:name==='auth_token'
  }));
  const useProfile = !args.login && !cookies.length && fs.existsSync(local('x-chrome/Default'));
  const options = {channel:'chrome', headless:!!args.headless && !args.login && !args.show};
  const browser = useProfile ? null : await chromium.launch(options);
  let ctx;
  try {
    ctx = useProfile ? await chromium.launchPersistentContext(profile,options) : await browser.newContext();
    const page = ctx.pages()[0] || await ctx.newPage();
    if (args.login) {
      await page.goto('https://x.com/i/flow/login',{waitUntil:'domcontentloaded'});
      const rl = createInterface({input:process.stdin,output:process.stdout});
      try { await rl.question('请在新窗口登录 X，确认已进入主页后按回车保存本次登录。'); }
      finally { rl.close(); }
      const cookies = (await ctx.cookies('https://x.com')).filter(c=>['auth_token','ct0'].includes(c.name));
      if (!cookies.some(c=>c.name==='auth_token')) throw Error('未检测到登录成功，原文件未改动。');
      save(cookiePath, cookies.map(c=>c.name+'='+c.value).join('; ')+'\n');
      return console.log('已保存至 .data/x-cookie.txt，请保护此文件。');
    }
    if (cookies.length) await ctx.addCookies(cookies).catch(()=>{throw Error('无法加载本地 Cookie，请检查文件格式。');});
    const target = 'https://x.com/'+user+(link?'/status/'+link[2]:'');
    let status;
    const failures = new Map();
    page.on('response', res=>{
      if (res.status()>=400 && ['script','xhr','fetch'].includes(res.request().resourceType())) failures.set(res.status(),(failures.get(res.status())||0)+1);
    });
    page.on('response', r=>{
      if (r.request().isNavigationRequest() && r.frame()===page.mainFrame()) status=r.status();
    });
    try {
      await page.goto(target,{waitUntil:'domcontentloaded',timeout:45000});
    } catch (e) {
      if (status>=400) throw Error('X 页面返回 HTTP '+status+'，未改动历史文件。');
      throw e;
    }
    const articles = page.locator('main article').filter({has:page.locator('a[href*="/status/"]')});
    await articles.first().waitFor({timeout:25000}).catch(async ()=>{
      if (/login|account\/access/.test(new URL(page.url()).pathname)) throw Error('X 要求登录或验证账号。');
      const body=await page.locator('body').innerText({timeout:2000}).catch(()=>'');
      if (/doesn.t exist|账号不存在|アカウントは存在しません/i.test(body)) throw Error('X 提示账号不存在，请核对用户名。');
      if (args.show) console.log({http:status, failures:Object.fromEntries(failures), bodyLength:body.length,
        login:await page.locator('[data-testid="loginButton"]').count(), loggedIn:await page.locator('[data-testid="SideNav_AccountSwitcher_Button"]').count(),
        main:await page.locator('main').count(),articles:await page.locator('article').count(),
        profile:await page.locator('[data-testid="UserName"]').count(),
        challenge:await page.locator('iframe[src*="challenge"],iframe[src*="captcha"]').count()});
      if (/something went wrong|出错了|問題が発生/i.test(body)) throw Error('X 提示页面加载出错。');
      if (/verify you are human|確認してください|验证您是真人/i.test(body)) throw Error('X 要求人工验证。');
      throw Error('未找到动态，请检查页面是否正常加载。HTTP '+status);
    });
    const found = new Map();
    let idle = 0;
    for (let i=0; i<100 && idle<4; i++) {
      const before = found.size;
      for (const row of await articles.evaluateAll(extract)) {
        if (row.author.toLowerCase()!==user || (link && row.id!==link[2])) continue;
        found.set(row.id,row);
      }
      if (link || found.size>limit) break;
      idle = found.size===before ? idle+1 : 0;
      await page.mouse.wheel(0,1100);
      await page.waitForTimeout(1600);
    }
    if (found.size && ![...found.values()].some(r=>r.text||r.media.length)) throw Error('未解析到正文，未改动历史文件。');
    if (!found.size) throw Error('未找到目标作者的动态，未改动历史文件。');
    const file = local('x/'+user+'.json');
    const old = JSON.parse(read(file)||'[]');
    const merged = new Map(old.map(row=>[row.id,row]));
    const newest = (a,b)=>b.published_at.localeCompare(a.published_at);
    const rows = [...found.values()].sort(newest).slice(0,limit);
    for (const row of rows) {
      const prior = merged.get(row.id);
      if (prior && ((!prior.truncated && row.truncated) || (prior.text && !row.text))) continue;
      merged.set(row.id,{...row,fetched_at:new Date().toISOString()});
    }
    save(file,JSON.stringify([...merged.values()].sort(newest),null,2)+'\n');
    console.log('本次读取 '+rows.length+' 条，累计 '+merged.size+' 条。'+file);
    if (rows.some(r=>r.truncated)) console.warn('有折叠长文，引用前请用 --url 单独获取并核对。');
  } finally { if (browser) await browser.close(); else await ctx?.close(); }
}
if (process.argv[1]===fileURLToPath(import.meta.url)) main().catch(err=>{
  console.error(err.code==='MODULE_NOT_FOUND'?'请先安装 playwright-core，见脚本开头。':err.message.split('\n')[0]);
  process.exitCode=1;
});
