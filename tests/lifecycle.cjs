'use strict';
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.ASSETS||path.resolve(__dirname,'../app/src/main/assets');
const shots=path.resolve(process.env.SHOTS||'build/shots');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:394,height:814},locale:'zh-CN',isMobile:true,hasTouch:true});
 p.setDefaultTimeout(7500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='https://appassets.androidplatform.net'?r.fulfill({path:path.join(base,u.pathname)}):r.abort()});
 const tap=(k,v)=>p.locator('[data-act="'+k+'"]'+(v==null?'':'[data-arg="'+v+'"]')).first().tap();
 const shot=async n=>{await p.waitForTimeout(360);await p.screenshot({path:path.join(shots,n+'.png')})};
 try{
  await p.goto('https://appassets.androidplatform.net/index.html');await p.waitForSelector('.nav');
  await p.evaluate(async()=>{
   const n=Model.empty();n.cats.push('数码','生活','出行');n.tags.push('常用');
   n.items=[['无线耳机',899,369,'1f3a7'],['轻薄笔记本',6899,738,'1f4bb'],['随身相机',3299,417,'1f4f7'],['通勤背包',399,285,'1f392'],['慢跑鞋',569,180,'1f45f'],['阅读手记',49,156,'1f4d6']].map(([name,price,days,icon],i)=>({
     ...Model.create(),name,price,icon:'3d:'+icon,cat:n.cats[i<3?1:i===3?3:2],created:100-i,date:shift(today(),1-days),note:'私人备注',
     status:i===5?1:0,ended:i===5?today():''
   }));
   n.supplies=[{name:'午餐',id:'one-1-2',price:2000,icon:'food',start:today(),mode:'once',end:'',log:{},units:1,updated:1}];
   await commit(Model.checkBackup(n));
  });
  await p.reload();await p.waitForSelector('.tile');await shot('home');
  await tap('hide');await tap('item');await tap('shareItem');
  assert.doesNotMatch(await p.locator('textarea').inputValue(),/私人备注|899|¥/);
  await tap('dismiss');await tap('retire');
  await p.waitForSelector('[data-calendar=ended]');
  assert.ok(await p.locator('[data-calendar=ended]').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>40&&r.bottom<innerHeight}));
  await shot('retire');
  await tap('save');await p.waitForFunction(()=>db.items[0].status===1&&!busy);
  await tap('resume');await tap('confirm');
  await p.waitForFunction(()=>db.items[0].status===0&&!busy);
  await tap('sell');
  await p.waitForSelector('[data-calendar=ended]');
  assert.ok(await p.locator('[data-field=sale]').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>40&&r.bottom<innerHeight}));
  await tap('back');await tap('confirm');
  await tap('back');await tap('hide');
  await tap('batch');await tap('selectAll');await tap('batchTag');await tap('choose',1);
  await p.waitForFunction(()=>db.items.every(a=>a.tags.includes('常用')));
  await tap('batch');await tap('selectAll');await tap('batchMore');await tap('choose',5);
  await p.waitForFunction(()=>db.items.every(a=>a.excludeDaily));
  assert.equal(await p.evaluate(()=>Model.summary(db.items).daily),0);
  await tap('item');await tap('duplicate');await tap('save');
  await p.waitForFunction(()=>db.items.length===7);
  assert.equal(await p.evaluate(()=>Model.checkBackup(JSON.parse(backupJSON())).items.length),7);
  await tap('batch');await tap('selectAll');await tap('deleteSelected');await tap('dismiss');
  assert.equal(await p.evaluate(()=>db.items.length),7);
  await tap('deleteSelected');await tap('confirm');await p.waitForFunction(()=>db.items.length===0);
  await p.reload();await p.waitForSelector('.nav');
  assert.deepEqual(await p.evaluate(()=>[db.items.length,db.supplies.length]),[0,1]);
  assert.deepEqual(errors,[]);
  console.log('Hidden price share, retire, resume, batch tags, cost exclusion, duplicate, cancel, delete and reload passed.');
 }catch(e){await shot('error');throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
