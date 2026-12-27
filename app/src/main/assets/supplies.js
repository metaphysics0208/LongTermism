
'use strict';
// Stored independently from assets, under the same IndexedDB transaction.
let supplyDay='',showPast=false;
const supplyTypes={once:'单次支出',daily:'每天固定',spread:'按天分摊',meter:'按次使用'};
const supplyIcons={food:'1f35c',paper:'1f9fb',home:'1f9f4',other:'1f6d2'};
const supplyIcon=k=>picture('3d:'+supplyIcons[k]);
const supplyMoney=n=>money(n/100);
const supplyById=id=>db.supplies.find(r=>r.id===id);
const currentSupplyDate=()=>supplyDay||today();
const sCount=(r,d)=>r.log[d]||0;
function supplyShortcut(){
  const n=Model.supplies.total(db.supplies,today());
  return `<button ${act('supplies')} class="supplyShortcut">${svg('ShoppingBag',17)}<b>日均消耗品</b><span class="grow"></span>${db.supplies.length?`<span class="mute">今天</span>${supplyMoney(n)}${arr()}`:svg('CirclePlus',19)}</button>`;
}
controls.supplies=()=>{supplyDay='';showPast=false;go('supplies')};
function supplyPage(){
  const d=currentSupplyDate(),isToday=d===today(),rows=db.supplies,model=Model.supplies;
  const now=model.stats(rows,d),peak=Math.max(1,...now.week.map(v=>v.cents));
  const list=rows.filter(r=>model.applies(r,d));
  const hidden=rows.filter(r=>!model.applies(r,d));
  const bars=now.week.map(({date,cents})=>`<button class="${date===d?'on':''}" ${act('sDay',date)} aria-label="${date} ${esc(moneyText(cents/100))}"><span><i style="height:${Math.max(3,cents/peak*100)}%"></i></span>${date.slice(5).replace('-','/')}</button>`).join('');
  const entry=r=>{
    const meter=r.mode==='meter',split=r.mode==='spread',fixed=r.mode==='daily';
    const v=model.cents(r,d),n=sCount(r,d);
    const label=r.elapsed?`按已用天数 · ${model.period(r)} 天`:split?`${supplyTypes.spread} · ${day(d)-day(r.start)+1}/${r.units} 天`:
      meter?`${supplyTypes.meter} · ${n} 次`:fixed&&r.log[d]!==undefined?'当日已调整':supplyTypes[r.mode];
    return `<article class="sEntry">
      <button ${act('sEdit',r.id)} class="sMain">${supplyIcon(r.icon)}<span class="grow"><strong data-raw>${esc(r.name)}</strong><small>${label}</small></span>${supplyMoney(v)}${arr()}</button>
      ${meter?`<div class="sCounter"><span>${supplyMoney(r.price)} / ${r.units} 次</span><div>${tool('sMinus','减少一次','Minus',r.id,16,'round')}${btn('sCount',String(n),r.id,'counterValue')}${tool('sPlus','使用一次','Plus',r.id,18,'round invert')}</div></div>`:''}
      ${fixed?`<button ${act('sAdjust',r.id)} class="dayAdjust">仅改当天</button>`:''}</article>`;
  };
  return `<div class="spending">${subheader('日均消耗品',tool('sAdd','添加消耗品','Plus','',21,'round invert'))}
    <div class="sDate">${tool('sPrev','前一天','ChevronLeft')}<button ${act('sPick')} class="center gap">${svg('CalendarDays',16)}${d}${isToday?' · 今天':''}${svg('ChevronDown',14)}</button><button ${act('sNext')} class="tool" ${isToday?'disabled':''} aria-label="后一天">${svg('ChevronRight',18)}</button></div>
    ${isToday?'':`<div class="tc">${btn('sDay','回到今天',today(),'dayAdjust')}</div>`}
    <section class="sOverview">
      <div class="dim">${isToday?'今日消耗':'当日消耗'}</div><div class="sAmount">${supplyMoney(now.today)}</div>
      <div class="between"><div><span class="mute">本月日均</span> ${supplyMoney(now.average)}</div><div><span class="mute">本月累计</span> ${supplyMoney(now.total)}</div></div>
      <div class="weekBars">${bars}</div>
      ${rows.length?`<div class="sNote">${translate('月初或首条记录至所选日')} · ${now.days} 天</div>`:''}
    </section>
    <div class="between sHeading"><h2>消耗明细</h2>${btn('sAdd','记一笔','','primary smallbtn','Plus')}</div>
    <div class="sTemplates">${btn('sAdd','餐费','food','chip')}${btn('sAdd','卫生纸','paper','chip')}${btn('sAdd','日用品','home','chip')}</div>
    ${list.length?list.map(entry).join(''):`<div class="sBlank">${supplyIcon('other')}<h3>这一天还没有记录</h3><p class="hint">可以记一顿饭，也可以把整包纸巾分摊到每天。</p></div>`}
    ${hidden.length?`<button class="sPast between" ${act('sPast')}><span>其他日期的记录</span><span>${hidden.length} ${svg(showPast?'ChevronUp':'ChevronDown',16)}</span></button>`:''}
    ${showPast?hidden.map(r=>`<button class="sMain sHistory" ${act('sDay',r.end||r.start)}>${supplyIcon(r.icon)}<span class="grow"><strong data-raw>${esc(r.name)}</strong><small>${r.start} · ${supplyTypes[r.mode]}</small></span>${arr()}</button>`).join(''):''}
    </div>`;
}
controls.sDay=date=>{
  if(!Model.validDate(date)||date>today()||date<'1900-01-01')return;
  supplyDay=date===today()?'':date;
  showPast=false;render(true);animateIn($('.sAmount'),0,4);
};
controls.sPrev=()=>controls.sDay(shift(currentSupplyDate(),-1));
controls.sNext=()=>controls.sDay(shift(currentSupplyDate(),1));
controls.sPast=()=>{showPast=!showPast;render()};
controls.sPick=()=>{
  const el=document.createElement('input');el.value=currentSupplyDate();el.setAttribute('max',today());
  el.onchange=()=>controls.sDay(el.value);
  showDate(el,document.createElement('button'),'日期');
};
function parsePrice(s){
  if(!/^(?:\d{1,7}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s.trim()))return -1;
  return Math.round(Number(s)*100);
}
const whole=s=>/^[1-9]\d{0,3}$/.test(s);
async function storeSupply(r,message=''){
  if(!Model.supplies.valid(r))return toast('请检查记录数值');
  const edit=!!supplyById(r.id);
  r.updated=Date.now();
  const rows=edit?db.supplies.map(x=>x.id===r.id?r:x):[r,...db.supplies];
  await commit({...db,supplies:rows},message,false);
  dismiss();render();
}
async function setCount(r,n){
  if(!Number.isInteger(n)||n<0||n>9999)return toast('请检查记录数值');
  const date=currentSupplyDate(),log={...r.log};
  if(n===0)delete log[date];else log[date]=n;
  await storeSupply({...r,log});
  animateIn($('.sAmount'),0,4);
}
controls.sPlus=id=>setCount(supplyById(id),sCount(supplyById(id),currentSupplyDate())+1);
controls.sMinus=id=>{
  const r=supplyById(id),n=sCount(r,currentSupplyDate());
  if(n)return setCount(r,n-1);
};
controls.sCount=id=>adjustOneDay(supplyById(id),true);
controls.sAdjust=id=>adjustOneDay(supplyById(id),false);
function adjustOneDay(r,meter){
  const d=currentSupplyDate(),v=meter?sCount(r,d):Model.supplies.cents(r,d)/100;
  sheet(meter?'使用次数':'仅改当天',`<p class="hint mb">${d} · <span data-raw>${esc(r.name)}</span></p>
    <input id="oneDay" class="field" value="${v}" inputmode="${meter?'numeric':'decimal'}">
    <div class="flex gap mt">${meter?'':btn('sDefault','恢复默认',r.id,'soft grow')}${btn('sApply','确定',r.id,'primary grow')}</div>`);
  $('#oneDay').focus();$('#oneDay').select();
}
controls.sApply=id=>{
  const r=supplyById(id),v=$('#oneDay').value.trim();
  if(r.mode==='meter')return /^\d{1,4}$/.test(v)?setCount(r,+v):toast('请检查记录数值');
  const n=parsePrice(v);
  if(n<0)return toast('请检查记录数值');
  return storeSupply({...r,log:{...r.log,[currentSupplyDate()]:n}},'已更新');
};
controls.sDefault=id=>{
  const r=supplyById(id),log={...r.log};delete log[currentSupplyDate()];
  return storeSupply({...r,log},'已更新');
};
let supplyForm;
controls.sAdd=k=>{
  const templates={food:['餐费','daily'],paper:['卫生纸','spread'],home:['日用品','once']};
  const [name,mode]=templates[k]||['','once'];
  supplyForm={name:translate(name),mode,icon:k||'other',start:currentSupplyDate(),amount:'',units:mode==='spread'?'':'1',count:'1'};
  supplyEditor();
};
controls.sEdit=id=>{
  const r=supplyById(id);
  supplyForm={...r,amount:String(r.price/100),units:String(Model.supplies.period(r)),count:String(sCount(r,currentSupplyDate()))};
  supplyEditor();
};
// Keep adjustments and usage counts attached to their original calendar days.
function latestSupplyStart(f){
  return Object.keys(f.log||{}).reduce((d,v)=>v<d?v:d, f.end&&f.end<today()?f.end:today());
}
function supplyEditor(){
  const latest=latestSupplyStart(supplyForm);
  if($('#toast').className==='show')$('#toast').className='';
  const f=supplyForm,meter=f.mode==='meter',spread=f.mode==='spread',daily=f.mode==='daily',old=!!f.id;
  const field=(key,title,mode,placeholder='')=>row('',title,`<input id="sp-${key}" maxlength="${mode==='text'?48:mode==='numeric'?4:10}" inputmode="${mode}" value="${esc(f[key])}" placeholder="${esc(placeholder)}">`);
  const types=Object.entries(supplyTypes).map(([key,label])=>btn('sType',label,key,key===f.mode?'on':'')).join('');
  const note=f.elapsed?'总价均摊到今天，每天重算。用完时选最后一天，点「当天用完」。':{once:'只计入所选日期。',daily:'从开始日期起每天计入，可单独调整某天。',spread:'总价分摊到指定天数，最后一天后自动停止。',meter:'总价除以可用次数，再乘当天用量。按次定价时，可用次数填 1。'}[f.mode];
  sheet(old?'编辑消耗品':'添加消耗品',`<div class="sEditor">
    ${old?`<div class="hint">${supplyTypes[f.mode]}</div>`:`<div class="seg sTypes">${types}</div>`}
    <label class="sName"><span>名称</span><textarea rows="1" id="sp-name" maxlength="48" placeholder="请输入名称">${esc(f.name)}</textarea></label>
    ${field('amount',daily?'每日金额':spread||meter?'总价':'金额','decimal','0.00')}
    ${spread?seg('sPeriod',['指定天数','按已用天数'],f.elapsed?'按已用天数':'指定天数','sTypes mt'):''}
    ${(spread&&!f.elapsed)||meter?field('units',meter?'可用次数':'分摊天数','numeric',meter?'1':'10'):''}
    ${meter&&!old?field('count','当日次数','numeric','0'):''}
    <div class="startRow">${row('CalendarDays',f.mode==='once'?'日期':'开始日期',`<input type="date" id="sp-start" value="${esc(f.start)}" min="1900-01-01" max="${latest}">`)}</div>
    ${latest<today()?`<p class="sLimit">开始日期最晚可选 ${latest}</p>`:''}
    <div id="sEstimate" class="between"></div>
    <p class="hint mt">${note}</p>
    ${old&&f.mode!=='once'?'<p class="hint mt">修改单价会更新历史费用。要保留旧价，请结束此项再新增。</p>':''}
    ${btn('sSave','保存','','primary block mt')}
    ${old&&f.elapsed&&supplyById(f.id).elapsed?`<div class="between mt"><span class="mute">${currentSupplyDate()}</span>${btn('sEndElapsed','当天用完','','soft') }</div>`:''}
    ${old?`<div class="flex gap mt">${btn('sDelete','删除',f.id,'soft grow danger')}${meter||daily?btn('sFinish',f.end?'恢复每日记录':'当天后停止',f.id,'soft grow'):''}</div>`:''}
  </div>`);
  const name=$('#sp-name');
  const fitName=()=>{
    name.style.height='auto';
    name.style.height=name.scrollHeight+'px';
  };
  fitName();
  name.addEventListener('input',fitName);
  for(const k of ['name','amount','units','start','count']){
    const el=$('#sp-'+k);
    if(el)el.addEventListener(k==='start'?'change':'input',()=>{
      f[k]=k==='name'?el.value.replace(/[\r\n]+/g,' '):el.value;
      if(el.value!==f[k])el.value=f[k];
      estimateSupply();
    });
  }
  estimateSupply();
}
controls.sType=key=>{
  const f=supplyForm;
  if(f.id||key===f.mode)return;
  f.elapsed=false;f.mode=key;f.units=key==='meter'?'1':'';
  supplyEditor();
};
controls.sPeriod=choice=>{
  const f=supplyForm;
  if(f.mode!=='spread')return;
  f.elapsed=choice==='按已用天数';
  supplyEditor();
};
controls.sEndElapsed=()=>{
  const f=supplyForm;
  if(!f.elapsed||!supplyById(f.id).elapsed)return;
  const last=currentSupplyDate();
  if(last<f.start||last>today())return toast('请检查记录数值');
  const n=Model.supplies.period(f,last);
  if(!whole(String(n)))return toast('请检查记录数值');
  if(!f.name.trim()||parsePrice(f.amount)<0)return toast('请检查记录数值');
  f.elapsed=false;f.units=String(n);
  return controls.sSave();
};
function estimateSupply(){
  const f=supplyForm,price=parsePrice(f.amount),el=$('#sEstimate');
  const n=f.elapsed?Model.supplies.period(f):f.mode==='meter'||f.mode==='spread'?+f.units:1;
  const finish=$('[data-act=sEndElapsed]');
  if(finish)finish.parentElement.hidden=f.start>currentSupplyDate();
  const count=f.mode==='meter'?+f.count:1;
  if(price<0||!whole(String(n))||!Number.isInteger(count)||count<0){el.innerHTML='';return}
  const label=f.mode==='spread'?'平均每天':f.mode==='daily'?'每日金额':'当日消耗';
  const until=f.mode==='spread'&&!f.elapsed&&Model.validDate(f.start)?
    `<div class="splitPeriod">${translate('分摊至')} ${shift(f.start,n-1)}</div>`:'';
  el.innerHTML=`<div>${translate(label)}${f.elapsed?' · '+n+' '+translate('天'):''}${until}</div>${supplyMoney(price*count/n)}`;
}
controls.sSave=async()=>{
  const f=supplyForm,meter=f.mode==='meter',existing=supplyById(f.id);
  if(!f.name.trim())return toast('请输入名称');
  if(f.elapsed)f.units=String(Model.supplies.period(f));
  if(f.start>latestSupplyStart(f)||f.start<'1900-01-01'||!Model.validDate(f.start)||parsePrice(f.amount)<0||
    ((meter||f.mode==='spread')&&!whole(f.units))||(meter&&!/^\d{1,4}$/.test(f.count)))return toast('请检查记录数值');
  const r={id:f.id||Model.id(),name:f.name.trim(),icon:f.icon,mode:f.mode,start:f.start,end:f.end||'',price:parsePrice(f.amount),
    units:meter||f.mode==='spread'?+f.units:1,log:existing?existing.log:{}};
  if(f.elapsed)r.elapsed=true;
  if(!existing&&meter&&+f.count)r.log[f.start]=+f.count;
  await storeSupply(r,'已保存');
  if(!existing||!Model.supplies.applies(r,currentSupplyDate()))controls.sDay(r.start);
};
controls.sFinish=id=>{
  const r=supplyById(id),end=r.end?'':currentSupplyDate();
  if(end&&Object.keys(r.log).some(d=>d>end))return toast('之后还有记录，请选择更晚的日期');
  return storeSupply({...r,end},'已更新');
};
controls.sDelete=id=>confirmBox('删除消耗品？','该项目的全部历史记录也会删除。','删除',async()=>{
  await commit({...db,supplies:db.supplies.filter(x=>x.id!==id),deleted:{...db.deleted,[id]:Date.now()}},'已删除',false);
  dismiss();render();
});

