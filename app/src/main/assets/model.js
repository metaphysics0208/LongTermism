'use strict';
const Model = (() => {
  const statuses = ['服役中', '已退役', '已卖出'];
  const symbols = {CNY:'¥', HKD:'HK$', TWD:'NT$', USD:'$', EUR:'€', GBP:'£', JPY:'¥', KRW:'₩', SGD:'S$', AUD:'A$', CAD:'C$', MYR:'RM', THB:'฿', INR:'₹'};
  const defaults = {name:'我的清单',avatar:'',currency:'CNY',digits:2,group:false,period:'天数',theme:'深色',
    style:'默认',layout:'列表',language:'简体中文',showStatus:true,showPrice:true,showGoal:true,sort:'最新添加',hide:false};
  const pad=n=>String(n).padStart(2,'0');
  const today=()=>{const d=new Date();return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')};
  const day=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000);
  const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
  const shift=(s,n)=>iso(day(s)+n);
  const validDate=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(day(s))&&iso(day(s))===s;
  const sum=(list,fn)=>list.reduce((n,a)=>n+fn(a),0);
  const cents=n=>Math.round((Number(n)+Number.EPSILON)*100);
  const total=(list,fn)=>sum(list,a=>cents(fn(a)))/100;
  const id=()=>Date.now().toString(36)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-');
  const clone=x=>JSON.parse(JSON.stringify(x));
  const empty=()=>({version:1,cats:['未分类'],tags:[],prefs:{...defaults},items:[],supplies:[],deleted:{},modified:0});
  function create(kind='资产'){
    return {id:id(),created:Date.now(),updated:0,name:'',price:'',kind,date:today(),cat:'未分类',tags:[],icon:'',
      status:0,ended:'',sale:'',mode:'按天',unit:'月',span:1,uses:[],goal:'不设定',target:'',basis:1,
      income:[],extras:[],pinned:false,excludeTotal:false,excludeDaily:false,expires:'',remind:false,before:1,note:'',estimate:''};
  }
  function cost(a,through=today()){
    const closed=a.status>0 && a.ended && a.ended<=through;
    const end=closed?a.ended:through;
    const days=Math.max(1,day(end)-day(a.date)+1);
    const history=list=>list.filter(v=>v.date<=through);
    const count=sum(history(a.uses),u=>Number(u.count));
    const extra=total(history(a.extras),v=>v.amount);
    const income=total(history(a.income),v=>v.amount);
    const sale=closed && a.status===2?Number(a.sale):0;
    const invested=(cents(a.price)+cents(extra))/100;
    const net=(cents(invested)-cents(income)-cents(sale))/100;
    const byUse=a.mode==='按次',custom=a.mode==='自定义';
    const period=custom?Number(a.span)*({天:1,周:7,月:30,年:365}[a.unit]):1;
    const unit=byUse?'次':custom?(a.span>1?a.span:'')+a.unit:'天';
    const divisor=byUse?count:days/period;
    const daily=net/days,rate=divisor?net/divisor:null;
    let goal=0,required=0;
    if(a.goal!=='不设定' && Number(a.target)>0){
      if(a.goal==='按周期'){
        required=Math.ceil(Number(a.target)*(byUse?1:period));
        goal=invested/Number(a.target);
        if(invested)required=Math.ceil(required*Math.max(0,net)/invested);
      }else{
        goal=Number(a.target)/(a.goal==='自定义'?Number(a.basis):1);
        required=Math.max(0,Math.ceil((net*(byUse?1:period))/goal-1e-8));
      }
    }
    const progress=a.goal==='不设定'?null:required?Math.min(1,(byUse?count:days)/required):1;
    const remaining=Math.max(0,required-(byUse?count:days));
    return {days,count,extra,income,invested,net,daily,rate,unit,goal,progress,remaining,
      value:a.status===2&&closed?sale:a.estimate!==''?Number(a.estimate):invested,
      due:required>0&&!byUse&&required<2900000?shift(a.date,required-1):''};
  }
  function summary(list,when=today()){
    // Charts sample many dates. Accumulate in cents, without building goal,
    // usage and resale details for every item at every point.
    const counts=[0,0,0],amounts=[0,0,0];
    let count=0,amount=0,daily=0;
    for(const a of list){
      if(a.kind!=='资产'||a.date>when)continue;
      const status=a.ended&&a.ended<=when?a.status:0;
      count++;counts[status]++;
      let paid=cents(a.price);
      for(const v of a.extras)if(v.date<=when)paid+=cents(v.amount);
      if(!a.excludeTotal){
        amounts[status]+=paid;
        if(status!==2)amount+=paid;
      }
      if(!a.excludeDaily){
        let net=paid-(status===2?cents(a.sale):0);
        for(const v of a.income)if(v.date<=when)net-=cents(v.amount);
        daily+=(net/100)/Math.max(1,day(status?a.ended:when)-day(a.date)+1);
      }
    }
    return {count,counts,amounts:amounts.map(n=>n/100),amount:amount/100,daily};
  }
  function validate(a,now=today()){
    const money=n=>n!=='' && /^\d{1,10}(\.\d{0,2})?$/.test(String(n));
    const posInt=n=>/^\d{1,6}$/.test(String(n)) && +n>0;
    if(typeof a.name!=='string'||!a.name.trim()||a.name.length>80)return '请填写名称';
    if(!money(a.price))return '请输入有效价格，最多两位小数';
    if(!validDate(a.date)||a.date>now)return '购买日期不能晚于今天';
    if(a.status&&(!validDate(a.ended)||a.ended<a.date||a.ended>now))return '结束日期须在购买日和今天之间';
    if(a.status===2&&!money(a.sale))return '请填写卖出价格';
    if(a.estimate!==''&&!money(a.estimate))return '请检查当前估值';
    if(a.expires&&(!validDate(a.expires)||a.expires<a.date))return '到期时间不能早于购买日期';
    if(a.remind&&!a.expires)return '请先设置到期时间';
    if(![0,1,3,7,14,30].includes(+a.before))return '请检查提醒时间';
    if(a.mode==='自定义'&&!posInt(a.span))return '请填写有效的计算周期';
    if(a.goal!=='不设定'&&(!(Number(a.target)>0)||!(a.goal==='按周期'?posInt(a.target):money(a.target))))return '请填写有效的目标值';
    if(a.goal==='自定义'&&!posInt(a.basis))return '请填写目标的计算单位数';
    for(const key of ['income','extras','uses']){
      for(const v of a[key]){
        if(!validDate(v.date)||v.date<a.date||v.date>(a.status?a.ended:now))return '记录日期须在服役期间内';
        if(key==='uses'?!posInt(v.count):!money(v.amount))return '请检查记录数值';
      }
    }
    return '';
  }

  // Prices and overrides are integer minor units. A package is split by
  // differences of cumulative rounded costs so its last cent is accounted for.
  const supplyModes=['once','daily','spread','meter'];
  // An open split uses one common denominator for every day in the
  // history. "units" is the last snapshot for older copies of Mimi.
  function period(r,asOf=today()){
    return r.elapsed?Math.max(1,day(asOf)-day(r.start)+1):r.units;
  }
  function applies(r,date,asOf){
    if(date<r.start||(r.end&&date>r.end))return false;
    if(r.mode==='once')return date===r.start;
    if(r.elapsed)return date<=(asOf||today());
    return r.mode!=='spread'||day(date)-day(r.start)<r.units;
  }
  function supplyCents(r,date,asOf){
    if(!applies(r,date,asOf))return 0;
    const v=r.log[date];
    if(r.mode==='meter')return Math.round(r.price*(v||0)/r.units);
    if(r.mode==='daily'&&v!==undefined)return v;
    if(r.mode==='spread'){
      const i=day(date)-day(r.start),n=r.elapsed?period(r,asOf):r.units;
      return Math.round((i+1)*r.price/n)-Math.round(i*r.price/n);
    }
    return r.price;
  }
  function supplyTotal(rows,date,asOf=today()){
    return rows.reduce((n,r)=>n+supplyCents(r,date,asOf),0);
  }
  function supplyStats(rows,date,asOf=today()){
    let first=date;
    for(const r of rows)if(r.start<first)first=r.start;
    const month=date.slice(0,8)+'01',start=first>month?first:month;
    const days=day(date)-day(start)+1;
    const amounts=Array.from({length:Math.max(7,days)},(_,i)=>{
      const d=shift(date,-i);
      return {date:d,cents:supplyTotal(rows,d,asOf)};
    });
    const total=sum(amounts.slice(0,days),v=>v.cents);
    return {today:amounts[0].cents,days,total,average:total/days,week:amounts.slice(0,7).reverse()};
  }
  function validSupply(r){
    const natural=(v,limit)=>Number.isSafeInteger(v)&&v>=0&&v<=limit;
    return r&&supplyModes.includes(r.mode)&&typeof r.name==='string'&&r.name.trim()&&r.name.length<=48&&
      ['food','paper','home','other'].includes(r.icon)&&natural(r.price,999999999)&&
      (r.elapsed===undefined||(r.mode==='spread'&&typeof r.elapsed==='boolean'))&&
      natural(r.units,9999)&&r.units>0&&validDate(r.start)&&r.start>='1900-01-01'&&
      (r.end===''||(['daily','meter'].includes(r.mode)&&validDate(r.end)&&r.end>=r.start))&&
      r.log&&typeof r.log==='object'&&!Array.isArray(r.log)&&
      Object.entries(r.log).every(([d,v])=>validDate(d)&&applies(r,d)&&
        (r.mode==='meter'?natural(v,9999):r.mode==='daily'&&natural(v,999999999)));
  }
  const supplies={period,applies,cents:supplyCents,total:supplyTotal,stats:supplyStats,valid:validSupply};

  function checkBackup(db){
    const str=(v,max=80)=>typeof v==='string'&&v.length<=max;
    const list=x=>Array.isArray(x)&&x.every(v=>str(v)&&v.trim());
    const uid=s=>typeof s==='string'&&/^[a-z0-9]+-\d+-\d+$/.test(s);
    const bad=()=>{throw Error('备份格式不正确或数据不完整')};
    if(!db||db.version!==1||!list(db.cats)||!db.cats.includes('未分类')||!list(db.tags)||!Array.isArray(db.items)||!db.prefs||
      !db.deleted||typeof db.deleted!=='object'||!Object.keys(db.deleted).every(k=>uid(k)&&Number.isSafeInteger(db.deleted[k]))||
      !Number.isSafeInteger(db.modified))bad();
    const p=db.prefs;
    for(const k of Object.keys(defaults))if(typeof p[k]!==typeof defaults[k])bad();
    if(!Object.hasOwnProperty.call(symbols,p.currency)||![0,1,2,3,4].includes(p.digits)||!str(p.name)||!str(p.avatar,1800000))bad();
    if(p.order!==undefined&&(!Array.isArray(p.order)||p.order.length!==2||
        !Number.isInteger(p.order[0])||p.order[0]<0||p.order[0]>9||![1,-1].includes(p.order[1])))bad();
    const seen=new Set();
    for(const a of db.items){
      if(!uid(a.id)||seen.has(a.id)||!Number.isSafeInteger(a.updated)||!Number.isSafeInteger(a.created)||
        (a.photos!==undefined&&(!Array.isArray(a.photos)||a.photos.length>9||a.photos.some(p=>!str(p,1800000)||!/^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(p))))||!str(a.note,200)||!str(a.icon,1800000)||!list(a.tags)||!db.cats.includes(a.cat)||
        ![0,1,2].includes(a.status)||!['资产','心愿'].includes(a.kind)||!['按天','按次','自定义'].includes(a.mode)||
        !['不设定','按价格','按周期','自定义'].includes(a.goal)||!['天','周','月','年'].includes(a.unit)||
        ['uses','income','extras'].some(k=>!Array.isArray(a[k])||a[k].some(v=>!str(v.name||'')))||
        ['pinned','excludeTotal','excludeDaily','remind'].some(k=>typeof a[k]!=='boolean')||validate(a))bad();
      seen.add(a.id);
    }
    if(db.supplies===undefined)db.supplies=[];
    if(!Array.isArray(db.supplies))bad();
    for(const r of db.supplies){
      if(!validSupply(r)||!uid(r.id)||seen.has(r.id)||!Number.isSafeInteger(r.updated))bad();
      seen.add(r.id);
    }
    return db;
  }
  // Merge by stable item id. Tombstones keep deleted items from reappearing offline.
  function merge(local,other){
    const out=clone(local);

    Object.entries(other.deleted).forEach(([id,t])=>out.deleted[id]=Math.max(out.deleted[id]||0,t));
    for(const key of ['items','supplies']){
      const rows=new Map((out[key]||[]).map(a=>[a.id,a]));
      for(const a of other[key]||[])if(!rows.has(a.id)||a.updated>rows.get(a.id).updated)rows.set(a.id,a);
      out[key]=[...rows.values()].filter(a=>a.updated>(out.deleted[a.id]||0));
    }
    for(const k of ['cats','tags'])out[k]=[...new Set([...local[k],...other[k]])];
    return out;
  }
  return {supplies,create,statuses,symbols,defaults,empty,clone,id,today,validDate,day,iso,shift,sum,total,cost,summary,validate,checkBackup,merge};
})();
if(typeof module!=='undefined')module.exports=Model;
