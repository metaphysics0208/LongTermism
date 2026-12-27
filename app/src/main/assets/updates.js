'use strict';
// Keep newest first. Reading an update is local to this installation.
const releases=[
  {version:'1.4.0',date:'2026-12-27',changes:[
    ['Sparkles','全新启动动画','打开应用时，白色 L 从中央放大，露出清单。可在「个性化」里关闭动效。'],
    ['CalendarDays','日期更好改','点日期整行即可选择。编辑消耗品时，长名称会自动换行。'],
    ['ArrowDownUp','排序与洞悉','取消自定义排序会保留原顺序。切换金额或数量后，占比最高分类会同步更新。']
  ]},
  {version:'1.3.0',date:'2026-12-26',changes:[
    ['CalendarDays','修改开始日期','打开已有消耗品，点日期即可调整。保存后，日均费用会按新日期重新计算。'],
    ['Bell','更新通知','每次升级后，设置里会出现一个小红点。打开这里即可查看改动，红点也会消失。'],
    ['Sparkles','新名字，新图标','应用更名为 LongTermism，桌面和首页换上了黑白 L 图标。个人头像和清单保持不变。']
  ]},
  {version:'1.2.1',date:'2026-12-26',changes:[
    ['Clock3','按已用天数分摊','没有固定用量时，费用会按实际使用天数重算。用完后可选最后一天结算。']
  ]},
  {version:'1.2.0',date:'2026-12-26',changes:[
    ['ShoppingBag','日均消耗品','餐费和日用品可以单独记账，查看每天的支出和本月日均。']
  ]}
];
const readKey='longtermism.release.read';
let lastRead='';
try{lastRead=localStorage.getItem(readKey)||''}catch(_){}
const hasNews=()=>lastRead!==releases[0].version;
function newsDot(){
  return hasNews()?'<i class="newsDot" role="img" aria-label="未读"></i>':'';
}
controls.showUpdates=()=>{
  go('updates');
  lastRead=releases[0].version;
  try{localStorage.setItem(readKey,lastRead)}catch(_){}
};
function updatesPage(){
  const [latest,...past]=releases;
  const date=r=>`<time datetime="${r.date}">${r.date}</time>`;
  const changes=r=>r.changes.map(([icon,title,body])=>
    `<div class="change">${svg(icon,20)}<div><h3>${esc(title)}</h3><p>${esc(body)}</p></div></div>`).join('');
  return subheader('更新通知')+`<section class="releaseFeed">
    <div class="releaseTitle"><img src="longtermism.svg" alt=""><div>
      <h1>LongTermism</h1><div class="flex gap"><b>v${latest.version}</b>${date(latest)}</div>
    </div></div>
    ${changes(latest)}
    <h2>历史版本</h2>
    ${past.map(r=>`<article><div class="between"><b>v${r.version}</b>${date(r)}</div>${changes(r)}</article>`).join('')}
  </section>`;
}
