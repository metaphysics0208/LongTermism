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
 await shot('empty');await click('add');await page.click('[data-calendar=date]');await shot('dates');await click('dateOK');await click('icon');await shot('icons');await click('dismiss');await click('back');
 await click('add');await fill('name','相机');await fill('price','999.50');await click('save');
 assert.equal(await page.locator('.tile .name').innerText(),'相机');
 await page.reload();await page.waitForSelector('.tile');
 await click('item');await click('use');
 await click('sell');await fill('sale','460');await click('save');
 assert.match(await page.locator('#app').innerText(),/539.50/);
 await click('back');await click('tab','wish');await click('add');
 await fill('name','笔记本电脑');await fill('price','5000');await click('save');
 await click('item');await click('fulfill');await click('save');
 assert.equal(await page.locator('.tile').count(),2);
 await page.evaluate(async()=>{
   const n=Model.empty();n.cats.push('服饰','数码','家居');n.tags.push('学校','办公');
   const rows=[['校裤',100,1828],['学校工作裤',100,1980,1],['匠之技钛合金掏耳勺',44.7,2],['华为FreeBuds 4i',277,1470],['咖啡机',589,390],['运动手表',1199,120],['双肩背包',300,460],['阅读灯',70,365],['笔记本电脑',7899,1307],['相机',3100,1289],['游戏手柄',215,80,1],['手机支架',38,900],['书架',199,100],['音箱',199,640],['键盘',315,890],['衣架',22,4],['水杯',89,360],['充电线',39,101],['电脑',5000,1]];
   n.items=rows.map(([name,price,days,s],i)=>{
     const end=shift(today(),s?-31:0);
     return {...Model.create(),created:Date.now()-i*100,updated:Date.now(),name,price,kind:name==='电脑'?'心愿':'资产',status:s||0,ended:s?end:'',date:shift(end,1-days),cat:i<2?'服饰':i%3===0?'数码':i%3===1?'家居':'未分类',goal:i===3?'按价格':'不设定',target:i===3?'0.1':'',icon:['3d:1f456','3d:1f456','','3d:1f3a7','☕','⌚','🎒','💡','💻','📷','🎮','📱','📚','🎵','⌨️'][i]||''};
   });
   await commit(n);document.querySelector('#toast').className='';tab('home');
 });
 await shot('home');await click('toggleLayout');await page.waitForSelector('.grid:not(.listgrid)');await shot('grid');await click('toggleLayout');await page.waitForSelector('.listgrid');await click('item');await shot('detail');await click('edit');await shot('edit',true);await click('back');await click('back');
 for(const key of ['wish','report','settings']){
   await click('tab',key);await shot(key);if(key==='report'){
      await page.locator('.plot').first().click();
      await page.waitForSelector('.plot output:visible');
      await click('countMode','数量');
      await click('range','自定义');
      await page.evaluate(()=>document.querySelector('#rangeFrom').value=document.querySelector('#rangeTo').value);
      await click('setRange');
      assert.equal(await page.locator('svg.chart [d*="NaN"]').count(),0);
      await click('range','全部');await click('insights','on');await shot('insights')
   }
 }
 await click('tab','home');
 await page.evaluate(()=>scrollTo(0,395));await click('tab','settings');await click('tab','home');assert.ok(Math.abs(await page.evaluate(()=>scrollY)-395)<3);
 await click('tab','home');await page.waitForFunction(()=>scrollY===0);
 await page.setViewportSize({width:340,height:720});await shot('narrow');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),340);

 console.log('Checking activity, tags, filters and preferences');
 await page.setViewportSize({width:394,height:814});
 await click('search');await page.fill('#query','校裤');assert.equal(await page.locator('#results .wish').count(),1);await click('back');
 await click('filter');await page.fill('#f-min','5000');await click('applyFilter');assert.equal(await page.locator('.tile').count(),1);
 await click('filter');await page.click('#overlay [data-act=resetFilter]');
 await click('batch');await page.locator('.itemBody').first().click();await click('batchCat');await click('choose',2);
 await click('category','数码');assert.ok((await page.locator('.grid').innerText()).includes('校裤'));await click('category','全部');
 await click('add');await click('icon');await click('setIcon','3d:1f4f7');await click('iconOK');await fill('name','随身相机');await fill('price','650');
 await click('pickCat');await click('newOption','cats');await page.fill('#answer','旅行');await click('answer');
 await click('pickTag');await click('newOption','tags');await page.fill('#answer','常用');await click('answer');await click('dismiss');
 await fill('date','2024-12-25');await page.waitForTimeout(100);await fill('date',await page.evaluate(()=>today()));await click('mode','按次');await click('record','uses');await page.fill('#r-num','2');await click('saveRecord');
 await click('goal','按价格');await fill('target','25');
 await click('record','income');await page.fill('#r-num','15');await click('saveRecord');
 await click('record','extras');await page.fill('#r-num','5');await click('saveRecord');
 await fill('expires','2037-07-16');await page.locator('[data-field="remind"]').check();
 await click('save');await page.waitForSelector('.grid');
 assert.equal(await page.locator('.tile .cost').first().innerText(),'¥320.00/次');
 assert.equal(await page.evaluate(()=>Model.checkBackup(db).items[0].tags[0]),'常用');
 await page.waitForSelector('#toast.show',{state:'hidden'});await page.waitForTimeout(320);await shot('quick');await click('quickUse');assert.equal(await page.evaluate(()=>cost(db.items[0]).count),3);await click('undoUse');assert.equal(await page.evaluate(()=>cost(db.items[0]).count),2);
 await click('item');await click('edit');await click('mode','自定义');await fill('span','2');await click('unit','周');await click('save');
 assert.match(await page.locator('.hero').innerText(),/8960.00/);
 await click('back');await click('tab','settings');await click('theme','深色');await click('setting','view');await click('layout','列表');await click('dismiss');
 await click('tab','home');await shot('dark');await click('tab','settings');await click('theme','浅色');
 await click('setting','backup');const saved=page.waitForEvent('download');await click('export','json');const p=await (await saved).path();assert.ok(JSON.parse(fs.readFileSync(p)).items.length===20);
 await click('tab','home');await click('item');await click('delete');await click('confirm');
 await click('tab','settings');await click('setting','backup');await click('import','restore');await page.setInputFiles('#import',p);await click('confirm');
 assert.equal(await page.evaluate(()=>db.items.length),20);
 console.log('Checking offline image segmentation');
 for(const lang of ['English','한국어','日本語','繁體中文','简体中文']){
 await page.evaluate(l=>pref('language',l),lang);if(lang==='English')await shot('english');
 }
 await click('add');await click('icon');await page.setInputFiles('#gallery',path.join(base,'box.svg'));
 await click('cropOK');await click('cutout');await page.waitForSelector('[data-act="confirm"]',{timeout:50000});
 await shot('cutout');await click('confirm');await click('iconOK');assert.ok(await page.evaluate(()=>draft.icon.startsWith('data:image/')));
 console.log('Offline segmentation passed');

 assert.equal(errors.length,0);
 console.log('Core UI flows passed');
 }catch(e){await shot('failure');console.error(e);process.exitCode=1}finally{await browser.close()}
})();
