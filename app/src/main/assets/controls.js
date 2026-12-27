
'use strict';
const controls={};
function updateInsets(){
  if(!native||!native.topInset)return;
  const style=document.documentElement.style;
  style.setProperty('--top',native.topInset()/devicePixelRatio+'px');
  style.setProperty('--bottom',native.bottomInset()/devicePixelRatio+'px');
}
function feedback(light=false){
  if(prefs().haptic!==false&&native&&native.tick)native.tick(light);
}
let dateState=null;
function bindDates(scope){
  scope.querySelectorAll('input[type=date]').forEach(el=>{
    const wrap=el.closest('.datewrap'),title=el.closest('.row').firstElementChild.textContent;
    el.type='hidden';
    const b=document.createElement('button');
    b.type='button';b.className='datebutton';
    b.textContent=el.value||translate('未设置');
    b.setAttribute('aria-label',title);b.dataset.calendar=el.dataset.field||el.id;
    b.onclick=()=>{feedback();showDate(el,b,title)};
    const dateRow=el.closest('.row');
    dateRow.classList.add('calendarRow');
    dateRow.onclick=e=>{
      if(!e.target.closest('input,button,select,textarea')&&!dateState)b.click();
    };
    if(wrap){wrap.querySelector('span').remove();wrap.appendChild(b)}
    else el.after(b);
  });
}
function showDate(el,b,title){
  const min=el.getAttribute('min')||'1900-01-01';
  const max=el.getAttribute('max')||`${+today().slice(0,4)+100}-12-31`;
  const source=el.value||today();
  const date=clampDate(source,min,max).split('-').map(Number);
  const layer=document.createElement('div');layer.id='dates';document.body.appendChild(layer);
  const keep=document.body.style.overflow;document.body.style.overflow='hidden';
  dateState={el,b,layer,date,min,max,keep};
  const units=['年','月','日'];
  layer.innerHTML=`<section class="datepanel" role="dialog"><h2>${esc(title)}</h2><div class="wheels">${units.map(u=>`<div class="wheel" role="spinbutton" aria-label="${u}" tabindex="0"></div>`).join('')}</div>
    <div class="flex g12">${btn('dateClose','关闭','','soft grow')}${btn('dateOK','确定','','primary grow')}</div></section>`;
  layer.onclick=e=>{if(e.target===layer)closeDate()};
  localize(layer);
  const w=Array.from(layer.querySelectorAll('.wheel'));
  const lower=min.split('-').map(Number),upper=max.split('-').map(Number);
  const step=()=>w[0].firstElementChild.getBoundingClientRect().height;
  const refresh=start=>{
    for(let k=start;k<3;k++){
      const [y,m]=date;
      let lo=1,hi=k===1?12:new Date(Date.UTC(y,m,0)).getUTCDate();
      if(k===0){lo=lower[0];hi=upper[0]}
      if(k===1){if(y===lower[0])lo=lower[1];if(y===upper[0])hi=upper[1]}
      if(k===2){if(y===lower[0]&&m===lower[1])lo=lower[2];if(y===upper[0]&&m===upper[1])hi=upper[2]}
      const column=w[k];date[k]=Math.max(lo,Math.min(hi,date[k]));
      column.dataset.lo=lo;column.dataset.hi=hi;
      const english=prefs().language==='English';
      column.innerHTML=Array.from({length:hi-lo+1},(_,i)=>`<button type="button" tabindex="-1" data-num="${lo+i}">${english&&k===1?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i+lo-1]:lo+i+(english?'':translate(units[k]))}</button>`).join('');
      column.scrollTop=(date[k]-lo)*step();
      paint(k);
    }
  };
  function paint(k){
    const col=w[k];
    col.setAttribute('aria-valuenow',date[k]);
    col.querySelectorAll('.current').forEach(el=>el.classList.remove('current'));
    const active=col.children[date[k]-Number(col.dataset.lo)];
    if(active)active.classList.add('current');
  }
  function sync(k){
    const col=w[k];
    if(!dateState||!col.isConnected||!step())return;
    const val=Math.min(+col.dataset.hi,Math.max(+col.dataset.lo,Math.round(col.scrollTop/step())+Number(col.dataset.lo)));
    if(date[k]!==val){date[k]=val;paint(k);feedback(true);if(k<2)refresh(k+1)}
  }
  dateState.collect=()=>{w.forEach((_,i)=>sync(i));return date.map((n,i)=>String(n).padStart(i?2:4,'0')).join('-')};
  refresh(0);
  w.forEach((col,k)=>{
    col.onscroll=()=>sync(k);
    col.onclick=e=>{
      if(!e.target.dataset.num)return;
      col.scrollTop=(+e.target.dataset.num-Number(col.dataset.lo))*step();sync(k);
    };
    col.onkeydown=e=>{
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();col.scrollTop+=(e.key==='ArrowDown'?1:-1)*step();sync(k);
    };
  });
}
function clampDate(v,min,max){return v<min?min:v>max?max:v}
function closeDate(){
  if(!dateState)return;
  dateState.layer.remove();document.body.style.overflow=dateState.keep;dateState=null;
}
controls.dateClose=closeDate;
controls.dateOK=()=>{
  const {el,b,collect}=dateState;
  el.value=collect();b.textContent=el.value;closeDate();
  el.dispatchEvent(new Event('change',{bubbles:true}));
};
let photoOwner,iconChoice,iconGroup,iconMode;
function iconsSheet(who='item'){
  photoOwner=who;iconChoice=who==='avatar'?prefs().avatar:draft.icon;
  iconGroup='全部';iconMode=iconChoice&&!iconChoice.startsWith('3d:')&&!iconChoice.startsWith('data:')?'Emoji':'3D 图标';
  showIcons();
}
function showIcons(){
  const old=overlay.querySelector('.iconlist'),top=old?old.scrollTop:0;
  const data=iconGroup==='全部'?Object.values(objects).reduce((x,y)=>x.concat(y),[]):objects[iconGroup];
  const choices=data.map(([emoji,code])=>{
    const key=iconMode==='Emoji'?emoji:'3d:'+code;
    return `<button ${act('setIcon',key)} class="${iconChoice===key?'active':''}" aria-label="${emoji}">${iconMode==='Emoji'?emoji:`<img src="objects/${code}.webp" alt="${emoji}" loading="lazy">`}</button>`;
  });
  dialog=true;document.body.style.overflow='hidden';
  overlay.innerHTML=`<section class="sheet iconpanel"><div class="between">${btn('dismiss','取消','','tool wide')}${picture(iconChoice)}${btn('iconOK','确定','','tool wide strong')}</div>
    <div class="flex g12 mt">${btn('gallery','从图库选择','','soft grow','Image')}${btn('camera','拍照','','soft grow','Camera')}</div>
    <div class="flex gap mt">${seg('iconMode',['Emoji','3D 图标'],iconMode,'grow')}${btn('setIcon','默认','','soft smallbtn')}</div>
    ${iconChoice.startsWith('data:')?btn('cutout','智能抠图','','primary block mt','Sparkles'):''}
    <div class="strip iconcats">${['全部',...Object.keys(objects)].map(t=>chip('iconGroup',t,t===iconGroup)).join('')}</div>
    <div class="iconlist">${choices.join('')}</div></section>`;
  localize(overlay);
  overlay.querySelector('.iconcats .on').scrollIntoView({block:'nearest',inline:'nearest'});
  overlay.querySelector('.iconlist').scrollTop=top;
}
controls.iconMode=v=>{iconMode=v;showIcons()};
controls.iconGroup=v=>{iconGroup=v;showIcons();$('.iconlist').scrollTop=0};
controls.iconOK=async()=>{
  dismiss();if(photoOwner==='avatar')await pref('avatar',iconChoice);
  else{draft.icon=iconChoice;render()}
};
function notePhotos(a,editing){
  const list=a.photos||[];
  return `<div class="photos">${list.map((p,i)=>`<button ${act('preview',i)}><img src="${p}" alt=""></button>`).join('')}${editing&&list.length<9?tool('noteAdd','添加图片','ImagePlus','',24,'newphoto'):''}</div>`;
}
controls.noteAdd=()=>{photoOwner='note';choose('添加图片',['从图库选择','拍照'],null,v=>v==='拍照'?$('#camera').click():controls.gallery())};
controls.preview=i=>{
  const editing=current().page==='edit',a=editing?draft:item(current().id);
  sheet('备注',`<img class="photoZoom" src="${a.photos[i]}" alt="">${editing?btn('dropPhoto','删除',i,'soft danger block mt'):''}`);
};
controls.dropPhoto=i=>{draft.photos.splice(+i,1);dismiss();render()};
let undoTimer,lastUse;
async function updateUses(id,modify,message){
  const a=item(id);
  if(!a)return;
  const updated={...a,uses:modify(a.uses),updated:Date.now()};
  const next={...db,items:db.items.map(x=>x===a?updated:x)};
  await commit(next,message,false);
  const byUses=prefs().order?prefs().order[0]===7:prefs().sort==='使用次数 ↓';
  const el=current().page==='home'&&!byUses&&Array.from(root.querySelectorAll('.itemBody')).find(b=>b.dataset.arg===id);
  if(!el)return render();
  const wrap=document.createElement('div');
  wrap.innerHTML=tile(updated,prefs().layout==='列表');
  localize(wrap);
  const row=wrap.firstElementChild;
  el.closest('.tile').replaceWith(row);
  animateIn(row.querySelector('.cost'),0,5);
}
async function useOnce(id){
  const a=item(id);if(!a||a.status)return;
  const key=Model.id(),y=scrollY;
  await updateUses(id,list=>[...list,{name:'',count:1,date:today(),key}]);
  window.scrollTo(0,y);lastUse={id,key};
  const c=cost(item(id)),text=translate('已记录')+' · '+c.count+' '+translate('次')+(a.mode==='按次'?'   '+moneyText(c.rate)+'/'+translate('次'):'');
  const node=$('#toast');
  clearTimeout(toastTimer);clearTimeout(undoTimer);
  node.innerHTML=`<span class="trunc">${esc(text)}</span>${btn('undoUse',translate('撤销'),'','')}`;
  node.className='show undo';
  if(motionOK()&&node.animate)node.animate([{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:170,easing:'ease-out'});
  undoTimer=setTimeout(()=>{node.className='';lastUse=null},4000);
}
controls.use=()=>useOnce(current().id);
controls.quickUse=v=>useOnce(v);
controls.undoUse=async()=>{
  if(!lastUse)return;
  const {id,key}=lastUse;lastUse=null;clearTimeout(undoTimer);
  await updateUses(id,list=>list.filter(x=>x.key!==key),'已撤销');
};


const sortTypes=['自定义','添加时间','购买时间','按日均成本','物品状态','服役时长','物品价值','使用次数','到期时间','名称'];
let sortDraft;
function radio(key,text,on,arg){
  return `<button class="option" ${act(key,arg)}>${esc(text)}<span class="tick ${on?'on':''}">${on?svg('Check',14):''}</span></button>`;
}
function currentOrder(){
  const p=prefs();
  const legacy=[[1,-1],[1,1],[2,-1],[2,1],[6,-1],[6,1],[3,-1],[3,1],[7,-1],[5,-1],[8,1],[9,1]][sortKeys.indexOf(p.sort)]||[1,-1];
  return p.order||legacy;
}
function sorted(list,[type,dir]=currentOrder()){
  const weights=list.map(a=>{
    const c=cost(a);
    return {a,key:[a.rank==null?dir*1e9:a.rank,a.created,day(a.date),c.daily,a.status,c.days,c.invested,c.count,a.expires?day(a.expires):dir*1e8,a.name][type]};
  });
  return weights.sort((x,y)=>Number(y.a.pinned)-Number(x.a.pinned)||dir*(type===9?x.key.localeCompare(y.key):x.key-y.key)).map(w=>w.a);
}
function sorting(){
  sheet('排序',`<div class="sortOptions">${sortTypes.map((v,i)=>radio('orderBy',v,sortDraft[0]===i,i)).join('')}</div><hr>${radio('dir','正序',sortDraft[1]===1,1)}${radio('dir','倒序',sortDraft[1]===-1,-1)}
    <div class="flex gap mt">${btn('dismiss','取消','','soft grow')}${btn('saveSort','确定','','primary grow')}</div>`);
}
controls.sort=()=>{sortDraft=[...currentOrder()];sorting()};
controls.orderBy=v=>{sortDraft[0]=+v;if(+v===0)sortDraft[1]=1;sorting()};
controls.dir=v=>{sortDraft[1]=+v;sorting()};
controls.saveSort=async()=>{
  if(sortDraft[0]===0)return manualOrder();
  dismiss();await pref('order',sortDraft);
};
let customList=[];
function manualOrder(){
  const rows=assets();
  customList=sorted(rows,rows.some(a=>a.rank!=null)?sortDraft:currentOrder()).map(a=>a.id);
  sheet('自定义排序',`<p class="hint">${translate('置顶物品优先显示')}</p><div id="manual"></div>${btn('storeRanks','确定','','primary block mt')}`);
  showOrder();
}
function showOrder(){
  const byId=new Map(assets().map(a=>[a.id,a]));
  $('#manual').innerHTML=customList.map((id,i)=>{
    const a=byId.get(id);
    const same=j=>byId.get(customList[j])?.pinned===a.pinned;
    return `<div class="line-item">${picture(a.icon)}<span data-raw class="grow trunc">${esc(a.name)}</span>${a.pinned?svg('Pin',15):''}${same(i-1)?tool('moveUp','上移','ArrowUp',i):''}${same(i+1)?tool('moveDown','下移','ArrowDown',i):''}</div>`;
  }).join('');
  localize($('#manual'));
}
function swap(i,j){[customList[i],customList[j]]=[customList[j],customList[i]];showOrder()}
controls.moveUp=i=>swap(+i,+i-1);
controls.moveDown=i=>swap(+i,+i+1);
controls.storeRanks=async()=>{
  const next=clone(db),now=Date.now();
  next.prefs.order=[...sortDraft];
  const ranks=new Map(customList.map((id,i)=>[id,sortDraft[1]*i]));
  for(const a of next.items)if(ranks.has(a.id)&&a.rank!==ranks.get(a.id)){
    a.rank=ranks.get(a.id);a.updated=now;
  }
  await commit(next,'已保存',false);
  dismiss();render();
};
let batchY=0;
function leaveBatch(){selected=null;render();window.scrollTo(0,batchY)}
controls.batch=()=>{
  if(selected)return leaveBatch();
  batchY=window.scrollY;selected=new Set();render(true);
};
function batchDock(){
  const commands=[['deleteSelected','删除','Trash2'],['batchCat','分类','Shapes'],['batchTag','标签','Tag'],['batchMore','更多','Ellipsis']];
  return `<nav class="dock batch">${commands.map(([key,t,icon])=>`<button class="grow" ${act(key)}>${svg(icon,21)}<span>${t}</span></button>`).join('')}</nav>`;
}
function selection(){
  if(!selected||!selected.size){toast('请先选择物品');return []}
  return [...selected];
}
controls.batchTag=()=>{
  const ids=selection();if(!ids.length)return;
  const labelWith=async v=>{
    const next=clone(db);
    if(!next.tags.includes(v))next.tags.push(v);
    const remove=ids.every(id=>item(id).tags.includes(v));
    for(const a of next.items.filter(a=>ids.includes(a.id))){
      a.tags=remove?a.tags.filter(t=>t!==v):[...new Set([...a.tags,v])];a.updated=Date.now();
    }
    await commit(next,'已更新');leaveBatch();
  };
  const options=db.tags.map(t=>(ids.every(id=>item(id).tags.includes(t))?'− ':'+ ')+t);
  choose('标签',['新建标签',...options],null,v=>v==='新建标签'?textSheet('新建标签','',labelWith):labelWith(v.slice(2)));
};
controls.batchMore=()=>{
  const ids=selection();if(!ids.length)return;
  const choices=['改状态','置顶','取消置顶','不计入总资产','计入总资产','不计入日均','计入日均'];
  choose('更多',choices,null,v=>{
    const i=choices.indexOf(v);if(!i)return action('batchStatus','');
    return changeItems(ids,a=>a[['pinned','excludeTotal','excludeDaily'][Math.floor((i-1)/2)]]=i%2===1,'已更新');
  });
};
controls.appearance=()=>sheet('个性化',
  row('Palette','配色',seg('accent',['蓝色','纯黑白'],prefs().accent==='纯黑白'?'纯黑白':'蓝色'))+
  row('Layers','按钮样式',seg('buttonShape',['圆润','方圆'],prefs().buttonShape||'圆润'))+
  row('LayoutGrid','间距',seg('density',['舒适','紧凑'],prefs().density||'舒适'))+
  row('Smartphone','触感反馈',toggle('haptic',prefs().haptic!==false,'pref'))+
  row('Sparkles','开启动效',toggle('motion',prefs().motion!==false,'pref'))+
  row('Plus','按次快捷记录',toggle('quick',prefs().quick!==false,'pref'))+
  row('PanelTop','显示导航文字',toggle('navText',prefs().navText!==false,'pref')));
for(const key of ['accent','buttonShape','density'])controls[key]=async v=>{await pref(key,v);controls.appearance()};
function appearance(){
  const html=document.documentElement,p=prefs();
  html.classList.toggle('mono',p.accent==='纯黑白');
  html.classList.toggle('square',p.buttonShape==='方圆');
  html.classList.toggle('compact',p.density==='紧凑');
  html.classList.toggle('silent',p.motion===false);
  html.classList.toggle('iconOnly',p.navText===false);
  colors.splice(0,8,...(p.accent==='纯黑白'?['#898993','#bbbcc1','#55565e','#cacacf','#a0a1aa','#868891','#90929a','#79797e']:
    ['#1d9bf0','#8ecdf8','#71767b','#0967a2','#acb9c2','#0c8dc1','#d2e7f5','#5a7f98']));
}


controls.shareItem=()=>{
  const a=item(current().id),c=cost(a),wish=a.kind==='心愿';
  const lines=[a.name];
  if(!prefs().hide)lines.push(translate('价格')+'  '+moneyText(c.invested));
  if(!wish){
    lines.push(translate(statuses[a.status])+' · '+c.days+' '+translate('天')+' · '+c.count+' '+translate('次'));
    if(c.rate!==null&&!prefs().hide)lines.push(moneyText(c.rate)+' / '+translate(c.unit));
  }
  share(lines.join('\n'));
};

let library=null,crop=null;
controls.gallery=()=>{
  if(!native||!native.album)return $('#gallery').click();
  library={list:[],filtered:[],album:'',offset:0,partial:false};
  const panel=document.createElement('section');
  panel.id='library';document.body.appendChild(panel);
  panel.innerHTML=`<div class="albumHead">${tool('closeAlbum','取消','X')}<button ${act('folders')} class="flex gap"><strong id="folderName">最近项目</strong>${svg('ChevronDown',16)}</button>${tool('albumCamera','拍照','Camera')}</div><div id="albumNote"></div><div id="folders" hidden></div><div id="images"></div>`;
  document.body.style.overflow='hidden';localize(panel);
  $('#images').onscroll=e=>{const box=e.target;if(box.scrollTop+box.clientHeight>=box.scrollHeight-600)moreImages()};
  native.album(false);
};
function moreImages(){
  if(!library)return;
  const batch=library.filtered.slice(library.offset,library.offset+48);
  $('#images').insertAdjacentHTML('beforeend',batch.map(([id])=>`<button ${act('openPhoto',id)}><img loading="lazy" src="thumb/${id}" alt=""></button>`).join(''));
  library.offset+=batch.length;
}
function albumResponse(status,rows,partial){
  if(!library)return;
  library.list.push(...rows);library.partial=partial;
  if(!library.album)library.filtered=library.list;
  if(status==='denied'||(!library.list.length&&status==='done')){
    $('#albumNote').innerHTML=`<div class="empty">${svg('Images',44)}<h2 class="mt">${status==='denied'?'需要照片权限':'没有照片'}</h2><p>仅在选取图片时读取相册</p>${btn('allowPhotos','选择照片','','primary block')}${btn('appSettings','系统设置','','soft block mt')}</div>`;
    localize($('#albumNote'));return;
  }
  $('#albumNote').innerHTML=partial?btn('allowPhotos','管理可见照片','','soft smallbtn block mb'):'';
  localize($('#albumNote'));
  if(library.offset===0)moreImages();
}
controls.allowPhotos=()=>{
  library.list=[];library.filtered=[];library.offset=0;library.album='';
  $('#images').innerHTML='';$('#albumNote').innerHTML='';$('#folderName').textContent=translate('最近项目');native.album(true);
};
controls.appSettings=()=>native.appSettings();
controls.folders=()=>{
  const box=$('#folders');box.hidden=!box.hidden;
  if(box.hidden)return;
  library.folders=['',...new Set(library.list.map(r=>r[1]).filter(Boolean))];
  const grouped=new Map();
  for(const [id,name] of library.list){
    const entry=grouped.get(name)||{id,n:0};entry.n++;grouped.set(name,entry);
  }
  box.innerHTML=library.folders.map((name,i)=>{
    const g=name?grouped.get(name):{n:library.list.length,id:library.list[0]&&library.list[0][0]};
    return `<button class="row" ${act('albumGroup',i)}>${g.id?`<img src="thumb/${g.id}" alt="">`:''}<span class="grow trunc">${esc(name||translate('最近项目'))}</span><small class="mute">${g.n}</small></button>`;
  }).join('');
};
controls.albumGroup=i=>{
  library.album=library.folders[+i];$('#folders').hidden=true;
  $('#folderName').textContent=library.album||translate('最近项目');
  library.filtered=library.list.filter(r=>!library.album||r[1]===library.album);
  library.offset=0;$('#images').innerHTML='';moreImages();$('#images').scrollTop=0;
};
controls.closeAlbum=()=>{
  if(!library)return;
  native.closeAlbum();library=null;$('#library').remove();
  if(!dialog)document.body.style.overflow='';
};
controls.albumCamera=()=>{controls.closeAlbum();$('#camera').click()};
controls.openPhoto=async id=>{
  if(!library||library.loading)return;
  library.loading=true;
  try{const img=await imageFrom('photo/'+id);if(library)startCrop(img)}
  catch(e){toast('无法打开图片，请更换照片')}
  finally{if(library)library.loading=false}
};
function startCrop(img){
  const isAvatar=photoOwner==='avatar';
  const panel=document.createElement('section');panel.id='crop';
  panel.innerHTML=`<div class="albumHead">${tool('cropCancel','取消','ChevronLeft')}<b>${isAvatar?'头像预览':'图片预览'}</b>${btn('cropOK','确定','','strong wide')}</div>
  <div class="cropStage"><canvas width="720" height="720" class="${isAvatar?'circle':''}"></canvas></div>
  <div class="center gap cropScale">${svg('Minus')}<input aria-label="缩放" id="scale" type="range" min="${isAvatar?'1':'.1'}" value="1" max="4" step="0.01">${svg('Plus')}</div>
  <p class="hint tc mb">拖动调整位置，双指缩放</p>${isAvatar?'':seg('cropType',['原图','方形'],'原图')}</div>`;
  document.body.appendChild(panel);document.body.style.overflow='hidden';localize(panel);
  const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d');
  const min=720/Math.min(img.width,img.height),fit=720/Math.max(img.width,img.height);
  const p=crop={img,canvas,x:0,y:0,z:isAvatar?1:fit/min,fit:fit/min,avatar:isAvatar,original:!isAvatar};
  $('#scale').min=isAvatar?1:p.fit;$('#scale').value=p.z;
  function paint(){
    const w=img.width*min*p.z,h=img.height*min*p.z;
    const bound=(v,n)=>Math.sign(v)*Math.min(Math.abs(v),Math.max(0,(n-720)/2));
    p.x=bound(p.x,w);p.y=bound(p.y,h);
    ctx.clearRect(0,0,720,720);ctx.drawImage(img,(720-w)/2+p.x,(720-h)/2+p.y,w,h);
    $('#scale').value=p.z;
  }
  function zoom(z){
    p.z=Math.max(isAvatar?1:p.fit,Math.min(4,z));p.original=!isAvatar&&p.z<=p.fit+.0001;
    if(!isAvatar)panel.querySelectorAll('.seg button').forEach((b,i)=>b.classList.toggle('on',i===Number(!p.original)));
    paint();
  }
  p.zoom=zoom;paint();$('#scale').oninput=e=>zoom(+e.target.value);
  const pointers=new Map();let distance=0;
  const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2)distance=gap();
  };
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size===2){const d=gap();if(distance>0)zoom(p.z*d/distance);distance=d}
    else{p.x+=(e.clientX-old[0])*720/canvas.clientWidth;p.y+=(e.clientY-old[1])*720/canvas.clientHeight;paint()}
  };
  canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
}
controls.cropType=v=>{crop.x=crop.y=0;crop.zoom(v==='原图'?crop.fit:1)};
controls.cropCancel=()=>{crop=null;$('#crop').remove();if(!dialog&&!library)document.body.style.overflow=''};
controls.cropOK=()=>{
  let out=crop.canvas;
  if(crop.original||crop.avatar){
    const source=crop.original?crop.img:out,r=Math.min(1,(crop.avatar?360:820)/Math.max(source.width,source.height));
    out=document.createElement('canvas');out.width=Math.max(1,Math.round(source.width*r));out.height=Math.max(1,Math.round(source.height*r));
    out.getContext('2d').drawImage(source,0,0,out.width,out.height);
  }
  const v=out.toDataURL('image/webp',.87);controls.cropCancel();controls.closeAlbum();
  if(photoOwner==='note'){draft.photos=[...(draft.photos||[]),v];render()}
  else{iconChoice=v;showIcons()}
};

controls.rank=v=>{rankLow=v==='最低';render()};
controls.rankAll=()=>{expanded=!expanded;render()};
controls.discover=()=>{discoverOpen=!discoverOpen;render()};
controls.monthly=()=>{range='本月';insights=false;render(true)};
controls.age=i=>sheet(ages[i],ageSets[i].map(d=>analysisRow(d.a,d.c.days+' 天')).join(''));
controls.insightCat=cat=>sheet(cat,homeData.filter(d=>d.a.cat===cat&&!d.a.excludeTotal).map(d=>analysisRow(d.a,money(d.c.invested))).join(''));
