
const assert=require('node:assert/strict'),test=require('node:test'),M=require((process.env.ASSETS||'../app/src/main/assets')+'/model.js');
const sample=(props={})=>({...M.create(),date:'2021-12-25',price:100,name:'校裤',updated:100,...props});
test('inclusive day counts and leap years',()=>{
  const a=sample();
  assert.equal(M.cost(a,a.date).days,1);
  assert.equal(M.cost(a,'2026-12-26').days,1828);
  assert.equal(M.cost(a,'2026-12-26').rate.toFixed(2),'0.05');
  assert.equal(M.cost(sample({price:44.7,date:'2024-02-29'}),'2024-03-01').daily,22.35);
  assert.equal(M.validDate('2023-02-29'),false);
});
test('sales, extras and income apply from their dates',()=>{
  const a=sample({status:2,ended:'2022-01-03',sale:50,extras:[{date:'2021-12-26',amount:20}],income:[{date:'2022-01-01',amount:30}]});
  assert.equal(M.cost(a,a.date).net,100);assert.equal(M.cost(a,'2021-12-26').net,120);
  assert.equal(M.cost(a,'2022-01-01').net,90);
  assert.equal(M.cost(a,'2022-01-03').days,10);
  assert.equal(M.cost(a,'2026-01-01').daily,4);
  assert.equal(M.summary([a],'2021-12-31').amount,120);
  assert.equal(M.summary([a],'2022-01-03').amount,0);
  a.sale=120;assert.equal(M.cost(a,'2023-01-01').daily,-3);
});
test('wish and independent exclusions, counts, frozen retirement',()=>{
  const a=sample({excludeDaily:true}),b=sample({price:'200',status:1,ended:'2021-12-26',excludeTotal:true});
  const s=M.summary([a,b,sample({kind:'心愿'})],'2026-01-01');
  assert.deepEqual(s.counts,[1,1,0]);assert.equal(s.amount,100);assert.equal(s.daily,100);
});
test('usage, custom units, targets and zero count',()=>{
  const a=sample({mode:'按次',goal:'按价格',target:'5'});
  assert.equal(M.cost(a).rate,null);
  a.uses=[{date:a.date,count:'10'}];
  assert.equal(M.cost(a).rate,10);assert.equal(M.cost(a).progress,.5);
  a.mode='自定义';a.span='2';a.unit='周';a.goal='按周期';a.target=2;
  const c=M.cost(a,'2022-01-07');assert.equal(c.rate,100);assert.equal(c.goal,50);assert.equal(c.remaining,14);
  a.goal='自定义';a.basis='4';a.target='20';assert.equal(M.cost(a).goal,5);
});
test('backup validation, decimal inputs, conflict merging & deletion',()=>{
  const a=sample(),d=M.empty();d.items.push(a);
  assert.equal(M.validate(a),'');assert.ok(M.validate({...a,price:'-1'}));
  assert.ok(M.validate({...a,status:1,ended:'2019-10-10'}));
  assert.ok(M.validate({...a,remind:true,expires:''}));
  const copy=M.checkBackup(M.clone(d));copy.items[0].updated=200;copy.items[0].name='修改';
  assert.equal(M.merge(d,copy).items[0].name,'修改');
  d.deleted[a.id]=250;d.items=[];assert.equal(M.merge(d,copy).items.length,0);
  copy.items[0].id='invalid';assert.throws(()=>M.checkBackup(copy));
  assert.throws(()=>M.checkBackup({}));assert.equal(M.total([.1,.2],x=>x),.3);
});

