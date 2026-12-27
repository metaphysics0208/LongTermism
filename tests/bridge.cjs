
// Test the client side of the Android bridge against a memory-only fake.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const base=process.env.ASSETS||path.resolve(__dirname,'../app/src/main/assets');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
   const p=await browser.newPage({viewport:{width:365,height:710},isMobile:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e));
   await p.route('https://appassets.androidplatform.net/**',r=>r.fulfill({path:path.join(base,new URL(r.request().url()).pathname.replace(/^\/(thumb|photo)\/.+$/, '/objects/1f319.webp'))}));
   await p.addInitScript(()=>{
     window.calls={file:'',reminders:[],sync:false,asked:false};
     window.WuJi={
       motion(on){calls.motion=on},ready(){calls.ready=!!document.querySelector('.nav')&&window.firstFrameReady},
       topInset(){return 25},bottomInset(){return 16},closeAlbum(){},
       album(){setTimeout(()=>window.albumResponse('done',Array.from({length:50},(_,i)=>['1-'+i,'相机']),false),0)},
       colors(dark,home){calls.color=[dark,home]},reminders(list){calls.reminders=JSON.parse(list)},
       secure(){return false},locked(){return true},security(key,on){calls[key]=on},
       startFile(name,mime){calls.file='';calls.name=name;calls.mime=mime},
       chunk(data){calls.file+=data},finishFile(sync){calls.sync=sync},
       pickSync(){window.syncReady()},readChunk(){const data=calls.read;calls.read='';return data},
       share(text){calls.share=text},notifyPermission(){calls.asked=true}
     };
   });
   await p.goto('https://appassets.androidplatform.net/index.html');
   await p.waitForSelector('.nav');
   const click=async(key,arg)=>{await p.locator('[data-act="'+key+'"]'+(arg!==undefined?'[data-arg="'+arg+'"]':'')).first().click()};
   assert.deepEqual(await p.evaluate(()=>[calls.ready,calls.motion]),[true,true]);
   await click('tab','settings');await click('appearance');
   await p.locator('[data-pref=motion]').uncheck();
   await p.waitForFunction(()=>calls.motion===false);
   await p.reload();await p.waitForSelector('.nav');
   assert.deepEqual(await p.evaluate(()=>[calls.ready,calls.motion]),[true,false]);
   await click('add');await p.fill('[data-field="name"]','充电器');await p.fill('[data-field="price"]','19.90');
   await p.locator('[data-field="expires"]').evaluate(el=>{el.value='2037-04-18';el.dispatchEvent(new Event('change',{bubbles:true}))});await p.check('[data-field="remind"]');
   await click('save');await p.waitForSelector('.tile');
   const reminders=await p.evaluate(()=>calls.reminders);
   assert.equal(reminders.length,1);assert.equal(reminders[0].date,'2037-04-18');assert.equal(reminders[0].before,1);
   assert.ok(await p.evaluate(()=>calls.asked));
   await click('tab','settings');await click('setting','backup');await click('export','json');
   const file=await p.evaluate(()=>JSON.parse(calls.file));
   assert.equal(file.items[0].name,'充电器');
   const other=JSON.parse(JSON.stringify(file));
   other.items[0].name='充电器 2';other.items[0].updated+=1000;
   await p.evaluate(text=>calls.read=text,JSON.stringify(other));
   await click('setting','sync');await click('sync');await click('confirm');await p.waitForSelector('.tile');
   assert.equal(await p.locator('.tile .name').innerText(),'充电器 2');
   assert.ok(await p.evaluate(()=>calls.sync));
   await click('item');await click('shareItem');await click('back');
   assert.match(await p.evaluate(()=>calls.share),/19\.90/);
   await click('tab','settings');await click('setting','security');await p.click('[data-security="secure"]');
   assert.ok(await p.evaluate(()=>calls.secure));
   assert.ok(await p.evaluate(()=>androidBack()));assert.ok(!await p.evaluate(()=>androidBack()));
   await click('item');await click('retire');await click('save');await p.waitForSelector('.hero');
   assert.equal(await p.evaluate(()=>calls.reminders.length),0);
   await click('back');await click('tab','settings');await click('profile');await click('accountPhoto');
   const checkGrid=async(sel,columns)=>{
     const box=await p.locator(sel).first().boundingBox(),next=await p.locator(sel).nth(columns).boundingBox();
     assert.ok(box.width>45&&Math.abs(box.width-box.height)<1&&next.y>=box.y+box.height-1,JSON.stringify({box,next}));
   };
   await checkGrid('.iconlist button',5);
   await click('gallery');await p.waitForSelector('#images button');await checkGrid('#images button',3);
   await click('openPhoto','1-0');await p.waitForSelector('#crop canvas.circle');await click('cropOK');await click('iconOK');
   await p.waitForFunction(()=>prefs().avatar.startsWith('data:image/'));
   await click('back');await click('add');await p.click('[data-calendar=date]');
   await p.evaluate(()=>[2024,2,29].forEach((n,i)=>document.querySelectorAll('.wheel')[i].querySelector('[data-num="'+n+'"]').click()));
   await click('dateOK');assert.equal(await p.evaluate(()=>draft.date),'2024-02-29');
   console.log('Icon grid, gallery, avatar crop and leap day passed');
   assert.equal(errors.length,0);
   console.log('Reminder, backup, sync, privacy, sharing and back-button client contracts passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

