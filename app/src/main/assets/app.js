
'use strict';
const {statuses,symbols,day,iso,today,shift,sum,total,clone,cost,summary}=Model;
const $=selector=>document.querySelector(selector);
const root=$('#app'),overlay=$('#overlay'),native=window.WuJi;
const colors=[];
let db=Model.empty(),storage,stack=[{page:'home',y:0}],draft,dialog=null,busy=false,toastTimer,openedDay=today(),temp=null;
let category='全部',statusFilter=-1,selected=null,search='',filter={},insights=false,range='全部',countMode=false,groupMode=false,goalDone=false;
const prefs=()=>db.prefs;
const current=()=>stack[stack.length-1];
const assets=()=>db.items.filter(a=>a.kind==='资产');
const wishes=()=>db.items.filter(a=>a.kind==='心愿');
const item=id=>db.items.find(a=>a.id===id);
const esc=v=>String(v==null?'':v).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
function svg(key,size=18,color='currentColor'){
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]||''}</svg>`;
}
const act=(key,arg='')=>`data-act="${key}" data-arg="${esc(arg)}"`;
const tool=(key,label,icon,arg='',size=19,cls='tool')=>`<button ${act(key,arg)} class="${cls}" aria-label="${esc(label)}">${svg(icon,size)}</button>`;
const btn=(key,txt,arg='',cls='soft',icon='')=>`<button ${act(key,arg)} class="${cls}">${icon?svg(icon,16):''}${esc(txt)}</button>`;
const arr=()=>`<span class="arr">${svg('ChevronRight',15)}</span>`;
function row(icon,title,content='',action='',arg='',color){
  const el=action?'button':'div';
  return `<${el} class="row" ${action?act(action,arg):''}><span>${icon?svg(icon,color?21:17,color):''}${esc(title)}</span>${content}${action?arr():''}</${el}>`;
}
const value=(txt='',cls='')=>`<span class="value ${cls}">${esc(txt)}</span>`;
const group=content=>`<section class="card group">${content}</section>`;
const label=t=>`<div class="label">${esc(t)}</div>`;
const seg=(action,items,selected,cls='')=>`<div class="seg ${cls}">${items.map(v=>`<button class="${v===selected?'on':''}" ${act(action,v)}>${esc(v)}</button>`).join('')}</div>`;
const chip=(action,v,on,arg=v)=>btn(action,v,arg,'chip'+(on?' on':''));
const picture=(icon='')=>`<span class="pic">${/^3d:[0-9a-f-]+$/.test(icon)?`<img class="model3d" src="objects/${icon.slice(3)}.webp" alt="">`:/^data:image\/(webp|jpeg|png);base64,[a-z0-9+/=]+$/i.test(icon)?`<img src="${icon}" alt="">`:icon?esc(Array.from(icon).slice(0,4).join('')):'<img class="box" src="box.svg" alt="">'}</span>`;
const fmt=(n,d=prefs().digits)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:prefs().group});
const currency=()=>symbols[prefs().currency];
const moneyText=n=>prefs().hide?'••••':currency()+fmt(n);
function money(n){return `<span class="money">${n===null?'—':prefs().hide?'••••':`<span class="currency">${currency()}</span>${fmt(n)}`}</span>`}
const mark=s=>`<span class="dot" style="background:${colors[s]}"></span>`;
const badge=s=>`<span class="status">${mark(s)}${statuses[s]}</span>`;
const bar=(p,i=0)=>`<div class="bar"><i style="width:${Math.max(0,Math.min(1,p||0))*100}%;background:${colors[i]}"></i></div>`;
const duration=(a,c)=>prefs().period==='日期'?a.date:`${c.days} 天`;
const rate=(a,c)=>`${money(c.rate)}/${c.unit}`;
const header=(title,actions='')=>`<header class="header"><h1>${esc(title)}</h1><div class="actions">${actions}</div></header>`;
const subheader=(title,action='')=>`<header class="header sub">${tool('back','返回','ArrowLeft','',21,'round')}<h2>${esc(title)}</h2>${action||'<div style="width:42px"></div>'}</header>`;
const okBtn=key=>tool(key,'保存','Check','',22,'round invert');
const metric=(title,content)=>`<div class="metric">${esc(title)}<div class="big">${content}</div></div>`;
const blank=(title,hint,txt,action,arg='',icon='')=>`<div class="empty">${picture(icon)}<h2 class="mt">${title}</h2><p>${hint}</p>${btn(action,txt,arg,'primary','Plus')}</div>`;
const sortKeys=['最新添加','最早添加','购买日期 ↓','购买日期 ↑','价格 ↓','价格 ↑','日均成本 ↓','日均成本 ↑','使用次数 ↓','服役时长 ↓','到期时间 ↑','名称 A-Z'];
function configure(){
  appearance();if(native&&native.motion&&configure.motion!==(prefs().motion!==false)){configure.motion=prefs().motion!==false;native.motion(prefs().motion!==false)}
  const dark=prefs().theme==='深色'||(prefs().theme==='自动'&&matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark',dark);
  const page=current().page;
  document.body.className=(page==='wish'||page==='search'?'page-':'')+page+(selected?' selecting':'');
  if(native&&configure.dark!==dark){configure.dark=dark;native.colors(dark,current().page==='home')}
}
function toast(text,long=false){
  clearTimeout(undoTimer);lastUse=null;
  const node=$('#toast');
  node.textContent=translate(text);node.className='show';
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.className='',long?4200:2200);
}

const tabMemory=new Map();
const motionOK=()=>prefs().motion!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function animateIn(el,dx=0,dy=0){
  if(!el||!motionOK()||!el.animate)return;
  el.animate([{opacity:.55,transform:`translate3d(${dx}px,${dy}px,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:205,easing:'cubic-bezier(.18,.8,.26,1)'});
}
function remember(){
  current().y=window.scrollY;
  current().scrolls=Array.from(root.querySelectorAll('.strip,.tabs')).map(e=>e.scrollLeft);
}
function render(reset=false,restore=false){
  const {page,id}=current(),y=reset?(restore?current().y:0):window.scrollY;
  const positions=reset?(restore?current().scrolls||[]:[]):Array.from(root.querySelectorAll('.strip,.tabs')).map(e=>e.scrollLeft);
  configure();
  const views={updates:updatesPage,account:accountPage,supplies:supplyPage,home:homePage,wish:wishPage,report:reportPage,settings:settingsPage,
    detail:()=>detailPage(item(id)),edit:editorPage,search:searchPage,manage:()=>managePage(id)};
  const main=['home','wish','report','settings'].includes(page);
  root.innerHTML=`<div class="scene">${views[page]()}</div>`+(main?dock():'');
  localize(root);bindDates(root);
  root.querySelectorAll('.strip,.tabs').forEach((e,i)=>{if(positions[i])e.scrollLeft=positions[i]});
  window.scrollTo(0,y||0);
}
function go(page,id=''){
  dismiss();remember();stack.push({page,id,y:0});render(true);
  animateIn(root.firstElementChild,22);
}
function tab(page,restore=false){
  dismiss();
  if(restore&&current().page===page&&!selected){controls.toTop();return}
  if(stack.length===1&&!selected){remember();tabMemory.set(current().page,current())}
  selected=null;
  stack=[restore&&tabMemory.has(page)?tabMemory.get(page):{page,y:0}];render(true,restore);
  animateIn(root.firstElementChild,0,6);
}
controls.toTop=()=>scrollTo({top:0,behavior:motionOK()?'smooth':'auto'});
controls.toggleLayout=async()=>{
  await pref('layout',prefs().layout==='列表'?'双列':'列表');
  animateIn($('.feed'),0,7);
};
function changeCategory(v){
  if(category===v)return;
  const entries=Array.from(root.querySelectorAll('[data-act=category]'),b=>b.dataset.arg);
  const dx=entries.indexOf(v)>entries.indexOf(category)?14:-14;
  const old=$('.tabs .on'),prev=old&&old.getBoundingClientRect().left;
  const at=$('.supplyShortcut').getBoundingClientRect().bottom+scrollY-(parseFloat(getComputedStyle($('.feedhead')).top)||0);
  category=v;selected=null;render();
  if(scrollY>at)scrollTo(0,at);
  const next=$('.tabs .on'),container=$('.tabs');
  if(next){
    const r=next.getBoundingClientRect(),clip=container.getBoundingClientRect();
    if(r.right>clip.right||r.left<clip.left)container.scrollLeft+=r.left-clip.left-15;
    if(old&&motionOK()&&next.animate){
      const shift=prev-next.getBoundingClientRect().left;
      next.animate([{transform:`translateX(${shift}px) scaleX(.5)`},{transform:'none'}],{pseudoElement:'::after',duration:205,easing:'cubic-bezier(.2,.75,.3,1)'});
    }
  }
  animateIn($('.feed'),dx);
}
let swipe;
root.addEventListener('touchstart',e=>{
  swipe=null;
  if(e.touches.length!==1||dialog||selected||busy||!e.target.closest('.feed,.report .card')||e.target.closest('.plot,.strip,.seg,input,textarea,select'))return;
  const t=e.touches[0];
  if(t.clientX>30&&t.clientX<innerWidth-30)swipe={x:t.clientX,y:t.clientY,at:e.timeStamp,page:current().page};
},{passive:true});
root.addEventListener('touchend',e=>{
  const start=swipe;swipe=null;
  if(!start||busy||dialog||current().page!==start.page||e.timeStamp-start.at>650)return;
  const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
  if(Math.abs(dx)<Math.max(60,Math.abs(dy)*2.2))return;
  if(start.page==='report'&&insights!==(dx<0)){feedback(true);action('insights',dx<0?'on':'');return}
  if(start.page==='home'){
    const cats=['全部',...db.cats.slice(1),db.cats[0]],v=cats[cats.indexOf(category)-Math.sign(dx)];
    if(v){feedback(true);changeCategory(v)}
  }
},{passive:true});
root.addEventListener('touchcancel',()=>swipe=null,{passive:true});