const R=M.supplies;
const entry=p=>({id:M.id(),updated:10,name:'卫生纸',icon:'paper',price:1200,mode:'spread',units:10,start:'2024-02-28',end:'',log:{},...p});
test('Recurring food, one-day overrides, meter, split and purchase totals stay separate',()=>{
 const a=entry({price:2000,mode:'daily',log:{'2024-02-29':0}}),b=entry(),c=entry({price:200,mode:'meter',log:{'2024-02-28':3}}),d=entry({price:501,mode:'once'});
 assert.equal(R.total([a,b,c,d],'2024-02-28'),2681);
 assert.equal(R.total([a,b,c,d],'2024-02-29'),120);
 assert.equal(R.total([a,b,c,d],'2024-03-01'),2120);
 assert.equal(R.total([a,b,c,d],'2024-03-09'),2000);
 assert.equal(R.total([a,b,c,d],'2024-02-27'),0);
 assert.equal(R.stats([a,b,c,d],'2024-02-29').average,1400.5);
 assert.equal(R.stats([a,b,c,d],'2024-03-01').days,1);
 assert.equal(R.stats([d],'2024-02-29').days,2);
 assert.equal(R.total([{...a,end:a.start}],'2024-03-01'),0);
 for(const units of [1,3,6,365,9999]){
   const x=entry({price:1000,units});
   assert.equal(Array.from({length:units},(_,i)=>R.cents(x,M.shift(x.start,i))).reduce((a,b)=>a+b,0),1000);
 }
});
test('Supply backup handles old data, invalid records, merge and deletion',()=>{
 const old=M.empty();delete old.supplies;
 assert.deepEqual(M.checkBackup(old).supplies,[]);
 const a=entry(),d=M.empty();d.supplies=[a];
 assert.equal(M.checkBackup(M.merge(old,d)).supplies[0].price,1200);
 assert.throws(()=>M.checkBackup({...d,supplies:[{...a,units:0}]}));
 assert.throws(()=>M.checkBackup({...d,supplies:[{...a,log:{'invalid':1}}]}));
 old.deleted[a.id]=a.updated+1;assert.equal(M.merge(old,d).supplies.length,0);
});

test('Split through today reallocates the same price, then freezes on the last day',()=>{
  const r=entry({start:'2026-11-21',price:3390,units:36,elapsed:true});
  assert.equal(R.period(r,'2026-12-26'),36);
  assert.equal(R.period(r,'2026-12-27'),37);
  assert.equal(R.cents(r,'2026-12-26','2026-12-26'),94);
  assert.equal(R.cents(r,'2026-12-27','2026-12-27'),92);
  for(const n of [1,2,7,30,36,37,60,365,500]){
    const asOf=M.shift(r.start,n-1);
    assert.equal(R.period(r,asOf),n);
    assert(!R.applies(r,M.shift(r.start,-1),asOf));
    assert(!R.applies(r,M.shift(asOf,1),asOf));
    const days=Array.from({length:n},(_,i)=>M.shift(r.start,i));
    assert.equal(days.reduce((s,d)=>s+R.cents(r,d,asOf),0),r.price);
    assert.equal(R.stats([r],asOf,asOf).total,days.filter(d=>d.slice(0,7)===asOf.slice(0,7)).reduce((s,d)=>s+R.cents(r,d,asOf),0));
  }
  const finished={...r,elapsed:false,units:R.period(r,'2026-12-27')};
  assert.equal(R.cents(finished,'2026-12-27','2027-01-28'),92);
  assert.equal(R.total([finished],'2026-12-28','2027-01-28'),0);
  assert.equal(R.period(finished,'2027-01-28'),37);
  assert.equal(R.period({...r,start:'2024-02-28'},'2024-03-01'),3);
  assert.equal(M.checkBackup({...M.empty(),supplies:[r]}).supplies[0].elapsed,true);
  assert(!R.valid({...r,elapsed:'yes'}));
  assert(!R.valid({...r,mode:'once'}));
});

test('invalid sort metadata cannot break the restored home page',()=>{
  for(const order of [{},'cost',[1],[10,1],[0,0],[3,2],[null,1]]){
    const db=M.empty();db.prefs.order=order;
    assert.throws(()=>M.checkBackup(db));
  }
  const db=M.empty();db.prefs.order=[0,-1];assert.deepEqual(M.checkBackup(db),db);
});
test('report points agree with individual item costs at every date',()=>{
 const items=Array.from({length:48},(_,i)=>sample({
   price:1.25+i,date:M.shift('2024-01-01',i),status:i%3,sale:13.04,ended:i%3?'2024-02-29':'',
   kind:i%11?'资产':'心愿',excludeDaily:i%5===0,excludeTotal:i%7===0,
   income:[{date:'2024-02-28',amount:'0.06'}],extras:[{date:'2024-02-25',amount:'34.97'}]
 }));
 for(let i=-1;i<=70;i++){
   const d=M.shift('2024-01-01',i);
   const rows=items.filter(a=>a.kind==='资产'&&a.date<=d).map(a=>({a,c:M.cost(a,d),s:a.ended&&a.ended<=d?a.status:0}));
   const groups=M.statuses.map((_,k)=>rows.filter(r=>r.s===k));
   const amount=rs=>M.total(rs.filter(r=>!r.a.excludeTotal),r=>r.c.invested);
   assert.deepEqual(M.summary(items,d),{count:rows.length,counts:groups.map(g=>g.length),
    amount:amount(rows.filter(r=>r.s!==2)),amounts:groups.map(amount),
    daily:M.sum(rows.filter(r=>!r.a.excludeDaily),r=>r.c.daily)});
 }
});
