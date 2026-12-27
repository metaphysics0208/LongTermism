'use strict';
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.ASSETS||path.resolve(__dirname,'../app/src/main/assets');
const shots=path.resolve(process.env.SHOTS||'build/shots');
const M=require(path.join(base,'model.js'));
const supply=(id,name,price,start,units,extra={})=>({id,name,price,start,units,mode:'spread',end:'',updated:1,icon:'other',log:{},...extra});
const rows=process.env.SUPPLIES?M.checkBackup(JSON.parse(fs.readFileSync(process.env.SUPPLIES))).supplies:[
  supply('fixture-1-1','鱼油 300粒',13987,'2026-12-12',300),
  supply('fixture-1-2','洗衣液',3390,'2026-11-21',36,{elapsed:true})
];
const seed=process.env.ITEMS?M.checkBackup(JSON.parse(fs.readFileSync(process.env.ITEMS))):M.empty();
seed.supplies=rows;
seed.prefs.avatar='3d:1f319';
seed.prefs.language='简体中文';
const fish=rows.find(r=>r.name.startsWith('鱼油')),det=rows.find(r=>r.elapsed);
const future=Date.parse('2026-12-26T14:00:00Z');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 let assets=process.env.OLD_ASSETS||base;
 const p=await browser.newPage({viewport:{width:393,height:852},locale:'zh-CN',isMobile:true,hasTouch:true,timezoneId:'Asia/Shanghai'});
 p.setDefaultTimeout(6000);
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.clock.setFixedTime(new Date(future));
 await p.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin==='https://appassets.androidplatform.net'?route.fulfill({path:path.join(assets,url.pathname)}):route.abort();
 });
 const sel=(key,arg)=>p.locator('[data-act="'+key+'"]'+(arg===undefined?'':'[data-arg="'+arg+'"]')).first();
 const click=(key,arg)=>sel(key,arg).click();
 const shot=async key=>{await p.waitForTimeout(280);await p.screenshot({path:path.join(shots,key+'.png')})};
 const load=async()=>{await p.reload();await p.waitForSelector('.nav')};
 const read=id=>p.evaluate(id=>supplyById(id),id);
 const dots=async n=>assert.equal(await p.locator('.newsDot').count(),n);
 const changeDay=async(day,accept=true,byLabel=false)=>{
   if(byLabel)await p.locator('.startRow .row').click({position:{x:25,y:22}});
   else await p.locator('[data-calendar="sp-start"]').click();
   const col=p.locator('.wheel').nth(2);
   if(!accept)await shot('wheel');
   await col.locator('[data-num="'+day+'"]').click();
   await click(accept?'dateOK':'dateClose');
 };
 try{
   await p.goto('https://appassets.androidplatform.net/index.html');
   await p.waitForSelector('.nav');
   await p.evaluate(async data=>{await commit(data);localStorage.setItem('longtermism.release.read','1.3.0')},seed);
   assets=base;
   await load();
   assert.equal(await p.title(),'LongTermism');
   const installed=await p.evaluate(()=>releases[0].version);
   const manifest=fs.readFileSync(path.resolve(__dirname,'../app/src/main/AndroidManifest.xml'),'utf8');
   assert.ok(manifest.includes('android:versionName="'+installed+'"'));
   assert.ok(fs.readFileSync(path.resolve(__dirname,'../app/build.gradle'),'utf8').includes("versionName '"+installed+"'"));
   await dots(1);
   assert.deepEqual(await p.evaluate(()=>db.items),seed.items);
   assert.deepEqual(await p.evaluate(()=>db.supplies),rows);
   assert.equal(await p.locator('.avatar img').getAttribute('src'),'longtermism.svg');
   await p.waitForFunction(()=>document.querySelector('.avatar img').naturalWidth>0);
   await click('profile');await p.waitForSelector('.accountHead img[src$="1f319.webp"]');await click('back');
   await click('tab','settings');await dots(2);await shot('settings');
   await click('showUpdates');await p.waitForSelector('.releaseFeed');await shot('updates');
   assert.ok(await p.locator('.releaseFeed time').count()>=3);
   await click('back');await dots(0);await load();await dots(0);
   await click('supplies');await click('sEdit',fish.id);
   assert.equal(await p.locator('#sp-start').inputValue(),fish.start);
   await shot('edit');
   await changeDay(11,false,true);
   assert.equal(await p.locator('#sp-start').inputValue(),fish.start);
   await changeDay(13);
   assert.equal(await p.locator('#sp-start').inputValue(),'2026-12-13');
   await click('dismiss');
   assert.deepEqual(await read(fish.id),fish);
   await click('sEdit',fish.id);await changeDay(13,true,true);
   assert.match(await p.locator('.splitPeriod').innerText(),/2027-10-08/);
   await click('sSave');await p.locator('.sEditor').waitFor({state:'hidden'});
   await load();await click('supplies');await click('sEdit',fish.id);
   assert.equal(await p.locator('#sp-start').inputValue(),'2026-12-13');
   const result=await read(fish.id);
   assert.deepEqual({...result,updated:fish.updated},{...fish,start:'2026-12-13'});
   assert.equal(M.supplies.cents(result,'2026-12-12'),0);
   assert.equal(Array.from({length:300},(_,i)=>M.supplies.cents(result,M.shift(result.start,i))).reduce((a,b)=>a+b,0),13987);
   await click('dismiss');await click('sEdit',det.id);
   await changeDay(22);
   assert.match(await p.locator('#sEstimate').innerText(),/35 天/);
   assert.match(await p.locator('#sEstimate').innerText(),/0\.97/);
   await click('sSave');await p.locator('.sEditor').waitFor({state:'hidden'});
   assert.equal((await read(det.id)).units,35);
   const saved=M.checkBackup(await p.evaluate(()=>JSON.parse(backupJSON())));
   assert.equal(saved.supplies.length,rows.length);assert.deepEqual(saved.items,seed.items);
   assert.equal(saved.prefs.avatar,seed.prefs.avatar);
   const meter=supply('fixture-3-1','按次记录',1500,'2026-12-12',15,{mode:'meter',log:{'2026-12-14':3}});
   await p.evaluate(async r=>{await commit({...db,supplies:[r]});render()},meter);
   await click('sEdit',meter.id);
   assert.equal(await p.locator('#sp-start').getAttribute('max'),'2026-12-14');
   await changeDay(13);await click('sSave');await p.locator('.sEditor').waitFor({state:'hidden'});
   assert.deepEqual((await read(meter.id)).log,meter.log);
   for(const lang of ['繁體中文','English','日本語','한국어']){
     await p.evaluate(async l=>{await pref('language',l);tab('settings')},lang);
     await click('showUpdates');
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
     if(lang!=='繁體中文')assert.doesNotMatch(await p.locator('.releaseFeed').innerText(),/更新通知|开始日期|新名字|消耗品可以/);
   }
   assert.deepEqual(errors,[]);
   console.log('Passed: upgrade, '+seed.items.length+' assets, '+rows.length+' expenses, profile, news badge and history, five locales, full-row date picker, cancel, save, reload, exact 300-day cost, elapsed and usage logs.');
 }catch(e){await shot('error');throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