function back(force=false){
  if(crop){controls.cropCancel();return true}
  if(library){if(!$('#folders').hidden)$('#folders').hidden=true;else controls.closeAlbum();return true}
  if(dateState){closeDate();return true}
  if(dialog){dismiss();return true}
  if(selected){leaveBatch();return true}
  if(current().page==='edit'&&!force&&JSON.stringify(draft)!==current().initial){
    confirmBox('放弃本次修改？','尚未保存的内容将丢失。','放弃修改',()=>back(true));return true;
  }
  if(stack.length>1){
    stack.pop();render(true,true);animateIn(root.firstElementChild,-14);
    return true;
  }
  if(current().page!=='home'){tab('home',true);return true}
  return false;
}
window.androidBack=()=>busy||back();
function dismiss(){
  overlay.innerHTML='';dialog=null;document.body.style.overflow='';
}
function sheet(title,content,callback){
  dialog=callback||true;
  overlay.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="between sheethead"><h2>${esc(title)}</h2>${tool('dismiss','关闭','X','',18,'round')}</div>${content}</div>`;
  localize(overlay);bindDates(overlay);document.body.style.overflow='hidden';
}
function confirmBox(title,text,yes,callback,red=true){
  sheet(title,`<p class="mute mb">${esc(text)}</p><div class="flex gap mt20">${btn('dismiss','取消','','soft grow')}${btn('confirm',yes,'',red?'soft danger grow':'primary grow')}</div>`,callback);
}
function choose(title,values,chosen,callback){
  sheet(title,values.map((v,i)=>`<button class="row" ${act('choose',i)}>${esc(v)}${v===chosen?svg('Check',19,'var(--accent)'):''}</button>`).join(''),i=>callback(values[i]));
}
function textSheet(title,text,callback,max=24){
  sheet(title,`<input class="field" id="answer" maxlength="${max}" value="${esc(text)}" placeholder="请输入"><div class="mt">${btn('answer','确定','','primary block')}</div>`,callback);
  $('#answer').focus();$('#answer').select();
}
function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('wuji',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('ledger');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      storage=request.result;
      const read=storage.transaction('ledger').objectStore('ledger').get('data');
      read.onerror=()=>reject(read.error);
      read.onsuccess=()=>{db=read.result||Model.empty();if(!db.supplies)db.supplies=[];if(!db.prefs.mimiTheme){db.prefs.mimiTheme=true;db.prefs.theme='深色';db.prefs.accent='蓝色'}if(!db.prefs.sTheme){db.prefs.layout='列表';if(db.prefs.theme==='自动')db.prefs.theme='深色';db.prefs.sTheme=true}resolve()};
    };
  });
}
function schedule(){
  if(!native)return;
  const reminders=assets().filter(a=>!a.status&&a.remind&&a.expires>=today())
    .map(a=>({id:a.id,name:a.name,date:a.expires,before:+a.before}));
  native.reminders(JSON.stringify(reminders));
}
async function commit(next,message,scheduleChanges=true){
  if(busy)return;
  busy=true;
  next.modified=Date.now();
  try{
    await new Promise((resolve,reject)=>{
      const tx=storage.transaction('ledger','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('ledger').put(next,'data');
    });
    db=next;
  }catch(e){toast('保存失败，请检查可用空间',true);throw e}
  finally{busy=false}
  if(message)toast(message);
  try{if(scheduleChanges)schedule()}catch(e){toast('数据已保存，请检查提醒权限')}
}
async function changeItems(ids,patch,txt){
  const next=clone(db);
  for(const a of next.items)if(ids.includes(a.id)){patch(a);a.updated=Date.now()}
  await commit(next,txt);selected=null;render();
}
async function pref(key,val){
  const next={...db,prefs:{...prefs(),[key]:val}};await commit(next,'',false);render();
}
function remove(ids){
  confirmBox(`删除 ${ids.length} 个物品？`,'相关使用、收益和附加记录也会删除。','删除',async()=>{
    const next=clone(db);
    next.items=next.items.filter(a=>!ids.includes(a.id));
    ids.forEach(id=>next.deleted[id]=Date.now());
    await commit(next,'已删除');selected=null;
    if(current().page==='detail')back(true);else render();
  });
}

function dock(){
  if(selected)return batchDock();
  const nav=[['home','清单','House'],['wish','心愿','Heart'],['report','趋势','ChartSpline'],['settings','设置','Settings']];
  return `<div class="dock"><nav class="nav">${nav.map(([p,t,icon])=>`<button aria-label="${t}" ${act('tab',p)} class="${current().page===p?'on':''}">${svg(icon,24)}<span>${t}</span>${p==='settings'?newsDot():''}</button>`).join('')}</nav>${tool('add','添加','Plus',current().page==='wish'?'心愿':'资产',27,'round add')}</div>`;
}
function filtered(){
  return sorted(assets().filter(a=>(category==='全部'||category===a.cat)&&(statusFilter===-1||a.status===statusFilter)
    &&(!filter.tag||a.tags.includes(filter.tag))&&(!filter.min||+a.price>=+filter.min)&&(!filter.max||+a.price<=+filter.max)
    &&(!filter.from||a.date>=filter.from)&&(!filter.to||a.date<=filter.to)&&(!filter.mode||a.mode===filter.mode)
    &&(!filter.expiring||(!a.status&&a.expires&&a.expires<=shift(today(),30)))));
}
function tile(a,list=false){
  const c=cost(a),chosen=selected&&selected.has(a.id);
  const quick=!selected&&!a.status&&a.mode==='按次'&&prefs().quick!==false;
  return `<article class="tile ${list?'list':''} ${quick?'withUse':''} ${chosen?'selected':''} ${a.icon.startsWith('data:')?'hasphoto':''}">
   <button class="itemBody" ${act('item',a.id)}>
    ${!list&&prefs().showStatus?badge(a.status):''}
    ${picture(a.icon)}
    <div class="${list?'grow':''}"><div class="name trunc" data-raw>${esc(a.name)}</div>${list&&prefs().showStatus?badge(a.status):''}
    <div class="desc trunc">${prefs().showPrice?moneyText(a.price)+' · ':''}${a.mode==='按次'?c.count+' 次':duration(a,c)}</div></div>
    <div class="cost">${rate(a,c)}${prefs().showGoal&&c.progress!==null?bar(c.progress):''}</div>
    ${a.pinned?`<span class="pin">${svg('Pin',13)}</span>`:''}
    ${selected?`<span class="tick">${chosen?svg('Check',15):''}</span>`:''}</button>
    ${quick?btn('quickUse','使用一次',a.id,'quickUse','Plus'):''}</article>`;
}

function homePage(){
  const all=assets(),list=filtered(),s=summary(all),classic=prefs().style==='经典';
  const categories=[...db.cats.slice(1),db.cats[0]];
  const active=Object.values(filter).some(Boolean);
  const rows=prefs().layout==='列表'&&!selected;
  const grid=`<section class="grid ${rows?'listgrid':''}">${list.map(a=>tile(a,rows)).join('')}</section>`;
  if(selected)return `<header class="header sub">${btn('selectAll',selected.size===list.length?'取消全选':'全选','','wide')}<strong>${selected.size} / ${list.length}</strong>${btn('batch','取消','','wide')}</header>${grid}`;
  const info=list.length&&list.length!==all.length?summary(list):null;
  return `<header class="header mast">
    <button class="avatar" ${act('profile')} aria-label="个人资料"><img src="longtermism.svg" alt="LongTermism"></button>
    <div class="actions">${tool('search','搜索','Search','',22)}${tool('toggleLayout',rows?'双列':'列表',rows?'LayoutGrid':'List','',20)}</div>
  </header>
  <section class="overview ${classic?'classic':''}">
    <div class="pair">
      <div class="metric"><span>总资产</span>${tool('hide','显示或隐藏金额',prefs().hide?'EyeOff':'Eye','',16,'hideMoney')}<div class="big">${money(s.amount)}</div></div>
      ${metric('日均成本',money(s.daily))}
    </div>
    ${classic?'':`<div class="statsTrack">${s.count?s.counts.map((v,i)=>v?`<i style="flex:${v};background:${colors[i]}"></i>`:'').join(''):''}</div>`}
    <div class="stat strip">${['全部',...statuses].map((v,i)=>`<button ${act('status',i-1)} class="${statusFilter===i-1?'active':''}">${i?mark(i-1):''}<span>${v}</span><b>${i?s.counts[i-1]:s.count}</b></button>`).join('')}</div>
  </section>
  ${supplyShortcut()}
  <div class="feedhead">
    <div class="tabs">${['全部',...categories].map(v=>btn('category',v,v,category===v?'on':'')).join('')}${tool('manage','分类管理','Plus','cats')}</div>
    <div class="tools">${tool('sort','排序','ArrowDownUp')}${tool('filter','筛选','ListFilter','',19,'tool '+(active?'filtered':''))}${tool('batch','多选','CopyCheck')}</div>
  </div>
  ${info?`<div class="filterSummary">${list.length} / ${all.length} · ${moneyText(info.amount)} · ${moneyText(info.daily)}/天 ${btn('resetFilter','重置','','')}</div>`:''}
  <div class="feed">${list.length?grid:all.length?blank('没有符合条件的物品','试试其他分类、状态或价格范围','清除筛选','resetFilter'):blank('记录你的第一件物品','填入价格和购买日期，看看每天花了多少钱','添加资产','add','资产')}</div>`;
}

function wishPage(){
  const list=wishes().sort((a,b)=>+b.pinned-+a.pinned||b.created-a.created);
  return header('心愿',tool('search','搜索','Search','',22)+tool('hide','显示或隐藏金额',prefs().hide?'EyeOff':'Eye','',22))+
    `<section class="card wishhead"><div class="between"><div class="grow"><b>心愿总值</b><div class="big wishSum">${money(total(list,a=>cost(a).invested))}</div></div><div class="wishSymbol">${svg('Heart',36)}</div></div><div class="mute small">${prefs().language==='English'?list.length+(list.length===1?' wish':' wishes'):'心愿数量 '+list.length+' 个'}</div></section>`+
    (list.length?list.map(a=>`<button ${act('item',a.id)} class="card wish">${picture(a.icon)}<span class="grow wishInfo"><span class="trunc" data-raw>${esc(a.name)}</span>${money(cost(a).invested)}</span>${a.pinned?svg('Pin'):''}</button>`).join(''):blank('想买什么？','先存进心愿清单，买到后可以转成资产','添加心愿','add','心愿','🤍'));
}
function results(){
  const s=search.trim().toLowerCase();
  const list=db.items.filter(a=>[a.name,a.note,a.cat,...a.tags].join(' ').toLowerCase().includes(s));
  return `<p class="mute small mb">${s?'搜索结果':'全部物品'} · ${list.length}</p>`+list.map(a=>`<button class="card wish" ${act('item',a.id)}>${picture(a.icon)}<div class="grow trunc"><span data-raw>${esc(a.name)}</span><p class="mute small">${esc(a.cat)} · ${a.kind==='心愿'?'心愿':statuses[a.status]}</p></div>${money(a.price)}</button>`).join('');
}
function searchPage(){
  return `<header class="header g12"><label class="search flex grow">${svg('Search')}<input id="query" class="grow" type="search" value="${esc(search)}" placeholder="搜索名称、分类、标签或备注"></label>${btn('back','取消','','')}</header><section id="results">${results()}</section>`;
}
function filters(){
  const select=(key,title,options)=>row('',title,`<select id="f-${key}"><option value="">全部</option>${options.map(v=>`<option value="${esc(v)}" ${filter[key]===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`);
  const field=(key,title,type)=>row('',title,`<input id="f-${key}" value="${esc(filter[key])}" type="${type}" inputmode="decimal" placeholder="不限">`);
  sheet('筛选',select('tag','标签',db.tags)+select('mode','成本计算规则',['按天','按次','自定义'])+
    field('min','最低价格','number')+field('max','最高价格','number')+field('from','购入起始日期','date')+field('to','购入结束日期','date')+
    row('','已到期或 30 天内到期',`<input type="checkbox" id="f-expiring" ${filter.expiring?'checked':''}>`)+
    `<div class="flex gap mt">${btn('resetFilter','重置','','soft grow')}${btn('applyFilter','确定','','primary grow')}</div>`);
}


function edit(source,kind='资产',isCopy=false){
  draft=source?clone(source):Model.create(kind);
  if(!source&&category!=='全部')draft.cat=category;
  if(isCopy)Object.assign(draft,{id:Model.id(),created:Date.now(),updated:0,name:draft.name.slice(0,75)+' 副本'});
  go('edit');current().initial=JSON.stringify(draft);
}
const toggle=(key,on,scope='field')=>`<input aria-label="${key}" type="checkbox" data-${scope}="${key}" ${on?'checked':''}>`;
const input=(key,type='text',placeholder='',attrs='')=>`<input data-field="${key}" value="${esc(draft[key])}" ${type==='money'?'inputmode="decimal"':type==='int'?'inputmode="numeric"':`type="${type}"`} placeholder="${esc(placeholder)}" ${attrs}>`;
const dateRow=(key,title)=>row('CalendarDays',title,`<div class="datewrap"><span>${esc(draft[key])||'请选择日期'}</span>${input(key,'date','',`max="${today()}"`)}</div>`+arr());
const recNames={income:'收益记录',extras:'附加项',uses:'使用记录'};
function recList(a,key,editing=false){
  return a[key].map((v,i)=>`<button class="line-item block left" ${act(editing?'record':'recordNow',key+'-'+i)}><span class="grow trunc">${v.name?`<span data-raw>${esc(v.name)}</span>`:key==='uses'?'使用':recNames[key]}<p class="hint">${v.date}</p></span><b>${key==='uses'?v.count+' 次':money(v.amount)}</b>${arr()}</button>`).join('');
}
function records(key){
  return group(`<button class="row" ${act('record',key)}><span>${svg({income:'HandCoins',extras:'Paperclip',uses:'CheckCheck'}[key])}${recNames[key]}</span>${key==='extras'?'':svg('Plus',18,'var(--sub)')}</button>`+recList(draft,key,true)+(key==='extras'?`<div class="fieldgroup">${btn('record','添加物品','extras','soft block','Plus')}</div>`:''));
}
function editorPage(){
  const a=draft,isAsset=a.kind==='资产',unit=a.mode==='按次'?'次':a.mode==='按天'?'天':(a.span>1?esc(a.span):'')+a.unit;
  const sw=(icon,title,k)=>row(icon,title,toggle(k,a[k]));
  const end=(s,title,icon)=>row(icon,title,toggle('status'+s,a.status===s))+(a.status===s?dateRow('ended',s===1?'退役日期':'卖出日期')+(s===2?row('Coins','卖出价格',input('sale','money','请输入')):''):'');
  return subheader((item(a.id)?'编辑':isAsset?'添加':'新增')+a.kind,okBtn('save'))+
    `<div class="editor-pic"><button ${act('icon')} class="round" style="width:auto;height:auto">${picture(a.icon)}</button>${btn('icon','更换图标','','soft smallbtn','ArrowLeftRight')}</div>`+
    group(row('NotebookPen','名称',input('name','text',isAsset?'请输入名称':'请输入您的愿望','maxlength="80"'))+
      row('CircleDollarSign','价格',input('price','money',isAsset?'0.00':'请输入物品价格','maxlength="13"'))+
      row('ScanHeart','类型',seg('kind',['资产','心愿'],a.kind,'narrow')))+
    group((isAsset?dateRow('date','购买日期'):'')+
      row('Shapes','分类',value(a.cat),'pickCat')+row('Tag','标签',value(a.tags.join('、')||'','trunc'),'pickTag'))+
    (isAsset?(
      `<section class="card group fieldgroup">${row('ReceiptText','成本计算规则')}${seg('mode',['按天','按次','自定义'],a.mode)}
       ${a.mode==='自定义'?row('','每个周期',input('span','int','1'))+seg('unit',['天','周','月','年'],a.unit)+'<p class="hint mt">按实际天数折算，每月 30 天，每年 365 天。</p>':''}</section>`+
      (a.mode==='按次'?records('uses'):'')+
      `<section class="card group fieldgroup">${row('Target','目标成本')}${seg('goal',['不设定','按价格','按周期','自定义'],a.goal)}
       ${a.goal==='不设定'?'':a.goal==='按周期'?row('','目标周期数（'+unit+'）',input('target','int','请输入')):a.goal==='按价格'?row('','目标成本 / '+unit,input('target','money','请输入')):row('','每多少'+unit,input('basis','int','1'))+row('','目标总成本',input('target','money','请输入'))}</section>`+
      records('income')+records('extras')+
      group(sw('Pin','置顶','pinned')+sw('Wallet','不计入总资产','excludeTotal')+sw('Calculator','不计入日均','excludeDaily'))+
      group(end(1,'已退役','Box')+end(2,'已卖出','SquareArrowOutUpRight')+(a.status!==2?row('Coins','当前估值',input('estimate','money','选填')):''))+
      group(row('Hourglass','到期设置',a.expires?btn('clearExpiry','清除','','mute small'):'')+
        row('','到期时间',`<div class="datewrap"><span>${esc(a.expires)||'未设置'}</span>${input('expires','date')}</div>`+arr())+
        sw('','到期提醒','remind')+(a.remind?row('Bell','提醒时间',value(+a.before?'提前 '+a.before+' 天':'到期当天'),'before'):''))
    ):records('extras'))+
    group(row('SquarePen','备注')+`<textarea data-field="note" maxlength="200" rows="4" placeholder="输入备注，最多200字">${esc(a.note)}</textarea>${notePhotos(a,true)}`)+
    '<p class="tc hint mt20">数据仅保存在本机，请定期备份</p>';
}
function editRecord(arg,immediate=false){
  const [key,index]=arg.split('-'),isUse=key==='uses';
  const a=immediate?item(current().id):draft;
  const v=a[key][index]||{name:'',amount:'',count:1,date:a.status?a.ended:today()};
  const txt=isUse?'次数':key==='income'?'收益金额':'物品价格';
  sheet(recNames[key],row('',isUse?'使用说明':key==='income'?'收益来源':'物品名称',`<input id="r-name" value="${esc(v.name)}" maxlength="60" placeholder="选填">`)+
    row('',txt,`<input id="r-num" inputmode="${isUse?'numeric':'decimal'}" value="${esc(isUse?v.count:v.amount)}" placeholder="请输入">`)+
    row('','日期',`<input type="date" id="r-date" min="${a.date}" max="${a.status?a.ended:today()}" value="${v.date}">`)+
    `<div class="flex gap mt">${index!==undefined?btn('saveRecord','删除','delete','soft danger grow'):''}${btn('saveRecord','确定','','primary grow')}</div>`,
    async del=>{
      const entry={name:$('#r-name').value.trim(),date:$('#r-date').value,[isUse?'count':'amount']:$('#r-num').value.trim()};
      const list=[...a[key]];
      if(del)list.splice(+index,1);else if(index===undefined)list.push(entry);else list[index]=entry;
      const result=Model.validate({...a,name:'ok',price:'0',estimate:'',sale:0,mode:'按天',goal:'不设定',remind:false,expires:'',[key]:list});
      if(result)return toast(result);
      dismiss();
      if(immediate)await changeItems([a.id],x=>x[key]=list,'记录已更新');
      else{draft[key]=list;render()}
    });
}
async function save(){
  const a=clone(draft),old=item(a.id);
  if(a.kind==='心愿'){
    a.status=0;a.remind=false;
    if(!old&&!a.uses.length&&!a.extras.length&&!a.income.length)Object.assign(a,{date:today(),mode:'按天',goal:'不设定',expires:'',estimate:''})
  }
  if(!a.status)a.ended='';
  if(a.status!==2)a.sale='';
  a.name=a.name.trim();
  const msg=Model.validate(a);
  if(msg)return toast(msg);
  const next=clone(db);
  a.updated=Date.now();
  if(old)next.items[next.items.findIndex(x=>x.id===a.id)]=a;else next.items.unshift(a);
  await commit(next,'已保存');
  if(native&&a.remind&&!a.status)native.notifyPermission();
  const target=a.kind==='心愿'?'wish':'home';
  if(!old||a.kind!==old.kind){
    category='全部';statusFilter=-1;filter={};tab(target);
  }else back(true);
}
function detailPage(a){
  if(!a)return subheader('物品已删除');
  const c=cost(a),wish=a.kind==='心愿',active=!a.status;
  const progress=c.progress===null?'':`<section class="card"><h3>目标成本</h3><div class="pair mt">${metric('达成进度',fmt(c.progress*100,1)+'%')}${metric('目标成本',money(c.goal)+'<small>/'+c.unit+'</small>')}</div>${bar(c.progress)}
    <p class="hint mt">${c.progress===1?'已达成目标':(active?'还需 ':'相差 ')+c.remaining+(a.mode==='按次'?' 次':' 天')+(c.due&&active?' · 预计 '+c.due+' 达成':'')}</p></section>`;
  return `<div class="detail">${subheader(wish?'心愿详情':'资产详情',`<div class="flex gap itemActions">${tool('shareItem','分享','Share2','',19,'round')}${tool('edit','编辑','Pencil','',19,'round')}</div>`)}
    <div class="hero tc">${picture(a.icon)}<h1 data-raw>${esc(a.name)}</h1>${wish?money(c.invested):`${rate(a,c)}<div class="desc">总价 ${moneyText(c.invested)} &nbsp; | &nbsp; ${c.days} 天 &nbsp; ${badge(a.status)}</div>`}
    <div class="center gap wrap mt"><span class="count">${esc(a.cat)}</span>${a.tags.map(t=>`<span class="count"># ${esc(t)}</span>`).join('')}</div></div>
    ${wish?btn('fulfill','已购入，转为资产','','primary block mb','ShoppingBag'):
    `<div class="flex gap mb">${active?btn('use','使用一次','','primary grow','Plus'):''}${btn('recordNow','使用记录 · '+c.count,'uses','soft grow white','CheckCheck')}</div>
    ${progress}<section class="card"><div class="between"><h3>日均成本</h3>${money(c.daily)}</div>${historyChart(a,c)}</section>
    ${group(row('CalendarDays','购买日期',value(a.date))+row('Coins','买入价格',value(moneyText(a.price)))+
      (a.status?row('Box',a.status===1?'退役日期':'卖出日期',value(a.ended)):'')+
      (a.status===2?row('HandCoins','卖出价格',value(moneyText(a.sale))):row('Coins','当前估值',value(a.estimate!==''?moneyText(c.value):'未设置')))+
      row('Calculator','净成本',value(moneyText(c.net)))+
      (a.status===2?row('TrendingUp','卖出盈亏',value(moneyText(-c.net))):'')+
      (a.expires?row('Hourglass','到期时间',value(a.expires+(a.expires<today()?' · 已到期':''))):''))}
    ${['uses','income','extras'].map(k=>group(`<button class="row" ${act('recordNow',k)}><span>${recNames[k]}</span><span class="flex gap">${k==='uses'?c.count+' 次':moneyText(k==='income'?c.income:c.extra)}${svg('Plus')}</span></button>`+recList(a,k))).join('')}`}
    ${wish&&a.extras.length?group(row('Paperclip','附加项',value(moneyText(c.extra)))+recList(a,'extras')):''}
    ${a.note||(a.photos||[]).length?`<section class="card note"><h3 class="mb">备注</h3>${esc(a.note)}${notePhotos(a,false)}</section>`:''}
    ${group(row('Pin',a.pinned?'取消置顶':'置顶','','pin')+row('Copy','复制为新物品','','duplicate')+
      (wish?'':active?row('Box','退役','','retire')+row('Coins','卖出','','sell'):row('RotateCcw','恢复服役','','resume')))}
    ${btn('delete','删除物品','','soft danger block','Trash2')}</div>`;
}
function management(key,picking=false){
  const cat=key==='cats';
  return db[key].map((v,i)=>{
    const n=db.items.filter(a=>cat?a.cat===v:a.tags.includes(v)).length;
    return `<div class="row"><button class="grow flex gap left" ${act(picking?'pickOption':'rename',i)}>${picking?`<span class="tick ${(cat?draft.cat===v:draft.tags.includes(v))?'on':''}">${(cat?draft.cat===v:draft.tags.includes(v))?svg('Check',14):''}</span>`:''}<span class="trunc">${esc(v)}</span> <small class="dim">${n}</small></button>
      ${picking||cat&&i===0?'':`<div class="flex">${i>(cat?1:0)?tool('move','上移','MoveUp',i,16):''}${tool('rename','重命名','Pencil',i,16)}${tool('deleteOption','删除','Trash2',i,16)}</div>`}</div>`;
  }).join('');
}
function managePage(key){
  return subheader(key==='cats'?'分类管理':'标签管理')+group(management(key))+btn('newOption',key==='cats'?'新建分类':'新建标签',key,'primary block','Plus');
}
let pickingKey;
function pickOption(key){
  pickingKey=key;
  sheet(key==='cats'?'选择分类':'选择标签',management(key,true)+`<div class="flex gap mt">${btn('newOption',key==='cats'?'新建分类':'新建标签',key,'soft grow','Plus')}${btn('dismiss','完成','','primary grow')}</div>`);
}
function updateOption(key,i,del=false){
  const old=db[key][i],isCat=key==='cats',picking=current().page==='edit';
  if(isCat&&old==='未分类')return;
  const change=async v=>{
    if(v&&(db[key].includes(v)||(v==='全部'&&isCat)))return toast('名称已存在或不可用');
    const next=clone(db);
    if(old)next[key].splice(i,1,...(del?[]:[v]));else next[key].push(v);
    if(old)for(const a of next.items){
      if(isCat?a.cat===old:a.tags.includes(old)){
        if(isCat)a.cat=v||'未分类';else a.tags=a.tags.map(x=>x===old?v:x).filter(Boolean);
        a.updated=Date.now();
      }
    }
    if(isCat&&old&&category===old)category=v||'全部';
    if(!isCat&&old&&filter.tag===old)filter.tag=v||'';
    await commit(next);
    if(picking){
      if(isCat)draft.cat=v;else draft.tags.push(v);
      render();if(!isCat)pickOption(key);
    }else render();
  };
  if(del)confirmBox(`删除「${old}」？`,isCat?'物品将移入未分类。':'将移除物品上的此标签。','删除',()=>change(null));
  else textSheet(old?'重命名':isCat?'新建分类':'新建标签',old||'',change);
}


function accountPage(){
  const p=prefs();
  return subheader('个人主页')+`<section class="accountHead">
    <button ${act('accountPhoto')} aria-label="更换头像">${p.avatar?picture(p.avatar):svg('UserRound',44)}<span class="editPhoto">${svg('Camera',16)}</span></button>
    <h1 data-raw>${esc(p.name)}</h1></section>`+
    group(row('Pencil','修改昵称','','accountName')+row('Image','更换头像','','accountPhoto'))+
    group(row('ShoppingBag','日均消耗品','','supplies')+row('Save','备份与恢复','','setting','backup'));
}
function settingsPage(){
  const p=prefs();
  const setting=(icon,title,key,txt='',color='#78aafc')=>row(icon,title,value(txt),'setting',key,color);
  return header('设置')+`<div class="settings">
    <button class="flex gap block mb left" ${act('profile')}>${svg('CircleUserRound',23)}<h2>个人主页</h2>${arr()}</button>
    ${group(row('Bell','更新通知',`<span class="newsVersion">v${releases[0].version}${newsDot()}</span>`,'showUpdates'))}
    ${label('数值与单位')}
    ${group(setting('CircleDollarSign','货币单位','currency',p.currency,'#ffbe17')+
      setting('Calculator','小数点设置','digits','保留 '+p.digits+' 位')+
      row('Hash','使用千位分隔符',toggle('group',p.group,'pref'),'','','#57d898')+
      row('Clock3','时长显示格式',seg('period',['天数','日期'],p.period),'','','#76b1ff'))}
    ${label('数据管理')}
    ${group(row('Shapes','分类管理','','manage','cats','#98d725')+row('Tags','标签管理','','manage','tags','#39d897')+
      setting('Save','备份与恢复','backup','','#46d98c')+setting('Cloud','数据同步','sync'))}
    ${label('显示与外观')}
    ${group(row('Shirt','主题模式',seg('theme',['自动','浅色','深色'],p.theme),'','','#8996fb')+
      row('PanelTop','首页风格',seg('style',['默认','经典'],p.style),'','','#9acc25')+
      setting('Eye','视图样式','view',p.layout)+row('SlidersHorizontal','个性化','','appearance'))}
    ${label('通用设置')}
    ${group(setting('LockKeyhole','密码与安全','security','','#929bff')+setting('Languages','语言','language',p.language,'#9ac721'))}
    ${label('帮助与支持')}
    ${group(row('BookOpen','使用指南','','help','','#91c733')+setting('Info','关于 LongTermism','about',releases[0].version))}</div>`;
}
function setting(key){
  const p=prefs();
  switch(key){
    case 'currency':return choose('货币单位（只更改符号，不换算）',Object.keys(symbols),p.currency,v=>pref(key,v));
    case 'digits':return choose('小数点设置',[0,1,2,3,4].map(d=>'保留 '+d+' 位'),'保留 '+p.digits+' 位',v=>pref(key,+v[3]));
    case 'language':return choose('语言',['简体中文','繁體中文','English','日本語','한국어'],p.language,v=>pref(key,v));
    case 'backup':return sheet('备份与恢复',`<p class="hint mb">备份包含物品、照片、心愿与偏好。备份为明文文件，请保存在可信位置。</p>`+
      row('FileJson','导出完整备份','','export','json')+row('FileUp','从备份恢复','','import','restore')+row('FileSpreadsheet','导出表格 CSV','','export','csv'));
    case 'sync':return sheet('数据同步',`<p class="hint mb">用同一个 JSON 备份文件同步设备。首次使用请先导出备份到系统文件选择器中的网盘或本地文件夹，在另一台设备上选择它。同步时按物品最后修改时间合并，包含删除操作。个人偏好保留在本机。</p>`+
      row('Save','创建同步文件','','export','json')+row('RefreshCcw','选择文件并同步','','sync'));
    case 'view':return sheet('视图样式',seg('layout',['双列','列表'],p.layout)+row('','显示状态',toggle('showStatus',p.showStatus,'pref'))+row('','显示价格',toggle('showPrice',p.showPrice,'pref'))+row('','显示目标进度',toggle('showGoal',p.showGoal,'pref')));
    case 'security':return sheet('密码与安全',row('EyeOff','隐藏金额',toggle('hide',p.hide,'pref'))+(native?
      row('LockKeyhole','使用系统锁屏验证',toggle('lock',native.locked(),'security'))+row('ShieldCheck','禁止截图和录屏',toggle('secure',native.secure(),'security'))+`<p class="hint">开启后，重新进入LongTermism时需验证手机的锁屏密码、图案或指纹。请先在系统中设置锁屏。</p>`:'<p class="hint">系统锁屏验证和防截屏功能在安卓安装包中可用。</p>'));
    case 'about':return sheet('关于 LongTermism',`<p>LongTermism ${releases[0].version}</p><p class="hint mt">独立的个人物品管理工具。数据仅保存在本机，卸载前请备份。应用不申请联网权限，无需注册。选择网盘备份时，由系统文件提供方处理上传。</p>
      <p class="hint mt">使用 Fluent Emoji 3D、Lucide 图标、ONNX Runtime Web 和 U²-Net 轻量模型。</p>`+row('FileText','开源许可','','licenses'));
  }
}
function help(){
  sheet('使用指南',[
    ['资产总览','合计在役与退役物品的购入价和附加项，已卖出和标记为不计入总资产的物品除外。首页筛选只改变列表和件数比。'],
    ['日均消耗品','可以记录单次支出、每天固定金额、按天分摊或按次使用。消耗品单独统计，本月日均从月初和首条记录中较晚的一天算起，未消费日也计入。'],
    ['日均成本','购买当天记 1 天。净成本为购买价加附加项，减去累计收益和卖出款。日均为净成本除以服役天数，退役或卖出当天停止计时。总日均合计所有未排除物品的日均。'],
    ['按次与自定义','详情页点「使用一次」或补登使用记录。零次时显示横线。自定义可按指定天、周、月或年折算。'],
    ['目标成本','按价格设置单位上限，按周期设定计划使用期数，自定义可指定多期总成本。收益和卖出款会缩短达到目标的时间。'],
    ['心愿','在心愿页点加号。购买后从详情转为资产，可修改实际价格和日期。'],
    ['趋势与洞悉','趋势展示区间内的历史变化。洞悉分析区间内购入的物品，闲置天数从最后一次使用或购买日算起。保值率为估值或卖价除以购入成本。'],
    ['到期提醒','默认在指定日期上午 9 点提醒。请允许通知并避免系统限制后台运行，省电模式下可能延迟。'],
    ['备份与同步','切换设备前导出完整 JSON。也可通过系统选择网盘里的同一文件手动合并。请勿在两台手机同时写入。']
  ].map(([title,txt])=>`<h3 class="mt">${title}</h3><p class="hint mb">${txt}</p>`).join(''));
}
function sendChunks(text){
  for(let pos=0;pos<text.length;){
    let end=Math.min(text.length,pos+65536);
    const code=text.charCodeAt(end-1);
    if(end<text.length&&code>=0xd800&&code<=0xdbff)end--;
    native.chunk(text.slice(pos,end));pos=end;
  }
}
function download(name,type,data){
  if(native){
    native.startFile(name,type);
    sendChunks(data);
    native.finishFile(false);
    return;
  }
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([data],{type}));link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),4000);
}
function backupJSON(){
  const d=today();
  const supplies=db.supplies.map(r=>r.elapsed?{...r,units:Math.min(9999,Model.supplies.period(r,d))}:r);
  return JSON.stringify({...db,supplies});
}
function exportDB(type){
  const name='LongTermism-'+today();
  if(type==='json')return download(name+'.json','application/json',backupJSON());
  const safe=s=>'"'+String(s==null?'':s).replace(/^\s*[=+\-@]/,v=>"'"+v).replace(/"/g,'""')+'"';
  const lines=[['名称','类型','分类','标签','价格','货币','购买日期','状态','结束日期','卖出价格','使用次数','累计收益','附加项','净成本','日均成本','备注']];
  db.items.forEach(a=>{
    const c=cost(a),wish=a.kind==='心愿';
    lines.push([a.name,a.kind,a.cat,a.tags.join('、'),a.price,prefs().currency,wish?'':a.date,wish?'':statuses[a.status],a.ended,a.sale,c.count,c.income,c.extra,wish?'':c.net,wish?'':c.daily.toFixed(4),a.note]);
  });
  db.supplies.forEach(r=>{
    const d=today(),monthly=Model.supplies.stats([r],d);
    lines.push([r.name,'消耗品',r.elapsed?'按已用天数':supplyTypes[r.mode],'',r.price/100,prefs().currency,r.start,
      Model.supplies.applies(r,d)?'计入今天':'其他日期',r.elapsed?'':r.mode==='spread'?shift(r.start,r.units-1):r.mode==='once'?r.start:r.end,'',
      r.mode==='meter'?sCount(r,d):'','','',monthly.today/100,(monthly.average/100).toFixed(4),'单位数 '+Model.supplies.period(r,d)+' · 今日消耗与本月日均']);
  });
  download(name+'.csv','text/csv','\ufeff'+lines.map(r=>r.map(v=>typeof v==='number'?v:safe(v)).join(',')).join('\r\n'));
}
let importMode='';
function readData(json,mode){
  let other;
  try{other=Model.checkBackup(JSON.parse(json))}
  catch(e){return toast('无法读取，需使用LongTermism导出的完整 JSON 备份',true)}
  const syncing=mode!=='restore',next=syncing?Model.merge(db,other):other;
  if(!next.prefs.mimiTheme){
    next.prefs.mimiTheme=true;next.prefs.accent='蓝色';next.prefs.theme='深色';
  }
  confirmBox(syncing?'合并物品？':'恢复备份？',syncing?
    `本机 ${db.items.length} 件，文件中 ${other.items.length} 件。按最后修改时间合并后共 ${next.items.length} 件，另有 ${next.supplies.length} 项消耗品。${mode==='sync'?'将同时更新选中的文件。':'合并完成后将下载新的备份。'}`:
    `将用备份中的 ${next.items.length} 个物品和 ${next.supplies.length} 项消耗品覆盖本机清单和设置。请先确认已备份。`,
    syncing?'合并':'恢复',async()=>{
      await commit(next,'本机数据已更新');
      category='全部';statusFilter=-1;filter={};search='';range='全部';
      tabMemory.clear();tab('home');
      if(mode==='sync'){
        const str=backupJSON();
        native.startFile('LongTermism.json','application/json');
        sendChunks(str);
        native.finishFile(true);
      }else if(syncing)exportDB('json');
      if(native&&assets().some(a=>a.remind))native.notifyPermission();
    },false);
}
window.syncReady=()=>{
  let s='',part;
  while((part=native.readChunk())!=='')s+=part;
  readData(s,'sync');
};
window.notifyUser=t=>toast(t,true);
function share(text){
  if(native)native.share(text);
  else if(navigator.share)navigator.share({text}).catch(()=>{});
  else sheet('分享',`<textarea readonly class="field" rows="6">${esc(text)}</textarea>`);
}
async function cutout(){
  const pic=iconChoice;
  dismiss();busy=true;
  overlay.innerHTML='<div class="sheet tc"><h3 class="mt20">正在本机抠图…</h3><p class="hint mt">照片不会上传</p></div>';
  try{
    if(!window.ort)await new Promise((resolve,reject)=>{
      const js=document.createElement('script');js.src='ort.wasm.min.js';js.onload=resolve;js.onerror=reject;document.head.append(js);
    });
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
    const session=await ort.InferenceSession.create('u2netp.onnx',{executionProviders:['wasm']});
    try{
      const img=await imageFrom(pic);
      const side=320,n=side**2;
      const canvas=document.createElement('canvas');canvas.width=canvas.height=side;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(img,0,0,side,side);
      const pixels=ctx.getImageData(0,0,side,side),data=new Float32Array(3*n);
      for(let k=0;k<3;k++)for(let i=0;i<n;i++)data[k*n+i]=(pixels.data[i*4+k]/255-[.485,.456,.406][k])/[.229,.224,.225][k];
      const output=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,side,side])});
      const mask=output[session.outputNames[0]].data;
      let min=Infinity,max=-Infinity;
      for(const p of mask){min=Math.min(p,min);max=Math.max(p,max)}
      if(max-min<.1)throw Error('no foreground');
      for(let i=0;i<n;i++)pixels.data[i*4+3]=255*((mask[i]-min)/(max-min)*1.12-.06);
      ctx.putImageData(pixels,0,0);
      const out=document.createElement('canvas');out.width=img.width;out.height=img.height;
      const g=out.getContext('2d');g.drawImage(img,0,0);g.globalCompositeOperation='destination-in';g.drawImage(canvas,0,0,img.width,img.height);
      const result=out.toDataURL('image/webp',.88);
      sheet('抠图预览',`<div class="tc"><img src="${result}" style="max-width:100%;max-height:50vh" alt="抠图预览"></div><div class="flex gap mt">${btn('dismiss','取消','','soft grow')}${btn('confirm','使用图片','','primary grow')}</div>`,()=>{iconChoice=result;showIcons()});
    }finally{await session.release()}
  }catch(e){console.warn(e);dismiss();toast('抠图失败，请尝试主体清晰的照片或更新系统 WebView',true)}
  finally{busy=false}
}
function imageFrom(url){
  return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url});
}
async function loadPhoto(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await imageFrom(url);startCrop(img);
  }catch(e){toast('无法打开图片，请更换照片')}
  finally{URL.revokeObjectURL(url)}
}


async function action(key,v,button){
  if(controls[key])return controls[key](v,button);
  const a=item(current().id);
  switch(key){
    case 'tab':return tab(v,true);
    case 'dismiss':return dismiss();
    case 'back':return back();
    case 'confirm':case 'choose':{
      const cb=dialog;dismiss();return cb(+v);
    }
    case 'answer':{
      const val=$('#answer').value.trim();if(!val)return toast('请填写内容');
      const cb=dialog;dismiss();return cb(val);
    }
    case 'add':return edit(null,v);
    case 'item':
      if(selected){if(selected.has(v))selected.delete(v);else selected.add(v);return render()}
      return go('detail',v);
    case 'hide':return pref('hide',!prefs().hide);
    case 'category':return changeCategory(v);
    case 'status':statusFilter=statusFilter===+v?-1:+v;selected=null;render();return animateIn($('.feed'),0,5);

    case 'filter':return filters();
    case 'applyFilter':{
      const f={};
      for(const k of ['mode','tag','min','max','from','to'])f[k]=$('#f-'+k).value;
      if((f.min&&f.max&&+f.min>+f.max)||(f.from&&f.to&&f.from>f.to))return toast('请检查筛选范围');
      f.expiring=$('#f-expiring').checked;filter=f;selected=null;dismiss();return render();
    }
    case 'resetFilter':dismiss();selected=null;category='全部';statusFilter=-1;filter={};return render();

    case 'selectAll':selected=selected.size===filtered().length?new Set():new Set(filtered().map(a=>a.id));return render();
    case 'batchCat':case 'batchStatus':case 'deleteSelected':{
      if(!selected.size)return toast('请先选择物品');
      const ids=[...selected];
      if(key==='deleteSelected')return remove(ids);
      if(key==='batchCat')return choose('批量修改分类',db.cats,'',cat=>changeItems(ids,a=>a.cat=cat,'分类已更新'));
      choose('批量修改状态',statuses,'',s=>{
        const status=statuses.indexOf(s);
        const update=sale=>changeItems(ids,a=>Object.assign(a,{status,ended:status?today():'',sale}),'状态已更新');
        if(status===2)textSheet('每件物品的卖出价格','',sale=>/^\d{1,10}(\.\d{1,2})?$/.test(sale)?update(sale):toast('请填写有效价格'),13);
        else confirmBox('批量修改状态',`将 ${ids.length} 件物品设为「${s}」，并清除原卖出价格。`, '确定',()=>update(''),false);
      });return;
    }
    case 'search':search='';go('search');$('#query').focus();return;
    case 'edit':return edit(a);
    case 'duplicate':return edit(a,a.kind,true);
    case 'delete':return remove([a.id]);
    case 'pin':return changeItems([a.id],x=>x.pinned=!x.pinned,a.pinned?'已取消置顶':'已置顶');

    case 'recordNow':return editRecord(v,true);
    case 'fulfill':edit(a);draft.kind='资产';if(!draft.uses.length&&!draft.income.length){draft.date=today();draft.extras.forEach(v=>v.date=draft.date)}return render();
    case 'sell':case 'retire':edit(a);draft.status=key==='sell'?2:1;draft.ended=today();render();$('[data-calendar="ended"]').scrollIntoView({block:'center'});return;
    case 'resume':return confirmBox('恢复服役？','将清除结束日期和卖出价格。','恢复',()=>changeItems([a.id],x=>Object.assign(x,{status:0,ended:'',sale:''}),'已恢复服役'),false);
    case 'icon':return iconsSheet();
    case 'setIcon':iconChoice=v;return showIcons();
    case 'camera':case 'gallery':return $('#'+key).click();
    case 'cutout':return cutout();
    case 'save':return save();
    case 'kind':case 'mode':case 'unit':case 'goal':
      if(key==='goal'&&draft.goal!==v)draft.target='';
      draft[key]=v;return render();
    case 'before':return choose('提醒时间',['到期当天','提前 1 天','提前 3 天','提前 7 天','提前 14 天','提前 30 天'],null,str=>{draft.before=+str.split(' ')[1]||0;render()});
    case 'clearExpiry':draft.expires='';draft.remind=false;return render();
    case 'record':return editRecord(v);
    case 'saveRecord':return dialog(v==='delete');
    case 'pickCat':return pickOption('cats');
    case 'pickTag':return pickOption('tags');
    case 'pickOption':{
      const name=db[pickingKey][v];
      if(pickingKey==='cats'){draft.cat=name;dismiss()}
      else{draft.tags=draft.tags.includes(name)?draft.tags.filter(t=>t!==name):[...draft.tags,name];pickOption('tags')}
      return render();
    }
    case 'manage':return go('manage',v);
    case 'newOption':return updateOption(v,null);
    case 'rename':return updateOption(current().id,+v);
    case 'deleteOption':return updateOption(current().id,+v,true);
    case 'move':{
      const next=clone(db),list=next[current().id];
      [list[+v-1],list[v]]=[list[v],list[+v-1]];
      await commit(next);return render();
    }
    case 'insights':insights=!!v;render(true);return animateIn(root.firstElementChild,insights?14:-14);
    case 'range':if(v==='自定义')return rangePicker();range=v;return render();
    case 'setRange':{
      const from=$('#rangeFrom').value,to=$('#rangeTo').value;
      if(!from||!to||from>to||to>today())return toast('请选择有效日期范围');
      customFrom=from;customTo=to;range='自定义';dismiss();return render();
    }
    case 'countMode':countMode=v==='数量';return render();
    case 'groupMode':groupMode=v==='数量';return render();
    case 'goalDone':goalDone=v==='已达成';return render();
    case 'profile':return go('account');
    case 'accountName':return textSheet('修改昵称',prefs().name,v=>pref('name',v));
    case 'accountPhoto':return iconsSheet('avatar');
    case 'setting':return setting(v);
    case 'period':case 'theme':case 'style':return pref(key,v);
    case 'layout':await pref(key,v);return setting('view');
    case 'help':return help();
    case 'export':dismiss();return exportDB(v);
    case 'import':dismiss();importMode=v;return $('#import').click();
    case 'sync':
      dismiss();if(native)return native.pickSync();
      importMode='merge';return $('#import').click();
    case 'licenses':{
      const docs=await Promise.all(['fluent','lucide','onnx','u2net-license','opencc'].map(async f=>`<h3>${f}</h3><pre style="white-space:pre-wrap;word-break:break-word;font-size:11px">${esc(await (await fetch('licenses/'+f+'.txt')).text())}</pre>`));
      return sheet('开源许可',docs.join(''));
    }
  }
}
document.addEventListener('click',e=>{
  if(busy)return;
  if(e.target===overlay){dismiss();return}
  const button=e.target.closest('[data-act]');
  if(!button)return;
  feedback();
  const {act,arg}=button.dataset;
  action(act,arg,button).catch(err=>{console.error(err);toast('操作未完成，请检查输入和存储空间',true)});
});
document.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.field;
  if(k&&el.type!=='checkbox')draft[k]=el.value;
  if(el.id==='query'){search=el.value;$('#results').innerHTML=results();localize($('#results'))}
});
document.addEventListener('change',async e=>{
  const el=e.target,{field,pref:property,security}=el.dataset;
  if(el.type==='file'){
    const file=el.files[0];el.value='';if(!file)return;
    if(el.id==='import'){
      if(file.size>128*1024*1024)return toast('文件过大，请使用小于 128 MB 的备份');
      try{readData(await file.text(),importMode)}catch(e){toast('无法读取文件')}
    }else await loadPhoto(file);
    return;
  }
  if(security){native.security(security,el.checked);dismiss();return}
  if(property)return pref(property,el.checked);
  if(field){
    if(el.type==='checkbox'){
      if(field.startsWith('status')){draft.status=el.checked?+field.slice(-1):0;draft.ended=draft.status?today():''}
      else draft[field]=el.checked;
      render();
    }else{
      draft[field]=el.value;
      if(el.type==='date'||el.closest('.calendarRow'))render();
    }
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!busy)back();
  if(e.key==='Enter'&&e.target.id==='answer')action('answer','');
});
matchMedia('(prefers-color-scheme: dark)').addListener(configure);
function refreshDate(){
  if(openedDay!==today()&&storage&&!busy&&!dialog){
    openedDay=today();if(current().page!=='edit')render();schedule();
  }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate()});
setInterval(refreshDate,60000);
updateInsets();
openDB().then(()=>{
  render();
  try{schedule()}catch(e){toast('请检查提醒权限')}
}).catch(e=>{
  console.error(e);root.innerHTML='<h2 class="mt20">暂时无法打开清单</h2><p class="mt">请检查剩余存储空间和系统 WebView，然后重新打开LongTermism。已有数据不会被覆盖。</p>';
}).finally(()=>{window.firstFrameReady=true;if(native&&native.ready)native.ready()});

