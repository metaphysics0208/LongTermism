const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.ASSETS||path.join(__dirname,'../app/src/main/assets');
const shots=path.resolve(process.env.SHOTS||'build/shots');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:394,height:814},deviceScaleFactor:1,hasTouch:true,isMobile:true,locale:'zh-CN'});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e)});
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,350))});
 page.setDefaultTimeout(14000);
 await page.route('https://appassets.androidplatform.net/**',r=>r.fulfill({path:path.join(base,new URL(r.request().url()).pathname)}));
 const click=async(key,arg)=>{const sel='[data-act="'+key+'"]'+(arg===undefined?'':'[data-arg="'+arg+'"]'); await page.locator(sel).first().click();await page.waitForTimeout(60)};
 const fill=(key,value)=>page.locator('[data-field="'+key+'"]').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))},value);
 const shot=async(name,fullPage=false)=>{await page.waitForTimeout(200);await page.screenshot({path:path.join(shots,name+'.png'),fullPage})};
 try{
 await page.goto('https://appassets.androidplatform.net/index.html');

 await page.waitForSelector('.nav');
 await page.evaluate(async()=>{
   const n=Model.empty();delete n.supplies;
   n.prefs.avatar='3d:1f319';
   n.items.push({...Model.create('心愿'),name:'j',price:'6656599898',updated:Date.now()});
   n.items.push({...Model.create(),name:'相机',icon:'3d:1f4f7',price:'999',date:shift(today(),-70),mode:'按次',uses:[{count:2,date:today()}],updated:Date.now()});
   n.items.push({...Model.create(),name:'耳机',icon:'3d:1f3a7',date:shift(today(),-300),price:'387',updated:Date.now()});
   await commit(n);
 });
 await page.reload();await page.waitForSelector('.supplyShortcut');
 assert.equal(await page.locator('.mast img').count(),1);
 assert.equal(await page.locator('.avatar img').getAttribute('src'),'longtermism.svg');
 await click('profile');await page.waitForSelector('.accountHead img[src$="1f319.webp"]');await shot('mimi-profile');await click('back');
 await click('tab','wish');
 for(const width of [340,394,412]){
  await page.setViewportSize({width,height:814});
  assert.ok(await page.evaluate(()=>{
    const h=document.querySelector('.header').getBoundingClientRect(),r=document.querySelector('.wish.card').getBoundingClientRect();
    return h.width>innerWidth*.88&&r.width>=innerWidth-2&&document.documentElement.scrollWidth===innerWidth&&document.querySelector('.wishSum').innerText.includes('6656599898.00')&&[...document.querySelectorAll('.money')].every(e=>e.scrollWidth<=e.clientWidth+1);
  }));
  if(width===394)await shot('mimi-wish');
 }
 await page.setViewportSize({width:394,height:814});
 await click('tab','home');await click('supplies');
 const amount=async cents=>assert.equal(await page.evaluate(()=>Model.supplies.total(db.supplies,currentSupplyDate())),cents);
 const price=v=>page.fill('#sp-amount',v);
 await click('sAdd','food');await price('20');await click('sSave');await amount(2000);
 await click('sAdd','paper');await price('12');await page.fill('#sp-units','10');await shot('mimi-form');await click('sSave');await amount(2120);
 await click('sAdjust');await page.fill('#oneDay','0');await click('sApply');await amount(120);
 await click('sAdjust');await click('sDefault');await amount(2120);
 await click('sPrev');await amount(0);
 await click('sAdd','home');await price('7.5');await click('sSave');await amount(750);
 await click('sNext');await amount(2120);
 await click('sAdd','');await click('sType','meter');await page.fill('#sp-name','洗衣液');await price('30');await page.fill('#sp-units','60');await click('sSave');await amount(2170);
 await click('sPlus');await amount(2220);await click('sMinus');await amount(2170);
 await click('sPick');await click('dateOK');
 await page.evaluate(async()=>{
  const n=Model.clone(db);
  n.supplies.find(r=>r.mode==='daily').start=shift(today(),-6);
  n.supplies.find(r=>r.mode==='daily').log=Object.fromEntries([1900,2430,1120,2050,1580,1720].map((x,i)=>[shift(today(),i-6),x]));
  await commit(n);render(true);
  document.querySelector('#toast').className='';
 });
 await shot('mimi-supplies');
 await click('back');await shot('mimi-home');await page.reload();await page.waitForSelector('.nav');
 assert.equal(await page.evaluate(()=>Model.checkBackup(db).supplies.length),4);
 await click('hide');await click('supplies');assert.ok(!(await page.locator('#app').innerText()).includes('21.70'));
 await click('sEdit');await click('sDelete');await click('confirm');await amount(2120);
 await click('back');await click('hide');await click('supplies');
 await click('sPrev');await amount(2470);
 await click('sNext');await amount(2120);
 await click('sEdit');await click('sDelete');await click('confirm');await amount(2000);
 // New split from a past day, then settle it before today and resume.
 await click('sPrev');await click('sPrev');
 await click('sAdd','paper');await price('30');await click('sPeriod','按已用天数');
 assert.equal(await page.locator('#sp-units').count(),0);
 assert.match(await page.locator('#sEstimate').innerText(),/10\.00/);
 await click('sSave');await click('sNext');await click('sNext');
 const rid=await page.evaluate(()=>db.supplies.find(r=>r.elapsed).id);
 assert.equal(await page.evaluate(()=>JSON.parse(backupJSON()).supplies.find(r=>r.elapsed).units),3);
 await click('sPrev');await click('sEdit',rid);await click('sEndElapsed');
 const end=await page.evaluate(id=>supplyById(id),rid);
 assert.equal(end.units,2);assert.ok(!end.elapsed);
 await click('sNext');assert.equal(await page.locator('[data-act=sEdit][data-arg="'+rid+'"]').count(),0);
 await click('sPrev');await click('sEdit',rid);await click('sPeriod','按已用天数');await click('sSave');
 await click('sNext');assert.equal(await page.evaluate(id=>Model.supplies.cents(supplyById(id),today()),rid),1000);
 await click('sEdit',rid);await click('sDelete');await click('confirm');
 await page.evaluate(async()=>{await pref('language','English')});await shot('mimi-en');
 assert.equal(errors.length,0);
 console.log('Mimi upgrade, profile privacy, wish widths, four expense modes, price privacy, daily editing, history and deletion passed');

 }catch(e){await shot('mimi-failure');console.error(e);process.exitCode=1}finally{await browser.close()}
})();
