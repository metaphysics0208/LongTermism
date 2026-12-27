'use strict';
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.ASSETS||path.resolve(__dirname,'../app/src/main/assets');
const shots=path.resolve(process.env.SHOTS||'build/shots');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:360,height:780},locale:'zh-CN',isMobile:true,hasTouch:true});
 const errors=[];
 p.setDefaultTimeout(3500);
 p.on('pageerror',err=>errors.push(err.message));
 await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='https://appassets.androidplatform.net'?r.fulfill({path:path.join(base,u.pathname)}):r.abort()});
 const control=(k,v)=>p.locator('[data-act="'+k+'"]'+(v==null?'':'[data-arg="'+v+'"]')).first();
 const tap=(k,v)=>control(k,v).tap();
 const shot=async n=>{await p.waitForTimeout(240);await p.screenshot({path:path.join(shots,n+'.png')})};
 try{
 await p.goto('https://appassets.androidplatform.net/index.html');
 await p.waitForSelector('.nav');
 await p.evaluate(async()=>{
  const n=Model.empty();
  n.cats.push('居家');n.prefs.sort='价格 ↑';n.prefs.motion=false;
  n.items=['价格','办公设备','第三件','很长的心愿名称'.repeat(9)].map((name,i)=>({...Model.create(),name,
    price:[900,5,8,6656599898][i],created:100+i,cat:i===0?'未分类':'居家',date:shift(today(),-i),kind:i===3?'心愿':'资产'}));
  n.supplies=[{id:'qa-1-2',mode:'spread',price:13987,units:300,icon:'other',updated:1,name:'鱼油 300粒 · 每天1粒 · 12/10 下单',start:today(),end:'',log:{}}];
  await commit(n);tab('home');
 });
 const names=()=>p.locator('.tile .name').allInnerTexts();
 const initial=await names();
 assert.deepEqual(initial,['办公设备','第三件','价格']);
 await tap('sort');
 const checked=await p.locator('[data-act=orderBy] .on').evaluate(x=>x.parentNode.dataset.arg);
 await tap('orderBy',0);await tap('saveSort');await tap('moveDown',0);await tap('dismiss');
 const after=await names();
 console.log('Legacy order',checked,'before',initial,'after cancel',after);
 await tap('tab','report');
 for(const figure of await p.locator('.plot').all()){
   const matches=await figure.evaluate(el=>{
     const box=el.querySelector('svg').getBoundingClientRect(),labels=JSON.parse(el.dataset.labels);
     return labels.every((label,i)=>{
       const fraction=el.dataset.bars==='1'?(i+.5)/labels.length:i/(labels.length-1);
       inspectPoint({target:el,type:'pointerdown',clientX:box.left+(1+274*fraction)*box.width/320});
       return el.querySelector('output').textContent===label;
     });
   });
   assert.ok(matches);
 }
 await tap('insights','on');
 assert.equal(await control('insightCat').getAttribute('data-arg'),'未分类');
 await tap('groupMode','数量');
 assert.equal(await control('insightCat').getAttribute('data-arg'),'居家');
 await tap('insightCat','居家');
 assert.equal(await p.locator('.sheet .line-item').count(),2);
 await tap('dismiss');
 for(const [width,height,language] of [[320,620,'English'],[360,760,'日本語'],[412,860,'한국어'],[375,812,'繁體中文'],[760,360,'简体中文']]){
  await p.setViewportSize({width,height});
  await p.evaluate(async l=>{await pref('language',l);tab('home')},language);
  for(const page of ['home','wish','settings','report','insights','supplies','expense']){
   await p.evaluate(page=>{
    if(page==='insights'){insights=true;render()}else if(page==='supplies'){tab('home');controls.supplies()}
    else if(page==='expense')controls.sEdit('qa-1-2');
    else {insights=false;tab(page)}
   },page);
   const overflow=await p.evaluate(()=>[...document.querySelectorAll('.card,.sheet,.row,.nav,.wish,.sMain,.tile,.sAmount,.pair,.header,.finding,.seg,.rankRow,.sTypes,.dock,body')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth-el.clientWidth,el.innerText.slice(0,25)]));
   assert.deepEqual(overflow.filter(([name,size])=>!name.startsWith('header')||size>6),[]);
   if(page==='expense'){
     assert.ok(await p.locator('#sp-name').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
     if(width===760){
       await p.locator('.startRow .row').tap();await p.waitForSelector('#dates');
       await shot('landscape');await tap('dateClose');
     }
   }
   if(width===320||page==='expense')await shot(page+width);
   if(page==='expense')await tap('dismiss');
  }
 }
 assert.deepEqual(errors,[]);
 assert.equal(checked,'6');assert.deepEqual(after,initial);
 await p.setViewportSize({width:360,height:720});
 await p.evaluate(()=>tab('home'));
 await tap('sort');await tap('orderBy',0);await tap('saveSort');await tap('moveDown',0);await tap('storeRanks');
 await p.waitForFunction(()=>!busy&&prefs().order?.[0]===0);
 await p.reload();await p.waitForSelector('.tile');
 assert.deepEqual(await names(),['第三件','办公设备','价格']);
 await tap('item');await tap('edit');
 await p.locator('[data-calendar=date]').locator('xpath=ancestor::div[contains(@class,"row")]').first().tap({position:{x:15,y:16}});
 await p.waitForSelector('#dates');await tap('dateClose');
 console.log('Interaction checks passed');
 }catch(e){await shot('error');throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
