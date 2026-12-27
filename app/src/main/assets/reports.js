
'use strict';
function chart(rows,bars=false,quantity=false){
  const crossYear=rows[0].date.slice(0,4)!==rows[rows.length-1].date.slice(0,4);
  const formatDate=d=>d===today()?'今天':crossYear?d.slice(2,7).replace('-','年')+'月':d.slice(5).replace('-','.');
  const W=318,H=140,L=274;
  const values=rows.map(r=>r.v.reduce((a,b)=>a+b,0));
  const high=Math.max(0,...values),low=Math.min(0,...values);
  const base=10**Math.floor(Math.log10((high-low||1)/4));
  const rawStep=([1,1.5,2,2.5,3,4,5,7.5,10].find(n=>n*base>=(high-low||1)/4)||10)*base;
  const step=quantity?Math.ceil(rawStep):rawStep;
  const floor=Math.floor(low/step)*step,top=Math.max(step*4+floor,Math.ceil(high/step)*step);
  const num=v=>!quantity&&prefs().hide?'••':Math.abs(v)>=10000?+(v/10000).toFixed(2)+'万':Math.abs(v)>=1000?+(v/1000).toFixed(2)+'k':+v.toFixed(5);
  const y=v=>H-(v-floor)/(top-floor)*H;
  const x=i=>bars?(i+.5)*L/rows.length:rows.length===1?L/2:i*L/(rows.length-1);
  const ticks=Array.from({length:Math.round((top-floor)/step)+1},(_,i)=>floor+step*i);
  const grid=ticks.map(t=>`<path d="M0 ${y(t)}h${L}" class="dash"/><text x="${L+8}" y="${y(t)+4}">${num(t)}</text>`).join('');
  const dates=rows.map((r,i)=>{
    if(rows.length===1)return `<text x="137" y="160" text-anchor="middle">${formatDate(r.date)}</text>`;
    if(rows.length>(crossYear?5:6)&&i%Math.ceil(rows.length/(crossYear?4:6))!==0&&i!==rows.length-1)return '';
    if(rows.length>5&&i!==rows.length-1&&x(i)>L-46)return '';
    return `<text text-anchor="${i===0?'start':i===rows.length-1?'end':'middle'}" x="${i===0?0:i===rows.length-1?L:x(i)}" y="${H+20}">${formatDate(r.date)}</text>`;
  }).join('');
  let paths='';
  if(bars){
    const width=Math.min(20,L/rows.length*.65);
    paths=rows.map((r,i)=>{
      let offset=0;
      return r.v.map((value,j)=>{
        offset+=value;
        const h=value/(top-floor)*H;
        return h>0?`<rect x="${x(i)-width/2}" width="${width}" y="${y(offset)}" height="${Math.max(.5,h-1)}" rx="${Math.min(3,h/3)}" fill="${colors[j]}"/>`:'';
      }).join('');
    }).join('');
  }else{
    const line=rows.length===1?'M0 '+y(values[0])+'H'+L:values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
    const id='area'+Math.random().toString(36).slice(2);
    paths=`<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".34"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".02"/></linearGradient></defs>
    <path d="${line} L${L} ${y(0)}H0Z" fill="url(#${id})"/><path fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="var(--accent)" stroke-width="3" d="${line}"/>`;
  }
  const labels=rows.map(r=>r.date+'  '+r.v.map(v=>quantity?v+' '+(v===1&&prefs().language==='English'?'item':translate('件')):moneyText(v)).join(' / '));
  return `<figure class="plot" data-labels="${esc(JSON.stringify(labels))}" data-bars="${bars?'1':''}"><output hidden></output><svg class="chart" viewBox="-1 -6 ${W+2} ${H+30}" role="img" aria-label="趋势图">${grid}${paths}${dates}<path class="guide" d="M0 0V140" opacity="0" stroke="currentColor" stroke-dasharray="3 3"/></svg></figure>`;
}
function points(start,end,max,fn){
  const size=Math.max(1,Math.min(end-start+1,max));
  return Array.from({length:size},(_,i)=>{
    const date=iso(start+Math.round((end-start)*i/Math.max(1,size-1)));
    return {date,v:fn(date)};
  });
}
function historyChart(a,c){
  return chart(points(day(a.date),day(a.date)+c.days-1,60,date=>[cost(a,date).daily]));
}
const ranges=['全部','本月','近7天','近30天','近90天','近180天','近一年','自定义'];
let customFrom='',customTo='';
function rangeDates(){
  const t=today();
  return [range==='全部'?assets().reduce((d,a)=>d<a.date?d:a.date,t):range==='本月'?t.slice(0,8)+'01':range==='自定义'?customFrom:shift(t,1-(parseInt(range.slice(1))||365)),range==='自定义'?customTo:t];
}
function rangePicker(){
  sheet('自定义时间',row('','开始日期',`<input type="date" id="rangeFrom" max="${today()}" value="${customFrom||shift(today(),-30)}">`)+row('','结束日期',`<input type="date" id="rangeTo" max="${today()}" value="${customTo||today()}">`)+btn('setRange','确定','','primary block mt'));
}
function reportPage(){
  const [from,to]=rangeDates(),list=assets().filter(a=>a.date<=to);
  const s=summary(list,to);
  const top=`<header class="header"><div class="flex g12"><button ${act('insights','')} class="${insights?'dim':''}"><h1>趋势</h1></button><button ${act('insights','on')} class="${insights?'':'dim'}"><h1>洞悉</h1></button></div></header>`;
  const main=!list.length?blank('暂无资产数据','添加物品后，查看价值变化和成本趋势','添加资产','add','资产'):insights?insightPage(list.filter(a=>a.date>=from),to):trendPage(list,s,from,to);
  return `<div class="report">${top}<div class="strip">${ranges.map(v=>chip('range',v,v===range)).join('')}</div>${range==='自定义'?`<p class="hint mb">${from} — ${to}</p>`:''}${main}</div>`;
}
function trendPage(list,s,from,to){
  const start=day(from),end=day(to);
  const stats=countMode?s.counts:s.amounts,all=sum(stats,x=>x);
  const added=list.filter(a=>a.date>=from&&!a.excludeTotal);
  const sales=list.filter(a=>a.status===2&&a.ended>=from&&a.ended<=to);
  const revenue=total(list,a=>total(a.income.filter(v=>v.date>=from&&v.date<=to),v=>v.amount));
  const snapshots=new Map([[to,s]]);
  const at=d=>{
    if(!snapshots.has(d))snapshots.set(d,summary(list,d));
    return snapshots.get(d);
  };
  const trend=points(start,end,72,d=>[at(d).amount]);
  const stack=points(Math.max(start,end-6),end,7,d=>at(d)[countMode?'counts':'amounts']);
  const bars=points(start,end,12,()=>[0]);let last=from;
  for(const r of bars){
    r.v[0]=total(added.filter(a=>a.date>=last&&a.date<=r.date),a=>cost(a,to).invested);
    last=shift(r.date,1);
  }
  return `<section class="card"><h3>资产总值</h3><div class="pair">${metric('总价值',money(s.amount))}${metric('数量',s.count)}</div>${chart(trend)}</section>
    <section class="card"><div class="between mb"><h3>资产状态</h3>${seg('countMode',['金额','数量'],countMode?'数量':'金额')}</div>
    ${statuses.map((v,i)=>`<div class="line-item"><span class="flex gap">${mark(i)}${v} <span class="mute">${fmt(all?stats[i]/all*100:0,2)}%</span></span><b>${countMode?stats[i]:money(stats[i])}</b></div>`).join('')}
    ${chart(stack,true,countMode)}</section>
    <section class="card"><h3>新增资产</h3><div class="pair">${metric('购入总额',money(total(added,a=>cost(a,to).invested)))}${metric('数量',added.length)}</div>${chart(bars,true)}</section>
    <section class="card"><h3>成本变化</h3><div class="pair">${metric('日均成本',money(s.daily))}${metric('累计收益',money(revenue))}</div>${chart(points(start,end,60,d=>[at(d).daily]))}</section>
    <section class="card"><h3>卖出复盘</h3><div class="pair">${metric('卖出总额',money(total(sales,a=>a.sale)))}${metric('净盈亏',money(total(sales,a=>-cost(a,to).net)))}</div>
      ${sales.map(a=>analysisRow(a,money(-cost(a,to).net))).join('')}</section>`;
}
function analysisRow(a,right,sub=''){
  return `<button class="line-item block left" ${act('item',a.id)}>${picture(a.icon)}<span class="grow trunc"><span data-raw>${esc(a.name)}</span>${sub?`<div class="hint">${sub}</div>`:''}</span><b>${right}</b>${arr()}</button>`;
}

let rankLow=false,expanded=false,discoverOpen=true,ageSets=[],homeData=[];
const ages=['1个月内','1–3个月','3–6个月','6个月–1年','1–3年','3年以上'];
function insightPage(list,to){
  if(!list.length)return '<div class="empty mute">期间没有购入记录</div>';
  const data=list.map(a=>{
    const c=cost(a,to),last=a.uses.filter(v=>v.date<=to).reduce((d,v)=>d>v.date?d:v.date,a.date);
    return {a,c,idle:day(to)-day(last),ratio:c.invested?c.value/c.invested:0};
  });
  homeData=data;
  const groups=db.cats.map(cat=>{
    const rows=data.filter(d=>d.a.cat===cat&&!d.a.excludeTotal);
    return {cat,n:rows.length,amount:total(rows,x=>x.c.invested)};
  }).filter(g=>g.n>0).sort((a,b)=>b.amount-a.amount);
  const size=g=>groupMode?g.n:g.amount;
  groups.sort((a,b)=>size(b)-size(a));
  const highest=groups[0],all=sum(groups,size);
  const goals=data.filter(d=>d.c.progress!==null&&(d.c.progress===1)===goalDone).sort((x,y)=>y.c.progress-x.c.progress);
  const targetSum=total(goals,d=>d.c.invested);
  const idle=data.filter(d=>d.idle>=30&&(!d.a.status||d.a.ended>to)).sort((x,y)=>y.idle-x.idle);
  const ratios=data.filter(d=>d.c.invested>0&&(d.a.estimate!==''||d.a.status===2&&d.a.ended<=to)).sort((x,y)=>y.ratio-x.ratio);
  const sold=ratios.filter(d=>d.a.status===2&&d.a.ended<=to);
  const spent=total(sold,d=>d.c.invested),earned=total(sold,d=>d.c.value);
  const fallback=t=>`<p class="hint mt">${t}</p>`;
  const byTime=[...data].sort((x,y)=>y.c.days-x.c.days);
  const daily=data.filter(d=>!d.a.excludeDaily).sort((x,y)=>y.c.daily-x.c.daily);
  const rank=rankLow?[...daily].reverse():daily,totalDaily=sum(rank,d=>d.c.daily);
  const line=(icon,label,v,key='',arg='')=>`<button class="finding" ${act(key,arg)}>${svg(icon,16)}<span>${label}</span><span class="trunc grow right mute" data-raw>${esc(v)}</span>${arr()}</button>`;
  const first=to.slice(0,8)+'01',prev=shift(first,-1).slice(0,8)+'01';
  const purchases=(x,y)=>total(assets().filter(a=>a.date>=x&&a.date<y&&!a.excludeTotal),a=>a.price);
  const now=purchases(first,shift(to,1)),last=purchases(prev,first);
  const compare=last?(now>last?'+':'')+fmt((now/last-1)*100,1)+'%':moneyText(now);
  ageSets=[0,30,90,180,365,1095].map((start,i,b)=>byTime.filter(d=>d.c.days>start&&d.c.days<=(b[i+1]||Infinity)));
  const unit='<small> / 天</small>';
  const ladder=(d,i)=>`<button class="rankRow" ${act('item',d.a.id)}><b class="rankNumber">${i+1}</b>${picture(d.a.icon)}<div class="grow trunc"><b data-raw>${esc(d.a.name)}</b><div class="hint">${d.c.days} 天</div></div><b>${money(d.c.daily)}${unit}</b></button>`;
  return `<section class="card discoveries"><button class="block flex gap" ${act('discover')}><span class="spark">${svg('Sparkles',18)}</span><h3 class="grow left">智能发现</h3>${svg(discoverOpen?'ChevronUp':'ChevronDown')}</button>
  ${discoverOpen?`<div class="mt">${line('ShoppingBag',last?'购入环比上月':'本月购入',compare,'monthly')}
  ${daily.length?line('TrendingUp','最高日均成本',daily[0].a.name,'item',daily[0].a.id)+line('ArrowDown','最低日均成本',daily[daily.length-1].a.name,'item',daily[daily.length-1].a.id):''}
  ${line('Timer','持有最久',byTime[0].a.name,'item',byTime[0].a.id)}
  ${highest?line('ChartPie','占比最高分类',highest.cat,'insightCat',highest.cat):''}</div>`:''}</section>
  <section class="card"><div class="between"><h3>日均成本排行</h3>${seg('rank',['最高','最低'],rankLow?'最低':'最高')}</div>
  <div class="pair mb">${metric('总日均价格',money(totalDaily)+unit)}${metric('平均日均价格',money(totalDaily/(rank.length||1))+unit)}</div>
  ${rank.slice(0,expanded?undefined:5).map(ladder).join('')||fallback('暂无资产数据')}${rank.length>5?btn('rankAll',expanded?'收起':'查看全部','','block mute mt'):''}</section>
  <section class="card"><div class="between"><h3>目标进度总览</h3>${seg('goalDone',['进行中','已达成'],goalDone?'已达成':'进行中')}</div>
  <div class="pair mb">${metric('目标物品总价',money(targetSum))}${metric('平均价格',money(targetSum/(goals.length||1)))}</div>
  ${goals.map(({a,c})=>`<button class="rankRow" ${act('item',a.id)}>${picture(a.icon)}<span class="grow"><span class="flex gap"><b class="trunc grow" data-raw>${esc(a.name)}</b><b>${fmt(c.progress*100,1)}%</b></span><span class="hint">${c.progress===1?'已达成':'还剩 '+c.remaining+(a.mode==='按次'?' 次':' 天')}</span>${bar(c.progress)}</span></button>`).join('')||fallback('在编辑页设置目标，查看达成进度')}</section>
  <section class="card"><div class="between"><h3>资产类型分布</h3>${seg('groupMode',['金额','数量'],groupMode?'数量':'金额')}</div>
  <div class="mt mb">${metric(groupMode?'数量':'总价值',groupMode?all:money(all))}</div>
  <div class="highlight">${groups.filter(size).map(g=>`<i style="flex:${size(g)};background:${colors[groups.indexOf(g)%colors.length]}"></i>`).join('')}</div>
  <div class="pair breakdown">${groups.map((g,i)=>`<button ${act('insightCat',g.cat)} style="border-left:3px solid ${colors[i%colors.length]}" class="left"><div class="small mute trunc">${esc(g.cat)} ${fmt(all?size(g)*100/all:0,1)}%</div><b>${groupMode?g.n:money(size(g))}</b></button>`).join('')}</div></section>
  <section class="card"><h3>持有时长</h3><div class="pair mb">${metric('平均持有',Math.round(sum(data,x=>x.c.days)/data.length)+'<small> 天</small>')}${metric('最长持有',byTime[0].c.days+'<small> 天</small>')}</div>
  ${ageSets.map((rows,i)=>rows.length?`<button class="finding" ${act('age',i)}><div class="grow left">${ages[i]}<p class="hint">${rows.length} 件</p></div>${rows.slice(0,4).map(d=>picture(d.a.icon)).join('')}</button>`:'').join('')}</section>
  <section class="card"><h3>资产保值率</h3><div class="pair mb">${metric('买入',money(spent))}${metric('卖出',money(earned))}</div>
  <p class="hint">平均保值率 ${spent?fmt(earned/spent*100,1)+'%':'—'} · 总盈亏 <span class="${earned<spent?'danger':''}">${moneyText(earned-spent)}</span></p>
  ${ratios.length?`<div class="podium">${(ratios.length===3||ratios.length>3?[1,0,2]:ratios.map((_,i)=>i)).map(i=>{
    const d=ratios[i];
    return `<button class="pod pos${i}" ${act('item',d.a.id)}>${picture(d.a.icon)}<b class="medal">${i+1}</b><b class="block trunc" data-raw>${esc(d.a.name)}</b><strong>${fmt(d.ratio*100,1)}%</strong><div class="hint">${d.c.days} 天</div></button>`;
  }).join('')}</div>`:fallback('填写当前估值或卖出价格后显示保值率。')}
  ${ratios.slice(3).map((d,i)=>`<button class="rankRow" ${act('item',d.a.id)}><b class="rankNumber">${i+4}</b>${picture(d.a.icon)}<div class="grow trunc"><span data-raw>${esc(d.a.name)}</span><p class="hint">${d.c.days} 天</p></div><b>${fmt(d.ratio*100,1)}%</b></button>`).join('')}</section>
  <section class="card"><h3>使用频率</h3>${data.sort((x,y)=>y.c.count/y.c.days-x.c.count/x.c.days).map(d=>analysisRow(d.a,fmt(d.c.count/d.c.days,2)+' 次/天',d.c.count+' 次')).join('')}</section>
  <section class="card"><h3>闲置清单</h3>${idle.map(d=>analysisRow(d.a,d.idle+' 天')).join('')||fallback('暂无长期闲置的物品')}</section>`;
}

function inspectPoint(event){
  const figure=event.target.closest('.plot');
  if(!figure||(event.type==='pointermove'&&!event.buttons))return;
  const labels=JSON.parse(figure.dataset.labels),bars=figure.dataset.bars==='1';
  const box=figure.querySelector('.chart').getBoundingClientRect();
  const ratio=Math.min(1,Math.max(0,((event.clientX-box.left)/box.width*320-1)/274));
  const i=bars?Math.min(labels.length-1,Math.floor(ratio*labels.length)):Math.round(ratio*(labels.length-1));
  const x=bars?(i+.5)*274/labels.length:labels.length===1?137:i*274/(labels.length-1);
  const guide=figure.querySelector('.guide'),out=figure.querySelector('output');
  guide.setAttribute('d',`M${x} 0V140`);guide.setAttribute('opacity','.55');
  out.hidden=false;out.textContent=labels[i];
  clearTimeout(figure.timer);
  figure.timer=setTimeout(()=>{guide.setAttribute('opacity','0');out.hidden=true},3000);
}
document.addEventListener('pointerdown',inspectPoint);
document.addEventListener('pointermove',inspectPoint);

