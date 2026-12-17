/* 序格 — browser-local, dependency-free layout editor */
(() => {'use strict';
const $=s=>document.querySelector(s), W=1080;
const MAX_EDITOR_COORD=1e6;
const ASPECTS={portrait:{height:1350,label:'直式 4:5',usage:'IG 貼文／輪播・直式照片'},portrait34:{height:1440,label:'直式 3:4',usage:'IG 貼文／輪播・直式攝影'},square:{height:1080,label:'方形 1:1',usage:'IG 貼文／輪播・方形排版'},story:{height:1920,label:'全螢幕 9:16',usage:'限時動態／Reels 畫面素材・全螢幕直式'},landscape:{height:566,label:'橫式 1.91:1',usage:'IG 橫式貼文／輪播・寬幅風景'},landscape32:{height:720,label:'橫式 3:2',usage:'IG 橫式貼文／輪播・3:2 構圖'},landscape43:{height:810,label:'橫式 4:3',usage:'IG 橫式貼文／輪播・4:3 構圖'}};
let cropSession=null;
let lastPress=null, importIntent='fill', autoFit='page', frameRequest=0, latestPointer=null, gesture=null, exporting=false, templatePage=0;
const FONTS=window.STUDIO_FONTS||[{id:'arial',label:'Arial',family:'Arial',fallback:'Arial,sans-serif',weights:[400,700]}];
const fontOf=i=>FONTS.find(f=>f.id===i.fontId)||FONTS[0];
const supportedWeight=(font,weight)=>font.weights.includes(weight)?weight:font.weights[0];
const fontCSS=i=>`${i.fontWeight||400} ${i.fontSize}px ${fontOf(i).fallback||'"'+fontOf(i).family+'",sans-serif'}`;
const bgDefault=()=>({mode:'solid',assetId:null,placement:'page',focalX:.5,focalY:.5});
const PALETTES=[['紙白','#f7f4ed','#303b32'],['霧藍','#dce5ef','#283d55'],['燕麥','#e6ddcd','#514533'],['鼠尾草','#dce4d8','#344b3a'],['奶油','#fff0c9','#625029'],['玫瑰灰','#e9d8d9','#624348'],['薰衣草','#e3dff0','#48415f'],['陶土','#bd806b','#3d2520'],['海軍藍','#243b53','#f3eee5'],['森林','#344e41','#f1ecdf'],['炭黑','#282b30','#f8f4ec'],['杏桃','#f3d6bf','#674935'],['冰川','#d9eded','#31565d'],['酒紅','#693f4c','#fff2e8']];
let fontSelectionGeneration=0,fontRestoreGeneration=0,fontAttempt=null,inspectorItem=null,inspectorAssetId;
const RECENT_FONT_KEY='sequence-studio.recent-fonts';
let recentFonts=[];
try{const saved=JSON.parse(window.localStorage.getItem(RECENT_FONT_KEY));if(Array.isArray(saved))recentFonts=[...new Set(saved)].filter(id=>FONTS.some(font=>font.id===id)).slice(0,5)}catch{}
let fontPreview=null,fontPreviewGeneration=0,fontPreviewTimer=0,fontPreviewFrame=0,fontMenuChoices=[],fontMenuIndex=-1,fontMenuActive=null;
const itemViews=new Map(),assetViews=new Map(),interactionWaiters=new Set(),persistedSources=new Map(),persistedIds=new Set();let selectionViewId=null,saveDirty=false,saveRevision=0,saving=false,lastSavedRevision=null,lastBackground=null,lastAssetOptions='';
const BORDER_PRESETS=[
 ['細白線',4,'#fffdf8','solid'],
 ['相紙白框',26,'#fffdf8','solid'],
 ['石墨框',12,'#25292e','solid'],
 ['復古金雙線',15,'#b58b53','double']
];
const BORDER_COLORS=[
 ['紙白','#fffdf8'],['石墨','#25292e'],['霧灰','#a4aab2'],['暖砂','#e8d7be'],
 ['復古金','#b58b53'],['鼠尾草','#879888'],['霧藍','#7997b5'],['莓果','#985b75']
];
const GRADIENT_ANGLES=[0,45,90,135,180,225,270,315];
const GRADIENTS=[
 ['蜜桃晨霧','#fce5d7','#e9d9f1',135],
 ['晴日海岸','#e8f7ff','#c7e1f5',180],
 ['鼠尾草','#e6edd8','#b9d6c9',135],
 ['柔霧暖砂','#faf0dc','#e8cdbd',225],
 ['暮色藍','#183453','#48527c',135],
 ['深林墨綠','#153b39','#335754',180]
];
let importBusy=false;
let activePage=0,navScrollTarget=null,pageNavButtons=[],showPageCuts=true,pageDrag=null;
const CUTS_PREF_KEY='sequence-studio.show-page-cuts';
const HISTORY_PATCH=Symbol('historyPatch');
let state={version:1,name:'未命名作品',aspect:'portrait',exportScale:1,background:'#f7f4ed',pages:1,assets:[],items:[]},selected=null,crop=false,zoom=.4,history=[],future=[],db=null,saveTimer,toastTimer,drag=null;
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2), H=()=>ASPECTS[state.aspect].height;
const DIRTY={META:1,SCENE:2,ASSETS:4,INSPECTOR:8,TEMPLATES:16,NAV:32,BACKGROUND:64,VIEWPORT:128,ALL:255};
const sceneIndex=window.StudioRenderCore.createSceneIndex({pageWidth:W});
let slotOrders=null;
let indexedProject=null,indexedItems=null,indexedAssets=null,indexedItemCount=-1,indexedAssetCount=-1,sceneGeometryDirty=true,deferredRender=0,pageMarkupKey='',navMarkupKey='',templateMarkupKey='';
function ensureScene(geometry=false){
 if(indexedProject!==state||indexedItems!==state.items||indexedAssets!==state.assets||indexedItemCount!==state.items.length||indexedAssetCount!==state.assets.length||(geometry&&sceneGeometryDirty)){
  sceneIndex.rebuild(state);slotOrders=null;indexedProject=state;indexedItems=state.items;indexedAssets=state.assets;indexedItemCount=state.items.length;indexedAssetCount=state.assets.length;sceneGeometryDirty=false;
 }
 return sceneIndex;
}
function viewportItems(){
 const workspace=$('#workspace'),left=Math.max(0,workspace.scrollLeft/zoom-W*.5),right=(workspace.scrollLeft+workspace.clientWidth)/zoom+W*.5;
 return ensureScene(true).visibleItems(left,right,{selectedId:selected,dragId:drag?.id,bottom:H()});
}
const renderScheduler=window.StudioRenderCore.createScheduler({requestFrame:callback=>requestAnimationFrame(callback),cancelFrame:id=>cancelAnimationFrame(id),flush(mask){
 if(drag||pageDrag){deferredRender|=mask;return}if(autoFit&&(mask&DIRTY.VIEWPORT))fit(autoFit,false);render(mask);
}});
function invalidateRender(mask){renderScheduler.invalidate(mask)}
// Copy mutable containers; immutable image data strings are shared across history states.
const clone=x=>Array.isArray(x)?x.map(clone):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,clone(v)])):x;
const itemChanged=(a,b)=>['x','y','w','h','panX','panY','zoom','rotation'].some(k=>a[k]!==b[k]);
const getItem=()=>ensureScene().getItem(selected);
const isVideo=asset=>asset?.kind==='video';
let playingVideo=null,swapSource=null;
const linkedOnly=asset=>asset?.drive&&!asset.drive.offline;
function exchangeWith(id){
 const source=swapSource,target=ensureScene().getItem(id);
 if(!source)return;
 if(source!==getItem()||crop){swapSource=null;renderCanvasTools();return}
 if(source===target||target?.type!=='photo'||!assetOf(target)){notify('請選另一個已有素材的框');return}
 commitGesture();stopVideoPreview();pushPatch([source,target]);
 // Carry the focal point as a fraction of the scaled image into its new frame.
 const content=item=>{
  const g=geometry(item,assetOf(item));
  return {assetId:item.assetId,zoom:item.zoom||1,x:(item.panX||0)/g.w,y:(item.panY||0)/g.h};
 };
 const a=content(source),b=content(target);
 for(const [item,value] of [[source,b],[target,a]]){
  item.assetId=value.assetId;item.zoom=value.zoom;
  const g=geometry(item,assetOf(item));
  item.panX=value.x*g.w;item.panY=value.y*g.h;clampCrop(item);
 }
 swapSource=null;lastPress=null;
 changed(DIRTY.SCENE|DIRTY.INSPECTOR);notify('已交換素材，可復原');
}
$('#frameSwapAction').onclick=()=>{
 const item=getItem();
 if(swapSource)swapSource=null;
 else if(item?.assetId&&!crop){
  if(!state.items.some(other=>other!==item&&other.type==='photo'&&other.assetId)){notify('請先在另一個框加入素材');return}
  stopVideoPreview();swapSource=item;
 }
 renderCanvasTools();
};
document.addEventListener('pointerdown',event=>{
 if(swapSource&&!event.target.closest?.('.item,#frameSwapAction')){swapSource=null;renderCanvasTools()}
},true);
let previewTimer=null,previewProject=state,previewQueue=[],previewDirty=false;
const previewPending=new Set(),previewFailed=new Map();
const PREVIEW_PLACEHOLDER='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#e9edf3"/></svg>');
const previews=window.createStudioPreviewCache?window.createStudioPreviewCache(window,{onReady(){previewDirty=true;flushPreviewSources()}}):{lookup:a=>a.src,prepare:async a=>({ready:false}),prune(){},clear(){}};
function setPreviewSource(img,asset,kind='canvas'){
 if(isVideo(asset)){
  img._previewPending=false;img.onerror=null;img.classList.remove('preview-pending');
  if(img._displaySource!==asset.poster){img.src=asset.poster;img._displaySource=asset.poster}
  return;
 }
 let source=previews.lookup(asset,kind);
 if(source===asset.src&&img._assetSource===asset.src&&img._displaySource&&!img._previewPending)return;
 const pending=!!window.createStudioPreviewCache&&source===asset.src&&asset.width*asset.height>4e6&&previewFailed.get(asset.id)!==asset.src;
 if(pending)source=PREVIEW_PLACEHOLDER;
 img._previewPending=pending;img.classList.toggle('preview-pending',pending);
 if(img._displaySource!==source){img.onerror=()=>{if(img._displaySource!==asset.src){img._previewPending=false;img.classList.remove('preview-pending');img._displaySource=asset.src;img.src=asset.src}};img.src=source;img._displaySource=source;img._assetSource=asset.src}
}
function flushPreviewSources(){
 if(!previewDirty||drag||pageDrag||gesture||fontPreview||exporting)return;previewDirty=false;
 const index=ensureScene();
 for(const [id,view] of itemViews){const a=index.getAsset(index.getItem(id)?.assetId),img=view.querySelector('img');if(a&&img)setPreviewSource(img,a)}
 for(const a of visibleLibraryAssets()){const img=assetViews.get(a.id)?.querySelector('img');if(img)setPreviewSource(img,a,'thumb')}
 const a=ensureScene().getAsset(state.backgroundConfig?.assetId);if(a)document.querySelectorAll('#backgroundLayer img').forEach(img=>setPreviewSource(img,a));
}
function visibleLibraryAssets(){
 const panel=$('.left');
 if($('#assetsPanel').hidden||panel.clientHeight<=0)return [];
 const top=panel.getBoundingClientRect().top-$('#photoLibrary').getBoundingClientRect().top;
 const first=Math.max(0,Math.floor(top/87)-1)*2,count=(Math.ceil(panel.clientHeight/87)+2)*2;
 return state.assets.slice(first,first+count);
}
function queuePreviews(){
 if(drag||pageDrag||gesture||fontPreview||importBusy||exporting){if(!previewTimer)previewTimer=setTimeout(()=>{previewTimer=null;queuePreviews()},250);return}
 if(previewProject!==state){previews.prune(state.assets);previewProject=state;previewFailed.clear()}
 const index=ensureScene(),needed=new Set();
 for(const [id,view] of itemViews){if(view.querySelector('img')?._previewPending)needed.add(index.getItem(id)?.assetId)}
 for(const a of visibleLibraryAssets())if(assetViews.get(a.id)?.querySelector('img')?._previewPending)needed.add(a.id);
 if(state.backgroundConfig?.assetId&&$('#backgroundLayer').querySelector('img')?._previewPending)needed.add(state.backgroundConfig.assetId);
 previewQueue=[...needed].map(id=>index.getAsset(id)).filter(a=>a&&!previewPending.has(a.id)&&previewFailed.get(a.id)!==a.src).slice(0,24);
 if(previewQueue.length&&!previewTimer)previewTimer=setTimeout(runPreview,200);
}
async function runPreview(){
 previewTimer=null;if(drag||pageDrag||gesture||fontPreview||importBusy||exporting){previewTimer=setTimeout(runPreview,250);return}
 const asset=previewQueue.shift();if(!asset)return;
 if(!previewPending.has(asset.id)&&ensureScene().getAsset(asset.id)===asset){
  previewPending.add(asset.id);const result=await previews.prepare(asset);previewPending.delete(asset.id);
  if(!result.ready)previewFailed.set(asset.id,asset.src);previewDirty=true;flushPreviewSources();
 }
 if(previewQueue.length){if(!previewTimer)previewTimer=setTimeout(runPreview,100)}else queuePreviews();
}

const TOOLTIP_ID='studio-button-tip';
let tipNode=null,tipTarget=null,tipTimer=0,tipHideTimer=0;
function tooltipButton(target){
 const button=target?.closest?.('button');
 return button&&!button.hidden?button:null;
}
function hideTooltip(){
 clearTimeout(tipTimer);clearTimeout(tipHideTimer);
 if(tipNode)tipNode.hidden=true;
 if(tipTarget){
  const ids=(tipTarget.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==TOOLTIP_ID);
  if(ids.length)tipTarget.setAttribute('aria-describedby',ids.join(' '));else tipTarget.removeAttribute('aria-describedby');
 }
 tipTarget=null;
}
function showTooltip(button){
 if(tipTarget!==button||!button.isConnected)return;
 const text=button.dataset.tip||button.getAttribute('aria-label')||button.textContent.trim();
 if(!text||text.length>90)return;
 if(!tipNode){
  tipNode=document.createElement('div');
  tipNode.id=TOOLTIP_ID;tipNode.className='studio-tooltip';tipNode.setAttribute('role','tooltip');
 }
 const host=button.closest('dialog[open]')||document.body;
 if(tipNode.parentNode!==host)host.append(tipNode);
 tipNode.textContent=text;
 tipNode.hidden=false;
 const bounds=button.getBoundingClientRect(),box=tipNode.getBoundingClientRect();
 const center=bounds.left+bounds.width/2;
 const left=Math.max(8,Math.min(window.innerWidth-box.width-8,center-box.width/2));
 const above=bounds.top>box.height+16;
 const top=above?bounds.top-box.height-8:Math.min(window.innerHeight-box.height-8,bounds.bottom+8);
 tipNode.style.left=left+'px';tipNode.style.top=Math.max(8,top)+'px';
 tipNode.style.setProperty('--tip-arrow',Math.max(9,Math.min(box.width-9,center-left))+'px');
 tipNode.dataset.side=above?'top':'bottom';
 if(text!==button.getAttribute('aria-label')&&text!==button.textContent.trim()){
  const description=button.getAttribute('aria-describedby');
  button.setAttribute('aria-describedby',description?description+' '+TOOLTIP_ID:TOOLTIP_ID);
 }
}
function scheduleTooltip(button,delay){
 if(!button||button===tipTarget)return;
 hideTooltip();
 tipTarget=button;
 tipTimer=setTimeout(()=>showTooltip(button),delay);
}
document.addEventListener('pointerover',event=>{
 if(event.pointerType==='touch')return;
 if(tipNode?.contains(event.target)){clearTimeout(tipHideTimer);return}
 const button=tooltipButton(event.target);
 if(button&&button===tipTarget){clearTimeout(tipHideTimer);return}
 if(button&&!button.contains(event.relatedTarget))scheduleTooltip(button,420);
});
document.addEventListener('pointerout',event=>{
 if(!tipTarget||(!tipTarget.contains(event.target)&&!tipNode?.contains(event.target)))return;
 if(tipTarget.contains(event.relatedTarget)||tipNode?.contains(event.relatedTarget))return;
 clearTimeout(tipTimer);
 tipHideTimer=setTimeout(hideTooltip,130);
});
document.addEventListener('focusin',event=>{
 const button=tooltipButton(event.target);
 if(button?.matches(':focus-visible'))scheduleTooltip(button,120);
});
document.addEventListener('focusout',event=>{if(tipTarget?.contains(event.target))hideTooltip()});
document.addEventListener('pointerdown',hideTooltip,true);
document.addEventListener('dragstart',hideTooltip,true);
document.addEventListener('scroll',hideTooltip,true);
document.addEventListener('close',hideTooltip,true);
window.addEventListener('resize',hideTooltip);
window.addEventListener('blur',hideTooltip);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&tipNode&&!tipNode.hidden){
  hideTooltip();
  event.preventDefault();event.stopPropagation();
 }
},true);

function notify(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').style.display='none',4200)}
function checkpoint(){if(pageDrag)endPageDrag();closeFontPicker();if(drag)cancelDrag();finishCrop(false,false);stopVideoPreview();commitGesture();history.push(clone(state));if(history.length>40)history.shift();future=[];updateUndo()}
function updateUndo(){$('#undo').disabled=!history.length;$('#redo').disabled=!future.length}
function changed(mask=DIRTY.ALL){if(drag)cancelDrag();if(mask&DIRTY.SCENE)sceneGeometryDirty=true;invalidateRender(mask);scheduleSave()}
function scheduleSave(){saveDirty=true;saveRevision++;clearTimeout(saveTimer);$('#saveStatus').textContent='儲存中…';saveTimer=setTimeout(()=>{saveTimer=null;save()},1500)}
function localProjectSnapshot(){
 const items=cropSession?state.items.map(item=>item===cropSession.item?cropSession.before:item):state.items;
 return clone({...state,items,localStorageFormat:2,localRevision:uid(),assets:state.assets.map(a=>({id:a.id,name:a.name,width:a.width,height:a.height}))});
}
function disablePersistence(){clearTimeout(saveTimer);saveTimer=null;if(db){db.close();db=null}}
async function save(){
 const revision=saveRevision;
 if(drag||pageDrag||gesture||fontPreview||importBusy||exporting||saving){scheduleSave();return}
 if(!db){$('#saveStatus').textContent='尚未儲存';return}
 saving=true;const assets=state.assets.slice(),ids=new Set(assets.map(a=>a.id)),pending=assets.filter(a=>persistedSources.get(a.id)!==a.src);
 let conflict=false;
 try{
  const snapshot=localProjectSnapshot();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['projects','assets'],'readwrite'),projects=tx.objectStore('projects'),store=tx.objectStore('assets'),request=projects.get('current');
   request.onsuccess=()=>{
    if((request.result?.localRevision||null)!==lastSavedRevision){conflict=true;tx.abort();return}
    for(const a of pending)store.put(a,a.id);
    for(const id of persistedIds)if(!ids.has(id))store.delete(id);
    projects.put(snapshot,'current');
   };
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('儲存已取消'));
  });
  lastSavedRevision=snapshot.localRevision;
  for(const a of pending)persistedSources.set(a.id,a.src);
  for(const id of [...persistedIds])if(!ids.has(id)){persistedSources.delete(id);persistedIds.delete(id)}
  ids.forEach(id=>persistedIds.add(id));
  if(revision===saveRevision)saveDirty=false;$('#saveStatus').textContent=saveDirty?'儲存中…':'已儲存於瀏覽器';
 }catch(error){
  if(conflict){disablePersistence();$('#saveStatus').textContent='其他分頁已有更新';notify('另一分頁已更新本機專案，已暫停自動儲存。請先另存專案 JSON，再重新整理。')}
  else{$('#saveStatus').textContent='儲存失敗';notify('瀏覽器儲存失敗，請立即另存專案 JSON。可能已達儲存空間限制。')}
 }finally{saving=false}
}
async function hydrateLocalProject(stored){
 if(stored.localStorageFormat!==2)return validateProject(stored);
 const next={...stored,assets:[]};delete next.localStorageFormat;delete next.localRevision;
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('assets','readonly'),store=tx.objectStore('assets');let missing=false;
  stored.assets.forEach((descriptor,index)=>{
   const request=store.get(descriptor.id);request.onsuccess=()=>{const asset=request.result;if(!asset||typeof asset.src!=='string'){missing=true;return}next.assets[index]={...asset,...descriptor}};
  });
  tx.oncomplete=()=>missing?reject(Error('本機原始照片資料不完整，請開啟備份專案')):resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
 validateProject(next);for(const a of next.assets)persistedSources.set(a.id,a.src);return next;
}
async function restoreLocalProject(stored){try{return await hydrateLocalProject(stored)}catch(error){disablePersistence();throw error}}
async function readPersistedIds(){
 const keys=await new Promise((resolve,reject)=>{const tx=db.transaction('assets','readonly'),request=tx.objectStore('assets').getAllKeys();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
 keys.forEach(id=>persistedIds.add(id));
}
function assetOf(i){return ensureScene().getAsset(i.assetId)}
function geometry(i,a){const cover=Math.max(i.w/a.width,i.h/a.height),s=cover*(i.zoom||1),w=a.width*s,h=a.height*s;return {w,h,x:(i.w-w)/2+(i.panX||0),y:(i.h-h)/2+(i.panY||0)}}
function clampCrop(i){const a=assetOf(i);if(!a)return;const g=geometry(i,a);i.panX=Math.max(-(g.w-i.w)/2,Math.min((g.w-i.w)/2,i.panX||0));i.panY=Math.max(-(g.h-i.h)/2,Math.min((g.h-i.h)/2,i.panY||0))}
function makePhoto(a,x=100,y=H()*.08,w=880,h=H()*.8){return {id:uid(),type:'photo',assetId:a?.id||null,x,y,w,h,rotation:0,zoom:1,panX:0,panY:0}}
function makeText(text,x,y,w=850,h=130,size=74){return {id:uid(),type:'text',text,x,y,w,h,rotation:0,fontSize:size,color:'#303b32',align:'left',fontId:FONTS[0].id,fontWeight:400}}
function render(mask=DIRTY.ALL){
 ensureScene(!!(mask&DIRTY.SCENE));
 if(mask&DIRTY.META){$('#aspectUsage').textContent=ASPECTS[state.aspect].usage+'。'+(state.aspect==='story'?'輸出為靜態圖片，可用於限動或加入 Reels 剪輯；不是影片匯出。':'用途為排版參考，發布時請確認平台預覽。');if(document.activeElement!==$('#projectName'))$('#projectName').value=state.name;$('#aspect').value=state.aspect;updateExportInfo()}
 if(mask&DIRTY.TEMPLATES){if(!$('#builtinLayoutsPanel').hidden)renderTemplates();if(!$('#myLayoutsPanel').hidden)renderMyTemplates()}
 if(mask&DIRTY.BACKGROUND)renderBackground();
 if(mask&DIRTY.VIEWPORT)updateViewport(false);
 if(mask&(DIRTY.VIEWPORT|DIRTY.SCENE)){
  const key=state.pages+'|'+H();if(pageMarkupKey!==key){
   const emptyProject=state.pages===0;
   $('#canvasWrap').hidden=emptyProject;
   $('#firstPage').hidden=!emptyProject;
   for(const id of ['export','openPostPreview','saveMyTemplate'])$('#'+id).disabled=emptyProject;
   $('#pages').innerHTML=Array.from({length:state.pages},()=>`<div class="page" style="width:${W}px"></div>`).join('');renderPageLabels();pageMarkupKey=key;
  }
  $('#empty').hidden=state.items.length>0;syncItems();
 }
 if(mask&DIRTY.ASSETS)renderLibrary();if(mask&DIRTY.INSPECTOR)renderProperties();if(mask&DIRTY.NAV)renderNav();updateUndo();if(mask&(DIRTY.SCENE|DIRTY.ASSETS|DIRTY.BACKGROUND|DIRTY.VIEWPORT))queuePreviews();
 renderCanvasTools();
}
function renderPageLabels(){
 const labels=$('#pageLabels');
 labels.replaceChildren();
 for(let page=0;page<state.pages;page++){
  const button=document.createElement('button');
  button.type='button';
  button.className='page-label';
  button.style.width=W*zoom+'px';
  button.textContent=String(page+1).padStart(2,'0')+' / PAGE';
  button.dataset.tip='P'+(page+1)+' 的版面與頁面操作';
  button.setAttribute('aria-label','更換 P'+(page+1)+' 版面');
  button.setAttribute('aria-haspopup','dialog');
  button.onclick=()=>openPageLayout(page);
  labels.append(button);
 }
}
function itemElement(i){let el=document.createElement('div');el.className='item'+(i.id===selected?' selected':'')+(crop&&i.id===selected?' cropping':'');el.dataset.id=i.id;el.setAttribute('tabindex','0');el.setAttribute('role','button');el.setAttribute('aria-label',i.type==='photo'?'照片外框，雙擊調整裁切':'文字：'+i.text);el.style.cssText=`left:0;top:0;width:${i.w}px;height:${i.h}px;transform:translate(${i.x}px,${i.y}px) rotate(${i.rotation}deg)`;
 if(i.type==='photo'){const box=document.createElement('div');box.className='photo-content';let a=assetOf(i);if(a){let g=geometry(i,a),img=document.createElement('img');img.loading='lazy';img.decoding='async';setPreviewSource(img,a);img.alt='';img.draggable=false;img.style.cssText=`width:${g.w/(i.zoom||1)}px;height:${g.h/(i.zoom||1)}px;left:0;top:0;transform-origin:0 0;transform:translate(${g.x}px,${g.y}px) scale(${i.zoom||1})`;box.append(img)}else{box.style.cssText='background:#dedfd3;display:flex;align-items:center;justify-content:center;color:#919b85;font-size:42px';const order='';box.classList.add('slot-order');let badge=document.createElement('b');badge.textContent=order;box.append(badge,document.createTextNode('加入照片'));}el.append(box)}else{const txt=document.createElement('div');txt.className='text-content';txt.textContent=i.text;txt.style.cssText=`font-size:${i.fontSize}px;color:${i.color};text-align:${i.align};font-family:${fontOf(i).fallback};font-weight:${i.fontWeight||400}`;el.append(txt)}
 if(i.id===selected&&!crop)['n','e','s','w','nw','ne','sw','se'].forEach(c=>{let h=document.createElement('span');h.className='handle '+c;h.dataset.handle=c;el.append(h)});
 el.addEventListener('pointerdown',startDrag);
 el.addEventListener('click',e=>{if(swapSource){e.stopPropagation();exchangeWith(el.dataset.id)}});
 el.addEventListener('dblclick',e=>{
  e.stopPropagation();
  const item=ensureScene().getItem(el.dataset.id);
  if(!item||e.target?.dataset?.handle)return;
  if(selected!==item.id)finishCrop(false,false);
  selected=item.id;
  if(item.type==='text'){syncSelection();$('#textValue')?.focus();return}
  if(assetOf(item))startCrop(item);
  else choosePhoto(item);
 });
 el.addEventListener('keydown',e=>{if(e.key==='Enter'){if(swapSource){e.preventDefault();exchangeWith(el.dataset.id)}else{selected=el.dataset.id;syncSelection()}}});
 return el;
}
// Keep image elements alive across edits; changing a position never reloads the image.
function writeStyle(style,key,value){if(style[key]!==value)style[key]=value}
function syncItems(){
 const visible=viewportItems(),parent=$('#items'),ids=new Set(visible.map(i=>i.id)),orders=emptySlotOrders();
 for(const [id,el] of itemViews)if(!ids.has(id)){el.remove();itemViews.delete(id)}
 let cursor=parent.firstElementChild;
 for(const i of visible){
  let el=itemViews.get(i.id);
  if(!el||el.dataset.type!==i.type||(i.type==='photo'&&el.dataset.asset!==(i.assetId||''))){
   const next=itemElement(i);next.dataset.type=i.type;next.dataset.asset=i.assetId||'';
   if(el){if(cursor===el)cursor=next;el.replaceWith(next)}
   el=next;itemViews.set(i.id,el);
  }
  if(el!==cursor)parent.insertBefore(el,cursor||null);
  cursor=el.nextElementSibling;
  updateItemNode(i,false);const a=i.type==='photo'?assetOf(i):null,img=a?el.querySelector('img'):null;if(img)setPreviewSource(img,a);updateSelectionNode(el,i,orders);
 }
 selectionViewId=selected;
}
function updateItemNode(i,inspector=true){
 if(inspector)sceneGeometryDirty=true;
 const el=itemViews.get(i.id)||$(`#items [data-id="${i.id}"]`);if(!el)return;
 writeStyle(el.style,'width',i.w+'px');writeStyle(el.style,'height',i.h+'px');
 writeStyle(el.style,'transform',`translate(${i.x}px,${i.y}px) rotate(${i.rotation}deg)`);
 const content=el.querySelector(i.type==='photo'?'.photo-content':'.text-content');if(content)writeStyle(content.style,'clipPath',i.clipPolygon?'polygon('+i.clipPolygon.map(p=>p.map(v=>v*100+'%').join(' ')).join(',')+')':'');
 if(i.type==='photo'){
  const img=el.querySelector('img'),a=assetOf(i);
  if(img&&a){
   const g=geometry(i,a),z=i.zoom||1;
   const resize=media=>{
    writeStyle(media.style,'width',g.w/z+'px');
    writeStyle(media.style,'height',g.h/z+'px');
    writeStyle(media.style,'transform',`translate(${g.x}px,${g.y}px) scale(${z})`);
   };
   resize(img);
   if(playingVideo?.item===i)resize(playingVideo.node);
  }
 }else{
  const text=el.querySelector('.text-content');
  if(text){if(text.textContent!==i.text)text.textContent=i.text;for(const [key,value] of Object.entries({fontSize:i.fontSize+'px',fontFamily:fontOf(i).fallback,fontWeight:String(i.fontWeight||400),color:i.color,textAlign:i.align}))writeStyle(text.style,key,value)}
 }
 if(i.type==='photo'&&content){
  let mat=content.querySelector('.photo-mat');
  if(!mat&&i.mat>0){mat=document.createElement('div');mat.className='photo-mat';content.append(mat)}
  if(mat){
   const width=borderWidth(i);
   writeStyle(mat.style,'borderWidth',width+'px');
   writeStyle(mat.style,'borderColor',i.matColor||'#fffdf8');
   writeStyle(mat.style,'borderStyle',i.matStyle==='double'&&width>=3?'double':'solid');
  }
 }
 if(inspector)syncInspector(i);
}
function syncInspector(i){
 for(const [id,key] of Object.entries({posX:'x',posY:'y',sizeW:'w',sizeH:'h',rotation:'rotation',matSize:'mat',matColor:'matColor',fontSize:'fontSize',textColor:'color',textAlign:'align',textValue:'text'})){
  const control=$('#'+id);if(control&&i[key]!==undefined&&document.activeElement!==control){const value=i[key];if(String(control.value)!==String(value))control.value=value}
 }
 if(i.type==='photo')for(const id of ['cropZoom','cropZoomNumber']){const input=$('#'+id);if(input&&document.activeElement!==input)input.value=Math.round((i.zoom||1)*100)}
 if(i.type==='photo'){
  setEditModeBadge($('#inspectorEditMode'),true);
  $('#frameGeometry').hidden=crop;
  $('#photoBorderControls').hidden=crop;
  $('#matEnabled').checked=i.mat>0;
  $('#matOptions').hidden=!(i.mat>0);
  $('#matStyle').value=i.matStyle||'solid';
  syncBorderColors(i);
  const button=$('#cropToggle');
  if(i.assetId&&button)button.textContent=crop?'完成裁切':'進入圖片裁切';
 }
}
function beginGesture(){closeFontPicker();if(!gesture){clearTimeout(saveTimer);saveTimer=null;const i=getItem();gesture={item:i?clone(i):null,id:i?.id,background:state.background,backgroundConfig:clone(state.backgroundConfig)}}}
function updateSelectionNode(el,i,orders){
 const active=i.id===selected;
 el.classList.toggle('selected',active);el.classList.toggle('cropping',active&&crop);
 const handles=el.querySelectorAll('.handle');
 if((!active||crop)&&handles.length)handles.forEach(h=>h.remove());
 else if(active&&!crop&&!handles.length)for(const corner of ['n','e','s','w','nw','ne','sw','se']){const h=document.createElement('span');h.className='handle '+corner;h.dataset.handle=corner;el.append(h)}
 if(i.type==='photo'&&!i.assetId){const badge=el.querySelector('.slot-order b');if(badge)badge.textContent=(orders||emptySlotOrders()).get(i.id)}
}
function setEditModeBadge(badge,show){
 badge.hidden=!show;
 if(!show)return;
 const mode=crop?'crop':'frame',label=crop?'圖片裁切':'調整外框';
 if(badge.dataset.mode!==mode)badge.dataset.mode=mode;
 if(badge.textContent!==label)badge.textContent=label;
}
function renderCanvasTools(){
 const item=getItem(),photo=item?.type==='photo',asset=photo?assetOf(item):null,filled=!!asset;
 if(playingVideo&&(playingVideo.item!==item||playingVideo.asset!==asset||playingVideo.view!==itemViews.get(item.id)))stopVideoPreview();
 if(swapSource&&(swapSource!==item||crop))swapSource=null;
 const swapButton=$('#frameSwapAction');
 swapButton.hidden=!filled||crop;
 const swapLabel=swapSource?'取消交換':'交換素材';
 if(swapButton.textContent!==swapLabel)swapButton.textContent=swapLabel;
 const videoButton=$('#frameVideoAction');
 videoButton.hidden=!isVideo(asset)||crop;
 const videoLabel=playingVideo?'停止預覽':'播放影片';
 if(videoButton.textContent!==videoLabel)videoButton.textContent=videoLabel;
 $('#framePhotoAction').hidden=!photo||crop;
 const photoButton=$('#framePhotoAction'),photoLabel=filled?'替換素材':'加入照片或影片';
 if(photoButton.textContent!==photoLabel)photoButton.textContent=photoLabel;
 $('#frameCropAction').hidden=!filled||crop;
 $('#doneCrop').hidden=!crop;
 $('#cancelCrop').hidden=!crop;
 setEditModeBadge($('#canvasEditMode'),photo);
 const hint=$('#modeHint');
 const message=crop?'拖曳改取景，外框固定':'拖曳移動 · 拉邊或角縮放';
 const help=swapSource?'點選另一個已有素材的框 · Esc 取消':!item?'選取畫布上的物件開始編輯':photo&&!filled?'雙擊空框加入素材 · '+message:message;
 if(hint.textContent!==help)hint.textContent=help;
}
function stopVideoPreview(){
 if(!playingVideo)return;
 const {node}=playingVideo;
 playingVideo=null;
 releaseVideo(node);
 if(node._driveUrl)URL.revokeObjectURL(node._driveUrl);
 node.remove();
}
async function toggleVideoPreview(){
 if(playingVideo){stopVideoPreview();renderCanvasTools();return}
 const item=getItem(),asset=item&&assetOf(item),view=item&&itemViews.get(item.id);
 const content=view?.querySelector('.photo-content'),poster=content?.querySelector('img');
 if(!isVideo(asset)||!poster||exporting||crop)return;
 const node=createVideo();
 node.className='video-preview';
 node.style.cssText=poster.style.cssText;
 node.loop=true;
 if(!linkedOnly(asset))node.src=asset.src;
 content.insertBefore(node,content.querySelector('.photo-mat'));
 playingVideo={item,asset,view,node};
 renderCanvasTools();
 try{
  if(linkedOnly(asset)){
   const {blob}=await window.StudioDrive.original(asset.drive);
   if(playingVideo?.node!==node)return;
   node._driveUrl=URL.createObjectURL(blob);node.src=node._driveUrl;
  }
  await node.play();
 }catch(error){
  if(playingVideo?.node===node){stopVideoPreview();renderCanvasTools();notify('無法播放「'+asset.name+'」：'+error.message)}
 }
}
function choosePhoto(item){
 if(item?.type!=='photo')return;
 importIntent={project:state,frameId:item.id,replace:!!assetOf(item)};
 $('#photoInput').click();
}
function startCrop(item,refresh=true){
 stopVideoPreview();
 if(!item||item.type!=='photo'||!assetOf(item))return;
 if(cropSession?.item!==item){
  finishCrop(false,false);
  commitGesture();
  cropSession={item,before:clone(item)};
 }
 crop=true;
 if(refresh)syncSelection();
}
function finishCrop(cancel=false,refresh=true){
 if(!cropSession&&!crop)return;
 const session=cropSession;
 cropSession=null;
 crop=false;
 if(session&&itemChanged(session.item,session.before)){
  if(cancel){
   const {zoom,panX,panY}=session.before;
   Object.assign(session.item,{zoom,panX,panY});
   updateItemNode(session.item,false);
   for(const id of ['cropZoom','cropZoomNumber']){const control=$('#'+id);if(control)control.value=Math.round(zoom*100)}
  }else{
   pushPatch([session.before]);
   scheduleSave();
  }
 }
 if(refresh)syncSelection();
}
function syncSelection(){
 if(cropSession&&cropSession.item.id!==selected)finishCrop(false,false);
 if(fontPreview&&(fontPreview.item.id!==selected||fontPreview.project!==state))closeFontPicker();
 const selectionChanged=selectionViewId!==selected,index=ensureScene();
 for(const id of new Set([selectionViewId,selected])){
  const el=itemViews.get(id),item=index.getItem(id);
  if(el&&item)updateSelectionNode(el,item);
 }
 selectionViewId=selected;
 if(selectionChanged&&!drag)invalidateRender(DIRTY.SCENE);
 if(index.getItem(selected)?.type==='photo'&&$('#inspectorPanel').hidden)showPanel('right','inspector');
 renderProperties();
 renderCanvasTools();
}
function waitForInteraction(){return drag||pageDrag||gesture?new Promise(resolve=>interactionWaiters.add(resolve)):Promise.resolve()}
function releaseInteractionWaiters(){if(!drag&&!pageDrag&&!gesture){for(const resolve of interactionWaiters)resolve();interactionWaiters.clear()}}
function pushPatch(items=[],background){
 const entry={[HISTORY_PATCH]:true,items:items.map(clone)};if(background){entry.hasBackground=true;entry.background=background.background;entry.backgroundConfig=clone(background.backgroundConfig)}
 history.push(entry);if(history.length>40)history.shift();future=[];updateUndo();
}
function checkpointItem(i){closeFontPicker();if(drag)cancelDrag();finishCrop();commitGesture();pushPatch([i])}
function commitGesture(){
 if(!gesture){releaseInteractionWaiters();return}
 const before=gesture;gesture=null;const current=before.id?ensureScene().getItem(before.id):null;
 const itemChange=before.item&&current&&JSON.stringify(before.item)!==JSON.stringify(current);
 const backgroundChange=before.background!==state.background||JSON.stringify(before.backgroundConfig)!==JSON.stringify(state.backgroundConfig);
 if(itemChange||backgroundChange){pushPatch(itemChange?[before.item]:[],backgroundChange?before:null);scheduleSave()}
 if(saveDirty&&!saveTimer)scheduleSave();flushPreviewSources();releaseInteractionWaiters();
}
function bindLive(control,apply,refresh=()=>{}){control.addEventListener('input',()=>{beginGesture();apply(control.value);refresh()});control.addEventListener('change',()=>{apply(control.value);refresh();commitGesture()});control.addEventListener('blur',commitGesture)}


function cancelFontPreview(restore=true){
 ++fontPreviewGeneration;clearTimeout(fontPreviewTimer);fontPreviewTimer=0;if(fontPreviewFrame)cancelAnimationFrame(fontPreviewFrame);fontPreviewFrame=0;
 const before=fontPreview;fontPreview=null;
 if(restore&&before&&before.project===state){writeStyle(before.node.style,'fontFamily',fontOf(before.item).fallback);writeStyle(before.node.style,'fontWeight',String(before.item.fontWeight||400))}
}
function closeFontPicker(focus=false){
 const wasPreviewing=!!fontPreview;cancelFontPreview();const menu=$('#fontPickerMenu'),button=$('#fontPickerButton');if(menu)menu.hidden=true;if(button){button.setAttribute('aria-expanded','false');if(focus)button.focus()}
 const item=getItem();if(item?.type==='text'&&inspectorItem===item)refreshFontControls(item);
 if(wasPreviewing)flushPreviewSources();
}
function previewFont(item,id){
 if(exporting||drag||gesture||getItem()!==item||item.type!=='text')return;
 if(fontPreview?.item===item&&fontPreview.id===id)return;
 cancelFontPreview(false);const f=FONTS.find(f=>f.id===id),node=itemViews.get(item.id)?.querySelector('.text-content');if(!f||!node)return;
 const weight=supportedWeight(f,item.fontWeight),token=fontPreviewGeneration,project=state,text=item.text;
 const attempt=fontPreview={item,id,node,project};
 const current=()=>fontPreview===attempt&&token===fontPreviewGeneration&&project===state&&getItem()===item&&item.text===text&&!exporting&&!drag&&!gesture;
 const paint=()=>{if(!current())return;if(fontPreviewFrame)cancelAnimationFrame(fontPreviewFrame);fontPreviewFrame=requestAnimationFrame(()=>{fontPreviewFrame=0;if(!current())return;writeStyle(node.style,'fontFamily',f.fallback);writeStyle(node.style,'fontWeight',String(weight));$('#fontStatus').textContent='預覽「'+f.label+'」・點選或 Enter 套用，Esc 取消';$('#fontCoverage').textContent=f.coverageNote||''})};
 const ready=(!f.lazy&&f.source!=='remote')||window.StudioFontLoader.isReady?.(id,text,weight);
 if(ready){paint();return}
 fontPreviewFrame=requestAnimationFrame(()=>{fontPreviewFrame=0;if(current()){writeStyle(node.style,'fontFamily',fontOf(item).fallback);writeStyle(node.style,'fontWeight',String(item.fontWeight||400))}});
 $('#fontStatus').textContent=(f.lazy?'正在準備離線字體「':'停留後載入「')+f.label+'」預覽；目前字體保留';
 fontPreviewTimer=setTimeout(async()=>{fontPreviewTimer=0;if(!current())return;try{await window.StudioFontLoader.ensure(id,text,weight);paint()}catch(error){if(current())$('#fontStatus').textContent='預覽載入失敗，原字體保留；點選可重試。'+error.message}},f.lazy?70:180);
}
function highlightFont(index,scroll=false){
 if(!fontMenuChoices.length)return;fontMenuIndex=(index+fontMenuChoices.length)%fontMenuChoices.length;
 fontMenuActive?.setAttribute('aria-selected','false');fontMenuActive=$('#fontChoice-'+fontMenuChoices[fontMenuIndex].id);fontMenuActive?.setAttribute('aria-selected','true');
 $('#fontPickerSearch').setAttribute('aria-activedescendant','fontChoice-'+fontMenuChoices[fontMenuIndex].id);if(scroll)fontMenuActive?.scrollIntoView?.({block:'nearest'});
 const item=getItem();if(item)previewFont(item,fontMenuChoices[fontMenuIndex].id);
}
function rememberFont(id){
 recentFonts=[id,...recentFonts.filter(fontId=>fontId!==id)].slice(0,5);
 try{window.localStorage.setItem(RECENT_FONT_KEY,JSON.stringify(recentFonts))}catch{}
}
function renderFontChoices(item){
 const category={sans:'黑體',serif:'明體 宋體',rounded:'圓體',handwriting:'手寫',kai:'楷書',brush:'毛筆',pixel:'像素',fangsong:'仿宋'};const q=$('#fontPickerSearch').value.trim().toLowerCase();fontMenuChoices=FONTS.filter(f=>!q||(f.label+' '+f.id+' '+(category[f.category]||'')).toLowerCase().includes(q));if(!q&&recentFonts.length){const order=new Map(recentFonts.map((id,index)=>[id,index]));fontMenuChoices.sort((a,b)=>(order.get(a.id)??FONTS.length)-(order.get(b.id)??FONTS.length))}fontMenuIndex=-1;fontMenuActive=null;const list=$('#fontPickerList');list.replaceChildren();$('#fontPickerSearch').setAttribute('aria-activedescendant','');cancelFontPreview();
 for(const [index,f] of fontMenuChoices.entries()){
  const option=document.createElement('button');option.type='button';option.id='fontChoice-'+f.id;option.className='font-choice';option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.textContent=f.label;
  const source=document.createElement('small');source.textContent=!q&&recentFonts.includes(f.id)?'最近使用':(category[f.category]?.split(' ')[0]||'')+'・'+(f.source==='remote'?'線上':f.source==='bundled'?'內建':'系統');option.append(source);
  option.onpointerenter=()=>highlightFont(index);option.onfocus=()=>highlightFont(index);option.onclick=()=>{closeFontPicker();void selectFont(item,f.id)};list.append(option);
 }
 if(!fontMenuChoices.length){const hint=document.createElement('p');hint.className='muted small';hint.textContent='沒有符合的字體';list.append(hint)}
}
function openFontPicker(item){
 if(exporting)return;commitGesture();++fontSelectionGeneration;fontAttempt=null;$('#fontPickerMenu').hidden=false;$('#fontPickerButton').setAttribute('aria-expanded','true');$('#fontPickerSearch').value='';renderFontChoices(item);$('#fontPickerSearch').focus();
 $('#fontStatus').textContent='滑過字體或用方向鍵原位預覽；點選或 Enter 套用，Esc 取消。';
}
function fontPickerKey(e){
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeFontPicker(true);return}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){e.preventDefault();e.stopPropagation();highlightFont(e.key==='Home'?0:e.key==='End'?fontMenuChoices.length-1:fontMenuIndex<0?(e.key==='ArrowDown'?0:fontMenuChoices.length-1):fontMenuIndex+(e.key==='ArrowDown'?1:-1),true)}
 if(e.key==='Enter'&&fontMenuIndex>=0){e.preventDefault();e.stopPropagation();const item=getItem(),id=fontMenuChoices[fontMenuIndex].id;closeFontPicker(true);if(item)void selectFont(item,id)}
}
window.addEventListener('blur',()=>closeFontPicker());document.addEventListener('visibilitychange',()=>{if(document.hidden)closeFontPicker()});
document.addEventListener('pointerdown',e=>{const menu=$('#fontPickerMenu'),wrap=$('#fontPickerWrap');if(menu&&!menu.hidden&&wrap&&!wrap.contains?.(e.target))closeFontPicker()});
function refreshFontControls(i){
 const f=fontOf(i),attempt=fontAttempt?.item===i&&fontAttempt.project===state?fontAttempt:null;
 const picker=$('#fontFamily'),weight=$('#fontWeight');
 const button=$('#fontPickerButton');if(button)button.textContent=(attempt?.status==='loading'?FONTS.find(f=>f.id===attempt.id)?.label:f.label)+' ▾';
 picker.value=attempt?.status==='loading'?attempt.id:f.id;
 if(weight.dataset.fontId!==f.id){weight.replaceChildren();for(const w of f.weights){const option=document.createElement('option');option.value=w;option.textContent=w===400?'標準 400':w===700?'粗體 700':String(w);weight.append(option)}weight.dataset.fontId=f.id}
 weight.value=i.fontWeight||f.weights[0];
 $('#fontCoverage').textContent=(FONTS.find(font=>font.id===attempt?.id)||f).coverageNote||'';
 $('#retryFont').hidden=!attempt?.error&&f.source!=='remote'&&!f.lazy;$('#retryFont').disabled=attempt?.status==='loading';
 const applyAll=$('#applyFontAll');
 applyAll.disabled=attempt?.status==='loading';
 applyAll.textContent=attempt?.batch&&attempt.status==='loading'?'正在套用字體…':'全文套用字體';
 $('#retryFont').textContent=attempt?.error?'重試載入所選字體':'重新載入目前字體';updateFontStatus(i);
}
function updateFontStatus(i,message){
 const el=$('#fontStatus');if(!el)return;
 const attempt=fontAttempt?.item===i&&fontAttempt.project===state?fontAttempt:null;
 const f=FONTS.find(font=>font.id===attempt?.id)||fontOf(i);
 const status=attempt?.status||window.StudioFontLoader.status(f.id);el.dataset.status=status;
 el.textContent=message||(attempt?.error?'載入失敗，已保留原字體。'+attempt.error:status==='loading'?'正在載入「'+f.label+'」…':f.source==='remote'?(status==='ready'?'字體已載入':'線上字體，需要網路'):(f.source==='bundled'?'內建離線字體・優先使用本機安裝':'系統字體，依裝置安裝情況顯示'));
}
async function selectFont(item,id){
 closeFontPicker();if(exporting)return;const token=++fontSelectionGeneration,project=state,f=FONTS.find(font=>font.id===id);if(!f)return;
 fontAttempt={token,project,item,id,status:'loading',error:null};refreshFontControls(item);
 try{
  await window.StudioFontLoader.ensure(id,item.text,supportedWeight(f,item.fontWeight));
  await waitForInteraction();
  if(exporting||token!==fontSelectionGeneration||state!==project||getItem()!==item||!state.items.includes(item)){if(fontAttempt?.token===token)fontAttempt=null;return}
  if(item.fontId!==id)checkpointItem(item);item.fontId=id;item.fontWeight=supportedWeight(f,item.fontWeight);fontAttempt=null;rememberFont(id);
  updateItemNode(item);refreshFontControls(item);scheduleSave();
 }catch(error){
  if(token!==fontSelectionGeneration||state!==project||getItem()!==item){if(fontAttempt?.token===token)fontAttempt=null;return}
  fontAttempt={token,project,item,id,status:'error',error:error.message};refreshFontControls(item);notify('字體載入失敗，已保留原字體。'+error.message);
 }
}
async function applyFontToAll(source){
 if(exporting||getItem()!==source||(fontAttempt?.item===source&&fontAttempt.status==='loading'))return;
 closeFontPicker();
 commitGesture();
 const project=state,font=fontOf(source),token=++fontSelectionGeneration;
 const plan=()=>{
  const targets=[];
  for(const item of project.items){
   if(item.type!=='text')continue;
   const weight=supportedWeight(font,item.fontWeight);
   if(item.fontId!==font.id||item.fontWeight!==weight)targets.push({item,weight,text:item.text});
  }
  return targets;
 };
 const targets=plan();
 if(!targets.length){notify('全部文字已使用「'+font.label+'」');return}
 fontAttempt={token,project,item:source,id:font.id,status:'loading',batch:true};
 refreshFontControls(source);
 try{
  const groups=usedFontGroups(targets.map(({text,weight})=>({type:'text',text,fontId:font.id,fontWeight:weight})));
  await Promise.all(groups.map(group=>window.StudioFontLoader.ensure(font.id,group.text,group.weight)));
  await waitForInteraction();
  if(exporting||project!==state||token!==fontSelectionGeneration||getItem()!==source||fontOf(source)!==font)return;
  const current=plan();
  if(current.length!==targets.length||current.some((target,n)=>target.item!==targets[n].item||target.weight!==targets[n].weight||target.text!==targets[n].text)){
   notify('文字內容已更新，請再按一次套用字體');
   return;
  }
  pushPatch(targets.map(({item})=>item));
  for(const {item,weight} of targets){item.fontId=font.id;item.fontWeight=weight}
  rememberFont(font.id);
  invalidateRender(DIRTY.SCENE|DIRTY.INSPECTOR);
  scheduleSave();
  notify('已將「'+font.label+'」套用到全部文字');
 }catch(error){
  if(project===state&&token===fontSelectionGeneration)notify('字體載入失敗，已保留原字體。'+error.message);
 }finally{
  if(fontAttempt?.token===token)fontAttempt=null;
  if(getItem()===source&&project===state&&token===fontSelectionGeneration)refreshFontControls(source);
 }
}
function usedFontGroups(items=state.items){
 const groups=new Map();
 for(const item of items){
  if(item.type!=='text')continue;
  const id=item.fontId,weight=item.fontWeight||400,key=id+':'+weight;
  if(!groups.has(key))groups.set(key,{id,weight,chars:new Set()});
  const {chars}=groups.get(key);
  for(const char of item.text||'繁體中文')chars.add(char);
 }
 return [...groups.values()].map(({id,weight,chars})=>({id,weight,text:[...chars].join('')}));
}
async function restoreFonts(){
 const project=state,token=++fontRestoreGeneration,selectionToken=fontSelectionGeneration,used=usedFontGroups().filter(group=>(FONTS.find(f=>f.id===group.id)?.source==='remote'||FONTS.find(f=>f.id===group.id)?.lazy));if(!used.length)return;
 const results=await Promise.allSettled(used.map(group=>window.StudioFontLoader.ensure(group.id,group.text,group.weight)));if(state!==project||token!==fontRestoreGeneration||selectionToken!==fontSelectionGeneration)return;
 if(results.some(result=>result.status==='rejected'))notify('部分字體載入失敗；預覽可能使用備援字體，請重新載入後重試。');if(getItem()?.type==='text')updateFontStatus(getItem());
}

function removeAsset(id){
 if(exporting||importBusy)return;
 const asset=ensureScene().getAsset(id);
 if(!asset)return;
 const frames=state.items.filter(item=>item.type==='photo'&&item.assetId===id);
 const bg=state.backgroundConfig,background=bg?.mode==='image'&&bg.assetId===id;
 const impacts=[];
 if(frames.length)impacts.push(`${frames.length} 個照片框會變回空框`);
 if(background)impacts.push('圖片背景會改回純色');
 if(impacts.length&&!confirm(`移除「${asset.name}」？${impacts.join('，')}。可按復原還原。`))return;
 checkpoint();
 for(const frame of frames)Object.assign(frame,{assetId:null,zoom:1,panX:0,panY:0});
 if(bg?.assetId===id){
  state.backgroundConfig={...state.backgroundConfig,assetId:null,mode:background?'solid':bg.mode};
  delete state.backgroundConfig.sourceWidth;
  delete state.backgroundConfig.sourceOffset;
 }
 state.assets=state.assets.filter(item=>item.id!==id);
 previews.prune(state.assets);
 previewFailed.delete(id);
 changed(DIRTY.ASSETS|DIRTY.SCENE|DIRTY.INSPECTOR|DIRTY.BACKGROUND);
 notify('已移除素材「'+asset.name+'」，可按復原還原');
}
function createAssetTile(id){
 const tile=document.createElement('div');
 tile.className='asset-tile';
 const add=document.createElement('button');
 add.type='button';add.className='asset';add.draggable=true;
 const img=document.createElement('img');
 img.draggable=false;img.loading='lazy';img.decoding='async';
 const caption=document.createElement('span');
 caption.className='asset-label';caption.textContent='原始素材';
 add.append(img,caption);
 add.ondragstart=e=>e.dataTransfer.setData('application/x-sequence-asset',id);
 add.onclick=()=>{const asset=ensureScene().getAsset(id);if(asset)addAsset(asset)};
 const remove=document.createElement('button');
 remove.type='button';remove.className='asset-remove';remove.textContent='×';
 remove.onclick=()=>removeAsset(id);
 tile.append(add,remove);
 return tile;
}
function renderLibrary(){
 const lib=$('#photoLibrary'),ids=new Set(state.assets.map(asset=>asset.id));
 for(const [id,tile] of assetViews)if(!ids.has(id)){tile.remove();assetViews.delete(id)}
 let cursor=lib.firstElementChild;
 for(const asset of state.assets){
  let tile=assetViews.get(asset.id);
  if(!tile){
   tile=createAssetTile(asset.id);
   assetViews.set(asset.id,tile);
  }
  const add=tile.firstElementChild,img=add.querySelector('img'),remove=add.nextElementSibling;
  if(tile._source!==asset.src){setPreviewSource(img,asset,'thumb');tile._source=asset.src}
  if(tile._name!==asset.name){
   add.dataset.tip='加入素材「'+asset.name+'」';add.setAttribute('aria-label',add.dataset.tip);img.alt=asset.name;
   remove.dataset.tip='移除素材「'+asset.name+'」';remove.setAttribute('aria-label',remove.dataset.tip);
   add.querySelector('.asset-label').textContent=asset.drive?(asset.drive.offline?'Drive · 已離線':'Drive · 連結'):isVideo(asset)?'▶ 影片':'原始素材';
   tile._name=asset.name;
  }
  if(tile!==cursor)lib.insertBefore(tile,cursor||null);
  cursor=tile.nextElementSibling;
 }
}
function updatePageControls(){
 activePage=Math.max(0,Math.min(state.pages-1,activePage));
 pageNavButtons.forEach((button,n)=>button.setAttribute('aria-current',n===activePage?'page':'false'));
 const trash=$('#deletePage');trash.disabled=!state.pages;trash.dataset.tip='刪除目前頁，也可拖入頁碼';trash.setAttribute('aria-label','刪除目前頁');$('#deletePageLabel').textContent=state.pages?'P'+(activePage+1):'';
 $('#showPageCuts').checked=showPageCuts;$('#canvas').classList.toggle('hide-page-cuts',!showPageCuts);
}
function setPageCuts(visible){
 showPageCuts=!!visible;$('#showPageCuts').checked=showPageCuts;$('#canvas').classList.toggle('hide-page-cuts',!showPageCuts);
 try{window.localStorage.setItem(CUTS_PREF_KEY,showPageCuts?'1':'0')}catch(error){}
}
function restorePageCuts(){try{showPageCuts=window.localStorage.getItem(CUTS_PREF_KEY)!=='0'}catch(error){showPageCuts=true}updatePageControls()}
function goToPage(page,behavior='smooth'){
 activePage=page;navScrollTarget=page;updatePageControls();
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)behavior='auto';
 $('#workspace').scrollTo({left:page*W*zoom,behavior});
}
function revealAddedPage(page){
 renderScheduler.flushNow();
 goToPage(page,'auto');
}
function renderNav(){
 const key=String(state.pages);
 if(navMarkupKey!==key){
  navMarkupKey=key;
  $('#pageCount').textContent=`${state.pages} 頁`;
  const nav=$('#pageNav');
  nav.replaceChildren();
  pageNavButtons=[];
  for(let page=0;page<state.pages;page++){
   const button=document.createElement('button');
   button.textContent=String(page+1).padStart(2,'0');
   button.dataset.tip='前往 P'+(page+1)+' · 可拖曳排序';
   button.setAttribute('aria-label','前往 P'+(page+1));
   button.draggable=true;
   button.ondragstart=e=>startPageDrag(e,page,button);
   button.ondragend=endPageDrag;
   button.onclick=()=>goToPage(page);
   button.ondblclick=()=>{fit('page');goToPage(page,'auto')};
   button.onkeydown=e=>{
    if(pageDrag)return;
    if(e.key==='Delete'||e.key==='Backspace'){
     e.preventDefault();e.stopPropagation();deletePage(page);
    }else if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
     e.preventDefault();e.stopPropagation();
     const target=page+(e.key==='ArrowRight'?1:-1);
     if(movePage(page,target))pageNavButtons[target]?.focus();
    }
   };
   nav.append(button);
   pageNavButtons.push(button);
  }
 }
 updatePageControls();
}
function deletePage(page=activePage,options={}){
 if(exporting||pageDrag)return false;
 if(!Number.isInteger(page)||page<0||page>=state.pages)return false;
 if(options.confirm!==false&&!confirm(state.pages===1?'刪除最後一頁？素材會保留，可復原。':'刪除 P'+(page+1)+'？後續頁面會前移。可復原。'))return false;
 checkpoint();const left=page*W,right=left+W,remaining=[];
 for(const item of state.pages===1?[]:state.items){
  const before=clipTemplateItem(item,-Infinity,left,Infinity,-Infinity),after=clipTemplateItem(item,right,Infinity,Infinity,-Infinity);
  if(before&&after){remaining.push({...item,clipPolygon:before},{...item,id:uid(),x:item.x-W,clipPolygon:after})}
  else if(before||after){const cut=clipTemplateItem(item,left,right,Infinity,-Infinity);if(cut)item.clipPolygon=before||after;if(after)item.x-=W;remaining.push(item)}
 }
 state.items=remaining;state.pages--;
 if(state.backgroundConfig?.placement==='spread'){delete state.backgroundConfig.sourceWidth;delete state.backgroundConfig.sourceOffset}
 activePage=Math.max(0,Math.min(page,state.pages-1));navScrollTarget=null;selected=null;crop=false;changed();
 $('#workspace').scrollTo({left:activePage*W*zoom,behavior:'auto'});notify('已刪除 P'+(page+1)+'；可按復原還原');return true;
}

function movePage(from,to){
 if(exporting||pageDrag||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=state.pages||to>=state.pages||from===to)return false;
 checkpoint();const order=Array.from({length:state.pages},(_,n)=>n),[moving]=order.splice(from,1);order.splice(to,0,moving);const destination=[];order.forEach((old,n)=>destination[old]=n);
 // Adjacent old pages with the same displacement can keep one continuous object.
 const runs=[];for(let old=0;old<state.pages;old++){const dx=(destination[old]-old)*W,last=runs.at(-1);if(last?.dx===dx)last.end=old+1;else runs.push({start:old,end:old+1,dx})}
 const items=[];
 for(const item of state.items){
  const pieces=[];for(const run of runs){const polygon=clipTemplateItem(item,run.start===0?-Infinity:run.start*W,run.end===state.pages?Infinity:run.end*W,Infinity,-Infinity);if(polygon)pieces.push({polygon,dx:run.dx})}
  if(pieces.length===1){item.x+=pieces[0].dx;items.push(item)}
  else if(pieces.length){pieces.forEach((part,n)=>items.push({...item,id:n?uid():item.id,x:item.x+part.dx,clipPolygon:part.polygon}))}
  else {const owner=Math.max(0,Math.min(state.pages-1,Math.floor((item.x+item.w/2)/W)));item.x+=(destination[owner]-owner)*W;items.push(item)}
 }
 state.items=items;activePage=to;navScrollTarget=null;selected=null;crop=false;changed(DIRTY.SCENE|DIRTY.INSPECTOR|DIRTY.NAV|DIRTY.VIEWPORT);$('#workspace').scrollTo({left:to*W*zoom,behavior:'auto'});notify('已將 P'+(from+1)+' 移到 P'+(to+1)+'；可按復原還原');return true;
}
function validPageDrag(){return pageDrag&&pageDrag.project===state&&pageDrag.pages===state.pages&&pageDrag.items===state.items&&!exporting}
function clearPageDropMarker(){if(pageDrag?.marker){pageDrag.marker.classList.remove('page-drop-before','page-drop-after');pageDrag.marker=null}}
function markPageGap(gap){
 if(!pageDrag)return;const target=gap>pageDrag.source?gap-1:gap;
 if(target===pageDrag.source){clearPageDropMarker();pageDrag.gap=null;return}
 const button=pageNavButtons[Math.min(gap,state.pages-1)],style=gap===state.pages?'page-drop-after':'page-drop-before';
 if(pageDrag.marker!==button||pageDrag.markerStyle!==style){clearPageDropMarker();button.classList.add(style);pageDrag.marker=button;pageDrag.markerStyle=style}pageDrag.gap=gap;
}
function startPageDrag(e,source,button){
 if(exporting||drag||!state.pages){e.preventDefault();return}
 closeFontPicker();commitGesture();if(pageDrag)endPageDrag();activePage=source;navScrollTarget=null;updatePageControls();
 pageDrag={source,project:state,pages:state.pages,items:state.items,button,rects:pageNavButtons.map(b=>b.getBoundingClientRect()),gap:null,marker:null};
 button.classList.add('page-dragging');document.body.classList.add('page-sorting');if(e.dataTransfer){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-sequence-page',String(source))}
}
function endPageDrag(){
 if(!pageDrag)return;const old=pageDrag;clearPageDropMarker();pageDrag=null;old.button.classList.remove('page-dragging');document.body.classList.remove('page-sorting');$('#deletePage').classList.remove('page-drop-delete');
 if(deferredRender){invalidateRender(deferredRender);deferredRender=0}flushPreviewSources();releaseInteractionWaiters();if(saveDirty)scheduleSave();
}
$('#pageNav').ondragover=e=>{
 if(!validPageDrag())return;e.preventDefault();$('#deletePage').classList.remove('page-drop-delete');let gap=pageDrag.rects.findIndex(r=>e.clientX<r.left+r.width/2);if(gap<0)gap=state.pages;markPageGap(gap);if(e.dataTransfer)e.dataTransfer.dropEffect=pageDrag.gap===null?'none':'move';
};
$('#pageNav').ondrop=e=>{if(!validPageDrag()){endPageDrag();return}e.preventDefault();e.stopPropagation();const {source,gap}=pageDrag;endPageDrag();if(gap!==null)movePage(source,gap>source?gap-1:gap)};
$('#pageNav').addEventListener('scroll',()=>{if(pageDrag)pageDrag.rects=pageNavButtons.map(b=>b.getBoundingClientRect())},{passive:true});
$('#deletePage').ondragover=e=>{if(!validPageDrag())return;e.preventDefault();clearPageDropMarker();pageDrag.gap=null;$('#deletePage').classList.add('page-drop-delete');if(e.dataTransfer)e.dataTransfer.dropEffect='move'};
$('#deletePage').ondragleave=e=>{if(!e.currentTarget.contains?.(e.relatedTarget))$('#deletePage').classList.remove('page-drop-delete')};
$('#deletePage').ondrop=e=>{if(!validPageDrag()){endPageDrag();return}e.preventDefault();e.stopPropagation();const source=pageDrag.source;endPageDrag();deletePage(source,{confirm:false})};
window.addEventListener('blur',()=>endPageDrag());document.addEventListener('visibilitychange',()=>{if(document.hidden)endPageDrag()});
$('#deletePage').onclick=()=>deletePage();$('#showPageCuts').onchange=e=>setPageCuts(e.target.checked);

function field(label,id,value,type='number',extra=''){return `<label class="field">${label}<input id="${id}" type="${type}" ${type==='number'?'step="any"':''} value="${value}" ${extra}></label>`}
function renderPhotoCropControls(p,i){
 p.insertAdjacentHTML('beforeend',`<button id="cropToggle" class="wide">${crop?'完成裁切':'進入圖片裁切'}</button><div class="crop-zoom"><label class="field">照片縮放 %<input id="cropZoomNumber" type="number" min="100" max="500" step="1" value="${Math.round((i.zoom||1)*100)}"></label><input aria-label="照片縮放" id="cropZoom" type="range" min="100" max="500" step="1" value="${Math.round((i.zoom||1)*100)}"></div><button id="replacePhoto" class="wide">替換這張照片…</button><button id="resetCrop" class="text-button">重設裁切</button>`);
 $('#cropToggle').onclick=()=>{crop?finishCrop():startCrop(i)};$('#replacePhoto').onclick=()=>{choosePhoto(i)};$('#resetCrop').onclick=()=>{if(cropSession?.item!==i)checkpointItem(i);Object.assign(i,{zoom:1,panX:0,panY:0});updateItemNode(i);if(cropSession?.item!==i)scheduleSave()};
 function setZoom(control,other){
  const value=String(control.value).trim(),number=Number(value);
  if(!value||!Number.isFinite(number))return;
  const percent=Math.round(Math.max(100,Math.min(500,number)));
  i.zoom=percent/100;
  clampCrop(i);
  updateItemNode(i);
  other.value=percent;
 }
 const slider=$('#cropZoom'),number=$('#cropZoomNumber');
 for(const [control,other] of [[slider,number],[number,slider]]){
  control.addEventListener('input',()=>{
   if(cropSession?.item!==i)beginGesture();
   setZoom(control,other);
  });
  control.addEventListener('change',()=>{
   setZoom(control,other);
   control.value=Math.round(i.zoom*100);
   commitGesture();
  });
  control.addEventListener('blur',commitGesture);
 }
}
function borderWidth(item,value=item.mat||0){
 return Math.max(0,Math.min(600,item.w/3,item.h/3,value));
}
function syncBorderColors(item){
 const colors=$('#matPalette'),color=(item.matColor||'#fffdf8').toLowerCase();
 if(colors.dataset.activeColor===color)return;
 colors.dataset.activeColor=color;
 for(const chip of colors.children)chip.setAttribute('aria-pressed',String(chip.dataset.color===color));
}
function renderPhotoBorderControls(panel,item){
 const width=field('框線粗細 px','matSize',item.mat||0,'number','min="0" max="600"');
 const color=field('自訂框線顏色','matColor',item.matColor||'#fffdf8','color');
 panel.insertAdjacentHTML('beforeend',`<section id="photoBorderControls">
 <label class="border-toggle"><input id="matEnabled" type="checkbox" role="switch" aria-controls="matOptions"> 圖片框線</label>
 <div id="matPresets" class="border-presets" role="group" aria-label="預設框線"></div>
 <div id="matOptions">
 <label class="field">線條<select id="matStyle"><option value="solid">實線</option><option value="double">雙線</option></select></label>
 ${width}<div id="matPalette" class="border-palette" role="group" aria-label="框線色票"></div>${color}
 </div></section>`);
 function apply(patch){
  if(Object.keys(patch).every(key=>patch[key]===(key==='mat'?item.mat||0:key==='matStyle'?item.matStyle||'solid':item[key])))return;
  checkpointItem(item);
  Object.assign(item,patch);
  updateItemNode(item);
  scheduleSave();
 }
 $('#matEnabled').onchange=e=>apply({mat:e.target.checked?borderWidth(item,12):0});
 $('#matSize').onchange=e=>{
  const value=Number(e.target.value);
  if(e.target.value!==''&&Number.isFinite(value))apply({mat:borderWidth(item,value)});
  e.target.value=item.mat||0;
 };
 $('#matColor').onchange=e=>apply({matColor:e.target.value});
 $('#matStyle').onchange=e=>apply({matStyle:e.target.value==='double'?'double':'solid'});
 const presets=$('#matPresets');
 for(const [label,width,matColor,matStyle] of BORDER_PRESETS){
  const button=document.createElement('button');
  button.type='button';
  button.className='border-preset';
  button.textContent=label;
  const sample=document.createElement('span');
  sample.setAttribute('aria-hidden','true');
  sample.style.border= (width<6?1:matStyle==='double'?5:width<20?3:6)+'px '+matStyle+' '+matColor;
  button.append(sample);
  button.onclick=()=>apply({mat:borderWidth(item,width),matColor,matStyle});
  presets.append(button);
 }
 const colors=$('#matPalette');
 for(const [label,color] of BORDER_COLORS){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.color=color;
  button.dataset.tip=label;
  button.setAttribute('aria-label',label);
  button.style.backgroundColor=color;
  button.onclick=()=>apply({matColor:color});
  colors.append(button);
 }
}
function renderProperties(){let i=getItem();$('#noSelection').hidden=!!i;$('#properties').hidden=!i;if(!i){inspectorItem=null;return}let p=$('#properties');if(inspectorItem===i&&inspectorAssetId===i.assetId){syncInspector(i);if(i.type==='text')refreshFontControls(i);return}inspectorItem=i;inspectorAssetId=i.assetId;
 p.innerHTML=`${i.type==='photo'?'<p id="inspectorEditMode" class="edit-mode" role="status"></p>':'<span class="eyebrow">TEXT OBJECT</span>'}<section id="frameGeometry"><div class="row">${field('X 位置','posX',i.x)}${field('Y 位置','posY',i.y)}${field('寬度','sizeW',i.w,'number','min="20" max="12000"')}${field('高度','sizeH',i.h,'number','min="20" max="12000"')}</div>${field('旋轉角度 °','rotation',i.rotation,'number','min="-360" max="360"')}</section>`;
 if(i.type==='photo'){
 if(assetOf(i))renderPhotoCropControls(p,i);
 else {
  p.insertAdjacentHTML('beforeend','<button id="fillFramePhoto" class="wide">加入照片</button>');
  $('#fillFramePhoto').onclick=()=>choosePhoto(i);
 }
 renderPhotoBorderControls(p,i);
 syncInspector(i);
 }else{
 let label=document.createElement('label');label.className='field';label.textContent='文字內容';let ta=document.createElement('textarea');ta.id='textValue';ta.rows=3;ta.value=i.text;label.append(ta);p.append(label);
 p.insertAdjacentHTML('beforeend',`<div id="fontPickerWrap" class="font-picker"><label class="field">字體｜中文 20 款・英文 15 款<button id="fontPickerButton" type="button" role="combobox" aria-label="選擇字體並原位預覽" aria-expanded="false" aria-haspopup="listbox" aria-controls="fontPickerList"></button></label><select id="fontFamily" hidden aria-hidden="true" tabindex="-1"></select><div id="fontPickerMenu" class="font-picker-menu" hidden><input id="fontPickerSearch" type="search" placeholder="搜尋字體…" aria-label="搜尋並預覽字體" role="combobox" aria-expanded="true" aria-controls="fontPickerList" autocomplete="off"><div id="fontPickerList" class="font-picker-list" role="listbox" aria-label="字體預覽清單"></div><p class="muted small">滑過／方向鍵預覽・Enter 套用・Esc 取消</p></div></div><p id="fontHint" class="muted small">滑過可預覽，點選即套用。</p><p id="fontStatus" class="font-status small" role="status" aria-live="polite"></p><p id="fontCoverage" class="muted small"></p><button id="retryFont" class="wide" type="button">重新載入目前字體</button><label class="field">字重<select id="fontWeight"></select></label>${field('字級 px','fontSize',i.fontSize,'number','min="8" max="500"')}${field('文字顏色','textColor',i.color,'color')}<label class="field">對齊<select id="textAlign"><option value="left">靠左</option><option value="center">置中</option><option value="right">靠右</option></select></label>`);
 const chinese=f=>f.scripts==='zh'||['noto-sans-tc','noto-serif-tc','microsoft-jhenghei','pmingliu','dfkai-sb'].includes(f.id);
 const categoryLabels={sans:'黑體',serif:'明體／宋體',rounded:'圓體',handwriting:'手寫',kai:'楷書',brush:'毛筆',pixel:'像素',fangsong:'仿宋'};
 const groups=new Map();for(const f of FONTS){const key=chinese(f)?'中文・'+(categoryLabels[f.category]||'其他'):'英文・15 款';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(f)}
 for(const [label,fonts] of groups){const group=document.createElement('optgroup');group.label=label;for(const f of fonts){const o=document.createElement('option');o.value=f.id;o.textContent=f.label;group.append(o)}$('#fontFamily').append(group)}$('#retryFont').onclick=()=>selectFont(i,fontAttempt?.item===i?fontAttempt.id:i.fontId);
 p.insertAdjacentHTML('beforeend','<button id="applyFontAll" class="wide" type="button">全文套用字體</button>');
 $('#applyFontAll').onclick=()=>applyFontToAll(i);
 refreshFontControls(i);
 $('#fontPickerMenu').hidden=true;$('#fontPickerButton').onclick=()=>$('#fontPickerMenu').hidden?openFontPicker(i):closeFontPicker();$('#fontPickerButton').onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();openFontPicker(i);highlightFont(e.key==='ArrowDown'?0:FONTS.length-1,true)}};$('#fontPickerSearch').oninput=()=>renderFontChoices(i);$('#fontPickerMenu').onkeydown=fontPickerKey;$('#fontPickerWrap').addEventListener('focusout',e=>{if(e.relatedTarget&&!$('#fontPickerWrap').contains?.(e.relatedTarget))closeFontPicker()});
 $('#fontFamily').onchange=e=>selectFont(i,e.target.value);$('#fontWeight').onchange=e=>{checkpointItem(i);i.fontWeight=Number(e.target.value);updateItemNode(i);scheduleSave()};
 bindLive(ta,v=>{i.text=v;updateItemNode(i)});bindLive($('#textColor'),v=>{i.color=v;updateItemNode(i)});
 const sizeInput=$('#fontSize');bindLive(sizeInput,v=>{if(v.trim()===''||!Number.isFinite(Number(v)))return;i.fontSize=Math.max(8,Math.min(500,Number(v)));updateItemNode(i)});sizeInput.addEventListener('change',()=>sizeInput.value=i.fontSize);$('#textAlign').value=i.align;$('#textAlign').onchange=e=>{checkpointItem(i);i.align=e.target.value;updateItemNode(i);scheduleSave()};
 }
 const props={posX:'x',posY:'y',sizeW:'w',sizeH:'h',rotation:'rotation'};Object.entries(props).forEach(([id,key])=>$('#'+id).onchange=e=>{let v=Number(e.target.value);if(!e.target.value||!Number.isFinite(v)){e.target.value=i[key];return}checkpointItem(i);i[key]=key==='w'||key==='h'?Math.max(20,Math.min(12000,v)):key==='rotation'?Math.max(-360,Math.min(360,v)):Math.max(-MAX_EDITOR_COORD,Math.min(MAX_EDITOR_COORD,v));if(i[key]!==v)e.target.value=i[key];clampCrop(i);updateItemNode(i);invalidateRender(DIRTY.SCENE);scheduleSave()});
 p.insertAdjacentHTML('beforeend','<div class="actions"><button id="duplicate">複製</button><button id="forward">上移一層</button><button id="backward">下移一層</button><button id="deleteItem">刪除物件</button></div>');$('#duplicate').onclick=duplicate;$('#deleteItem').onclick=removeSelected;$('#forward').onclick=()=>reorder(1);$('#backward').onclick=()=>reorder(-1);
}
function emptySlots(items=state.items){
 const slots=[];
 for(const item of items){
  if(item.type!=='photo'||item.assetId)continue;
  const {left,top}=window.StudioRenderCore.itemBounds(item);
  const page=Math.max(0,Math.floor((left+1e-7)/W));
  slots.push({item,page,top,left});
 }
 return slots.sort((a,b)=>a.page-b.page||a.top-b.top||a.left-b.left).map(slot=>slot.item);
}
function emptySlotOrders(){
 ensureScene(true);
 return slotOrders||(slotOrders=new Map(emptySlots().map((slot,index)=>[slot.id,index+1])));
}
function fillSlots(assets,items=state.items){let slots=emptySlots(items);assets.slice(0,slots.length).forEach((a,n)=>Object.assign(slots[n],{assetId:a.id,zoom:1,panX:0,panY:0}));return Math.min(slots.length,assets.length)}

function addAsset(a,point){
 const target=point?null:emptySlots()[0];
 if(!target&&!point&&state.items.length&&state.pages>=20){notify('每個專案最多 20 頁');return}
 checkpoint();
 if(!state.pages){state.pages=1;point=null}
 if(target){target.assetId=a.id;selected=target.id}
 else {const page=point?Math.max(0,Math.min(state.pages-1,Math.floor(point.x/W))):state.items.length?state.pages++:0;
 const item=makePhoto(a,point?.x??page*W+100,point?.y??H()*.08);state.items.push(item);selected=item.id}
 crop=false;changed();
}
function reorder(dir){let idx=state.items.findIndex(i=>i.id===selected),next=idx+dir;if(idx<0||next<0||next>=state.items.length)return;checkpoint();[state.items[idx],state.items[next]]=[state.items[next],state.items[idx]];changed()}
function duplicate(){let i=getItem();if(!i)return;checkpoint();let copy=clone(i);copy.id=uid();copy.x+=30;copy.y+=30;state.items.push(copy);selected=copy.id;crop=false;changed()}
function removeSelected(){if(!getItem())return;checkpoint();state.items=state.items.filter(i=>i.id!==selected);selected=null;crop=false;changed()}
function canvasPoint(e){const rect=$('#canvas').getBoundingClientRect();return{x:(e.clientX-rect.left)/zoom,y:(e.clientY-rect.top)/zoom}}
function startDrag(e){
 closeFontPicker();if(e.button!==0||exporting||drag)return;
 if(swapSource){e.stopPropagation();return}
 stopVideoPreview();
 commitGesture();clearTimeout(saveTimer);saveTimer=null;e.preventDefault();e.stopPropagation();
 const el=e.currentTarget,id=el.dataset.id,i=ensureScene().getItem(id);if(!i)return;
 const canvas=$('#canvas'),workspace=$('#workspace'),rect=canvas.getBoundingClientRect(),p={x:(e.clientX-rect.left)/zoom,y:(e.clientY-rect.top)/zoom};
 if(selected!==id)finishCrop(false,false);selected=id;
 activePage=Math.max(0,Math.min(state.pages-1,Math.floor(p.x/W)));navScrollTarget=null;updatePageControls();
 const handle=e.target.dataset.handle,twice=lastPress&&lastPress.id===id&&Date.now()-lastPress.time<360&&Math.hypot(p.x-lastPress.x,p.y-lastPress.y)<6/zoom;
 lastPress={id,time:Date.now(),x:p.x,y:p.y};if(twice&&!handle)startCrop(i,false);
 const rad=i.rotation*Math.PI/180;
 drag={id,item:i,el,img:el.querySelector('img'),asset:assetOf(i),start:p,original:clone(i),handle,mode:crop?'crop':handle?'resize':'move',pointerId:e.pointerId,rect,zoom,workspace,scrollX:workspace.scrollLeft,scrollY:workspace.scrollTop,c:Math.cos(rad),s:Math.sin(rad),guideX:$('#guideX'),guideY:$('#guideY')};
 el.focus({preventScroll:true});syncSelection();el.classList.add('dragging');if(drag.mode==='crop')drag.img?.classList.add('panning');
 try{el.setPointerCapture?.(e.pointerId)}catch{}
 window.addEventListener('pointermove',moveDrag);window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);el.addEventListener('lostpointercapture',cancelDrag);
 window.addEventListener('blur',cancelDrag);window.addEventListener('resize',cancelDrag);document.addEventListener('visibilitychange',cancelHiddenDrag);
 if(twice&&i.type==='text')setTimeout(()=>{if(!drag)$('#textValue')?.focus()},0);
}
function cancelDrag(){if(drag)endDrag({type:'pointercancel',pointerId:drag.pointerId})}
function cancelHiddenDrag(){if(document.hidden)cancelDrag()}
function moveDrag(e){
 if(!drag||e.pointerId!==drag.pointerId)return;
 if(e.pointerType==='mouse'&&e.buttons===0){endDrag({...e,type:'pointerup',pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY});return}
 latestPointer=e;
 if(!frameRequest)frameRequest=requestAnimationFrame(()=>{frameRequest=0;const point=latestPointer;latestPointer=null;if(point&&drag)applyDrag(point)});
}
function dragPoint(e,d){return{x:(e.clientX-d.rect.left+(d.workspace.scrollLeft-d.scrollX))/d.zoom,y:(e.clientY-d.rect.top+(d.workspace.scrollTop-d.scrollY))/d.zoom}}
function setGuide(el,position,axis){if(!el)return;writeStyle(el.style,'display',position===null?'none':'block');if(position!==null)writeStyle(el.style,'transform',axis==='x'?`translateX(${position}px)`:`translateY(${position}px)`)}
function applyDrag(e){
 if(!drag)return;const d=drag,i=d.item,o=d.original,p=dragPoint(e,d),dx=p.x-d.start.x,dy=p.y-d.start.y;
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
 if(!d.moved&&Math.hypot(dx,dy)*d.zoom<2)return;
 d.moved=true;
 let gx=null,gy=null;
 if(d.mode==='crop'){
  i.panX=(o.panX||0)+dx*d.c+dy*d.s;i.panY=(o.panY||0)-dx*d.s+dy*d.c;
  if(d.asset){const g=geometry(i,d.asset);i.panX=Math.max(-(g.w-i.w)/2,Math.min((g.w-i.w)/2,i.panX));i.panY=Math.max(-(g.h-i.h)/2,Math.min((g.h-i.h)/2,i.panY));const next=geometry(i,d.asset);if(d.img)writeStyle(d.img.style,'transform',`translate3d(${next.x}px,${next.y}px,0) scale(${i.zoom||1})`)}
 }else if(d.mode==='resize'){
  const lx=dx*d.c+dy*d.s,ly=-dx*d.s+dy*d.c,sx=d.handle.includes('e')?1:d.handle.includes('w')?-1:0,sy=d.handle.includes('s')?1:d.handle.includes('n')?-1:0;
  const nw=sx?Math.min(12000,Math.max(Math.min(20,o.w),o.w+lx*sx)):o.w,nh=sy?Math.min(12000,Math.max(Math.min(20,o.h),o.h+ly*sy)):o.h,dw=nw-o.w,dh=nh-o.h;
  if(i.type==='photo'){i.panX=o.panX;i.panY=o.panY}
  i.w=nw;i.h=nh;i.x=o.x+(dw*sx*d.c-dh*sy*d.s)/2-dw/2;i.y=o.y+(dw*sx*d.s+dh*sy*d.c)/2-dh/2;clampCrop(i);updateItemNode(i,false);
 }else{
  i.x=o.x+dx;i.y=o.y+dy;
  if(!e.altKey){const page=Math.max(0,Math.min(state.pages-1,Math.round((i.x+i.w/2-W/2)/W))),center=page*W+W/2,threshold=6/d.zoom;
   if(Math.abs(i.x+i.w/2-center)<threshold){i.x=center-i.w/2;gx=center}
   if(Math.abs(i.y+i.h/2-H()/2)<threshold){i.y=H()/2-i.h/2;gy=H()/2}
  }
  writeStyle(d.el.style,'transform',`translate3d(${i.x}px,${i.y}px,0) rotate(${i.rotation}deg)`);
 }
 setGuide(d.guideX,gx,'x');setGuide(d.guideY,gy,'y');
}
function endDrag(e){
 if(!drag||(e?.pointerId!==undefined&&e.pointerId!==drag.pointerId))return;
 const d=drag,cancelled=e?.type==='pointercancel';
 if(frameRequest){cancelAnimationFrame(frameRequest);frameRequest=0}
 if(!cancelled){const point=Number.isFinite(e?.clientX)&&Number.isFinite(e?.clientY)?e:latestPointer;if(point)applyDrag(point)}latestPointer=null;
 const i=d.item,didChange=itemChanged(i,d.original);drag=null;
 window.removeEventListener('pointermove',moveDrag);window.removeEventListener('pointerup',endDrag);window.removeEventListener('pointercancel',endDrag);window.removeEventListener('blur',cancelDrag);window.removeEventListener('resize',cancelDrag);document.removeEventListener('visibilitychange',cancelHiddenDrag);d.el.removeEventListener('lostpointercapture',cancelDrag);
 try{if(d.el.hasPointerCapture?.(d.pointerId))d.el.releasePointerCapture(d.pointerId)}catch{}
 d.el.classList.remove('dragging');d.img?.classList.remove('panning');setGuide(d.guideX,null,'x');setGuide(d.guideY,null,'y');
 if(cancelled){Object.assign(i,d.original);updateItemNode(i,false)}
 else if(didChange&&cropSession?.item!==i){pushPatch([d.original]);scheduleSave()}
 if(!cancelled)updateItemNode(i,false);
 if(!cancelled&&didChange&&d.mode!=='crop')sceneGeometryDirty=true;if(deferredRender){invalidateRender(deferredRender);deferredRender=0}invalidateRender(DIRTY.SCENE);syncInspector(i);flushPreviewSources();releaseInteractionWaiters();if(saveDirty)scheduleSave();if(previewQueue.length&&!previewTimer)previewTimer=setTimeout(runPreview,200);
}
function applyHistory(entry,destination){
 if(entry[HISTORY_PATCH]){
  const previous={[HISTORY_PATCH]:true,items:[]};
  for(const before of entry.items){const current=ensureScene().getItem(before.id);if(current){previous.items.push(clone(current));for(const key of Object.keys(current))if(!Object.hasOwn(before,key))delete current[key];Object.assign(current,clone(before))}}
  if(entry.hasBackground){previous.hasBackground=true;previous.background=state.background;previous.backgroundConfig=clone(state.backgroundConfig);state.background=entry.background;if(entry.backgroundConfig===undefined)delete state.backgroundConfig;else state.backgroundConfig=clone(entry.backgroundConfig)}
  destination.push(previous);selected=null;crop=false;changed(DIRTY.SCENE|DIRTY.INSPECTOR|(entry.hasBackground?DIRTY.BACKGROUND:0));
 }else{destination.push(clone(state));state=entry;selected=null;crop=false;changed()}
 void restoreFonts();
}
function undo(){closeFontPicker();if(drag)cancelDrag();finishCrop(false);commitGesture();if(history.length)applyHistory(history.pop(),future)}
function redo(){closeFontPicker();if(drag)cancelDrag();finishCrop(true);commitGesture();if(future.length)applyHistory(future.pop(),history)}
async function readFile(file){return new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(Error('讀取檔案失敗'));r.readAsDataURL(file)})}
async function decode(src){return new Promise((res,rej)=>{let img=new Image();img.onload=()=>res(img);img.onerror=()=>rej(Error('無法讀取圖片'));img.src=src})}
const VIDEO_MIME=/^video\/(mp4|webm)$/i;
const IMAGE_MIME=/^image\/(jpeg|png|webp|avif)$/i;
const IMAGE_URL=/^data:image\/(jpeg|png|webp|avif|svg\+xml);/i;
const VIDEO_URL=/^data:video\/(mp4|webm);/i;
const POSTER_URL=/^data:image\/jpeg;base64,/i;
const VIDEO_LIMIT=60;
function createVideo(){
 const video=document.createElement('video');
 video.muted=true;
 video.playsInline=true;
 video.preload='auto';
 return video;
}
function releaseVideo(video){
 video.pause();
 video.removeAttribute('src');
 video.load();
}
async function loadVideo(src){
 const video=createVideo();
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>done(Error('讀取影片逾時')),15000);
   function done(error){
    clearTimeout(timer);video.onloadeddata=null;video.onerror=null;
    if(error)reject(error);else resolve();
   }
   video.onloadeddata=()=>done();
   video.onerror=()=>done(Error('瀏覽器無法讀取這段影片，請試用 H.264 MP4 或 WebM'));
   video.src=src;
  });
  if(!video.videoWidth||!video.videoHeight||!Number.isFinite(video.duration)||video.duration<=0||video.duration>VIDEO_LIMIT)
   throw Error('影片須有有效畫面，且長度在 60 秒以內');
  return video;
 }catch(error){releaseVideo(video);throw error}
}
async function videoAsset(file,src){
 const video=await loadVideo(src);
 try{
  const width=video.videoWidth,height=video.videoHeight;
  const scale=Math.min(1,640/Math.max(width,height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
  const poster=canvas.toDataURL('image/jpeg',.82);
  return {id:uid(),name:file.name,kind:'video',src,width,height,duration:video.duration,poster};
 }finally{releaseVideo(video)}
}
async function importPhotos(files,intent='fill'){
 if(importBusy||exporting){notify('請等待目前的匯入或匯出完成');return}const project=state;
 const frameId=typeof intent==='object'?intent.frameId:null;
 if(frameId&&intent.project!==project){notify('作品已切換，這次匯入已取消');return}
 const list=[...files].filter(file=>IMAGE_MIME.test(file.type)||intent!=='background'&&VIDEO_MIME.test(file.type));
 if(!list.length){notify(intent==='background'?'背景請選擇 JPG、PNG、WebP 或 AVIF':'支援 JPG、PNG、WebP、AVIF、MP4 和 WebM；GIF 與 BMP 請先轉檔');return}
 const replaceId=intent==='replace'?selected:intent?.replace?frameId:null;
 const incoming=[];
 importBusy=true;
 $('#saveStatus').textContent='正在讀取素材…';
 for(const file of list){
  if(state!==project)break;
  try{
   if(file.size>40*1024*1024)throw Error('單一素材請小於 40 MB');
   const src=await readFile(file);
   if(VIDEO_MIME.test(file.type)){incoming.push(await videoAsset(file,src));continue}
   const img=await decode(src),asset={id:uid(),name:file.name,src,width:img.naturalWidth,height:img.naturalHeight};
   if(incoming.length<20&&!drag&&!gesture&&!exporting){
    const prepared=await previews.prepare(asset,img);
    if(!prepared.ready)previewFailed.set(asset.id,asset.src);
   }
   incoming.push(asset);
  }catch(error){notify(file.name+'：'+error.message)}
 }
 importBusy=false;
 if(!incoming.length){$('#saveStatus').textContent='未匯入素材';return}
 await waitForInteraction();if(state!==project||exporting){notify('作品已切換或正在匯出，這次匯入已取消');return}
 commitImportedAssets(incoming,intent,frameId,replaceId);
}
function commitImportedAssets(incoming,intent,frameId,replaceId){
 commitGesture();checkpoint();state.assets.push(...incoming);let count=0;
 if(intent==='background'){state.backgroundConfig=backgroundWithAsset(incoming[0].id)}
 else if(intent==='replace'||replaceId){const target=state.items.find(i=>i.id===replaceId&&i.type==='photo');if(target){Object.assign(target,{assetId:incoming[0].id,zoom:1,panX:0,panY:0});count=1}}
 else if(frameId){
  const target=ensureScene().getItem(frameId);
  if(target?.type==='photo'&&!target.assetId){
   Object.assign(target,{assetId:incoming[0].id,zoom:1,panX:0,panY:0});
   count=1+fillSlots(incoming.slice(1));
  }
 }
 else if(!state.items.length){state.pages=Math.max(state.pages,Math.min(20,incoming.length));incoming.slice(0,20).forEach((a,n)=>state.items.push(makePhoto(a,n*W,0,W,H())));count=Math.min(20,incoming.length)}else count=fillSlots(incoming);
 crop=false;changed();notify(`已匯入 ${incoming.length} 個素材，填入 ${count} 個框位；其餘保留在素材庫。`)
}

async function driveAsset(doc,offline){
 const {blob,meta}=await window.StudioDrive.original({id:doc.id});
 const url=URL.createObjectURL(blob);
 try{
  const drive={id:meta.id,revision:meta.headRevisionId||'',offline};
  const local=offline?await readFile(blob.slice(0,blob.size,meta.mimeType)):null;
  if(VIDEO_MIME.test(meta.mimeType)){
   const a=await videoAsset({name:meta.name},url);
   return {...a,src:local||a.poster,drive};
  }
  const img=await decode(url),width=img.naturalWidth,height=img.naturalHeight;
  const scale=Math.min(1,1536/Math.max(width,height)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return {id:uid(),name:meta.name,width,height,drive,src:local||c.toDataURL('image/webp',.86)};
 }finally{URL.revokeObjectURL(url)}
}
const driveDialog=$('#driveDialog'),driveStatus=$('#driveStatus'),driveAuth=$('#driveAuth'),drivePick=$('#drivePick');
$('#driveOpen').onclick=async()=>{
 driveDialog.showModal();driveAuth.disabled=true;drivePick.disabled=true;driveStatus.textContent='正在檢查連線設定…';
 try{
  await window.StudioDrive.ready();
  const connected=window.StudioDrive.connected();
  driveAuth.disabled=connected;drivePick.disabled=!connected;driveStatus.textContent=connected?'已連線':'請登入存放素材的 Google 帳號';
 }catch(error){driveStatus.textContent=error.message}
};
driveAuth.onclick=async()=>{
 driveAuth.disabled=true;
 try{await window.StudioDrive.authorize();drivePick.disabled=false;driveStatus.textContent='已連線，可選取檔案或關閉視窗繼續匯出'}
 catch(error){driveAuth.disabled=false;driveStatus.textContent=error.message}
};
drivePick.onclick=async()=>{
 if(importBusy||exporting){driveStatus.textContent='請等待目前的匯入或匯出完成';return}
 const project=state,offline=$('#driveOffline').checked;
 driveDialog.close();
 let docs;
 try{docs=await window.StudioDrive.pick()}catch(error){notify(error.message);return}
 if(!docs.length||state!==project||importBusy||exporting)return;
 importBusy=true;
 const incoming=[],failed=[];
 try{
  for(const [index,doc] of docs.entries()){
   if(state!==project)break;
   $('#saveStatus').textContent='讀取 Drive 素材 '+(index+1)+' / '+docs.length;
   try{incoming.push(await driveAsset(doc,offline))}catch(error){failed.push(doc.name+'：'+error.message)}
  }
  await waitForInteraction();
  if(state===project&&!exporting&&incoming.length)commitImportedAssets(incoming,'fill',null,null);
 }finally{importBusy=false;if(!incoming.length)$('#saveStatus').textContent='未匯入素材'}
 if(failed.length){driveStatus.textContent=failed.join('\n');driveDialog.showModal()}
};

// The preview and editable instances consume this same normalized template model.
const photo=(x,y,w,h,rotation=0)=>({type:'photo',x,y,w,h,rotation});
const paper=(x,y,w,h,rotation=0,mat=.012,matColor='#fffdf8')=>({...photo(x,y,w,h,rotation),mat,matColor});
const text=(value,x,y,w,h,size)=>({type:'text',text:value,x,y,w,h,size,rotation:0});
const layout=(id,name,category,items,pages=1)=>({id,name,category,items,pages});
const CATALOG=[
layout('full','滿版瞬間','fullbleed',[photo(0,0,1,1)]),
layout('full-halves-vertical','滿版左右雙拼','fullbleed',[photo(0,0,.5,1),photo(.5,0,.5,1)]),
layout('full-halves-horizontal','滿版上下雙拼','fullbleed',[photo(0,0,1,.5),photo(0,.5,1,.5)]),
layout('full-columns','滿版三直欄','fullbleed',[photo(0,0,1/3,1),photo(1/3,0,1/3,1),photo(2/3,0,1/3,1)]),
layout('full-grid','滿版四宮格','fullbleed',[photo(0,0,.5,.5),photo(.5,0,.5,.5),photo(0,.5,.5,.5),photo(.5,.5,.5,.5)]),
layout('full-spread-two','滿版雙頁連續','fullbleed',[photo(0,0,2,1)],2),
layout('full-spread-three','滿版三頁連續','fullbleed',[photo(0,0,3,1)],3),
layout('single','留白日記','minimal',[photo(.09,.1,.82,.67),text('YOUR PHOTO STORY',.09,.84,.82,.09,.037)]),
layout('inset','細邊相紙','minimal',[photo(.045,.04,.91,.92)]),
layout('square-note','照片筆記','editorial',[photo(.12,.12,.76,.58),text('A MOMENT TO KEEP',.12,.77,.76,.1,.04)]),
layout('double','上下雙景','grid',[photo(.06,.06,.88,.42),photo(.06,.52,.88,.42)]),
layout('diptych','左右對話','grid',[photo(.05,.05,.43,.9),photo(.52,.05,.43,.9)]),
layout('grid','四格散步','grid',[photo(.05,.05,.43,.43),photo(.52,.05,.43,.43),photo(.05,.52,.43,.43),photo(.52,.52,.43,.43)]),
layout('triptych','三聯視線','grid',[photo(.04,.08,.28,.84),photo(.36,.08,.28,.84),photo(.68,.08,.28,.84)]),
layout('strips','橫向三幕','grid',[photo(.06,.05,.88,.28),photo(.06,.36,.88,.28),photo(.06,.67,.88,.28)]),
layout('six','六格底片','grid',Array.from({length:6},(_,n)=>photo(.04+(n%2)*.48,.04+Math.floor(n/2)*.31,.44,.28))),
layout('nine','九格收藏','grid',Array.from({length:9},(_,n)=>photo(.035+(n%3)*.32,.035+Math.floor(n/3)*.32,.29,.29))),
layout('hero-left','左頁主角','editorial',[photo(.05,.05,.57,.9),photo(.66,.05,.29,.43),photo(.66,.52,.29,.43)]),
layout('hero-top','大景與細節','editorial',[photo(.05,.05,.9,.57),photo(.05,.66,.43,.29),photo(.52,.66,.43,.29)]),
layout('magazine','雜誌封面','editorial',[text('EVERYDAY',.07,.05,.86,.12,.09),photo(.07,.22,.86,.59),text('STORIES / VOL. 01',.07,.87,.86,.07,.029)]),
layout('margin','側欄敘事','editorial',[photo(.33,.07,.6,.86),text('SLOW\nDAYS',.06,.15,.23,.35,.065)]),
layout('collage','自由交疊','collage',[photo(.10,.12,.55,.5,-4),photo(.48,.43,.4,.42,5),text('a little\neveryday.',.08,.76,.35,.19,.052)]),
layout('postcards','雙張明信片','collage',[photo(.1,.09,.67,.43,-3),photo(.23,.51,.67,.4,3)]),
layout('stack','堆疊記憶','collage',[photo(.08,.1,.65,.65,-3),photo(.43,.49,.46,.42,4)]),
layout('film','底片接觸表','grid',[photo(.1,.07,.36,.38),photo(.54,.07,.36,.38),photo(.1,.55,.36,.38),photo(.54,.55,.36,.38),text('FRAME 01 — 04',.1,.47,.8,.06,.025)]),
layout('band','橫幅留白','minimal',[photo(0,.23,1,.54),text('BETWEEN PLACES',.07,.84,.86,.08,.035)]),
layout('tiny','小小風景','minimal',[photo(.3,.26,.4,.42),text('less, but closer.',.3,.73,.5,.08,.027)]),
layout('panorama','跨頁全景','panorama',[photo(.07,.13,1.86,.67),text('A CONTINUOUS STORY',.07,.86,1.86,.08,.04)],2),
layout('split-spread','雙頁編輯','panorama',[photo(.06,.06,.88,.88),photo(1.06,.06,.4,.6),photo(1.5,.06,.44,.6),text('THE NEXT CHAPTER',1.06,.76,.88,.12,.05)],2),
layout('ribbon','三頁長卷','panorama',[photo(.05,.12,2.9,.76)],3),
layout('comic-opening','漫畫・開場六格','comic',[photo(.05,.05,.90,.38),photo(.05,.46,.43,.22),photo(.52,.46,.43,.22),photo(.05,.71,.28,.24),photo(.36,.71,.28,.24),photo(.67,.71,.28,.24)]),
layout('comic-yonkoma','漫畫・直式四格','comic',Array.from({length:4},(_,n)=>photo(.12,.04+n*.24,.76,.20))),
layout('comic-impact','漫畫・主角與三幕','comic',[photo(.05,.05,.56,.90),photo(.65,.05,.30,.28),photo(.65,.36,.30,.28),photo(.65,.67,.30,.28)]),
layout('comic-stagger','漫畫・錯落敘事','comic',[photo(.05,.05,.90,.22),photo(.05,.30,.30,.39),photo(.39,.30,.56,.18),photo(.39,.51,.56,.18),photo(.05,.72,.90,.23)]),
layout('comic-dialogue','漫畫・對話六格','comic',[photo(.05,.05,.57,.27),photo(.66,.05,.29,.27),photo(.05,.36,.29,.27),photo(.38,.36,.57,.27),photo(.05,.67,.43,.28),photo(.52,.67,.43,.28)]),
layout('comic-silent','漫畫・靜默三幕','comic',[photo(.05,.05,.90,.18),photo(.05,.27,.90,.47),photo(.05,.78,.90,.17)]),
layout('comic-climax','漫畫・高潮六格','comic',[photo(.05,.05,.28,.23),photo(.36,.05,.28,.23),photo(.67,.05,.28,.23),photo(.05,.32,.90,.36),photo(.05,.72,.43,.23),photo(.52,.72,.43,.23)]),
layout('comic-spread','漫畫・雙頁序章','comic',[photo(.05,.05,1.90,.40),photo(.05,.50,.56,.21),photo(.65,.50,.70,.21),photo(1.39,.50,.56,.21),photo(.05,.75,.90,.20),photo(1.05,.75,.90,.20)],2),
layout('spread-center-flanks','跨頁・大景與左右小照','panorama',[photo(.38,.12,1.24,.76),photo(.05,.16,.25,.28),photo(.05,.56,.25,.28),photo(1.70,.16,.25,.28),photo(1.70,.56,.25,.28)],2),
layout('spread-two-heroes','跨頁・雙主角與四張點綴','panorama',[photo(.30,.06,.70,.88),photo(1,.06,.70,.88),photo(.04,.12,.20,.27),photo(.04,.61,.20,.27),photo(1.76,.12,.20,.27),photo(1.76,.61,.20,.27)],2),
layout('spread-cinema-notes','跨頁・電影橫幅與小景','panorama',[photo(.05,.24,1.90,.52),photo(.10,.05,.28,.15),photo(1.62,.80,.28,.15),text('SCENES IN BETWEEN',.46,.83,.95,.08,.035)],2),
layout('spread-gallery-wings','跨頁・展覽側翼','panorama',[photo(.34,.06,1.32,.64),photo(.05,.12,.23,.24),photo(.05,.42,.23,.24),photo(1.72,.12,.23,.24),photo(1.72,.42,.23,.24),text('A COLLECTION OF MOMENTS',.34,.79,1.32,.10,.035)],2),
layout('spread-floating','跨頁・浮動相紙','panorama',[photo(0,.13,2,.74),photo(.09,.06,.28,.24,-3),photo(1.63,.70,.28,.24,3)],2),
layout('spread-footer-film','跨頁・下緣底片','panorama',[photo(.05,.06,1.90,.64),...Array.from({length:6},(_,n)=>photo(.05+n*.32,.75,.30,.20))],2),
layout('spread-two-panoramas','跨頁・雙橫景與側照','panorama',[photo(.33,.08,1.34,.39),photo(.33,.53,1.34,.39),photo(.05,.22,.22,.24),photo(1.73,.54,.22,.24)],2),
layout('spread-offset-detail','跨頁・錯位細節','panorama',[photo(.08,.08,1.35,.60),photo(.18,.74,.32,.19),photo(.57,.74,.32,.19),photo(1.52,.15,.40,.31),photo(1.52,.54,.40,.31)],2),
layout('spread-symmetric-notes','跨頁・對稱留白與點綴','panorama',[photo(.31,.20,1.38,.60),photo(.06,.06,.19,.22),photo(.06,.72,.19,.22),photo(1.75,.06,.19,.22),photo(1.75,.72,.19,.22)],2),
layout('spread-storyboard','跨頁・故事牆','panorama',[photo(.40,.28,1.20,.44),photo(.05,.06,.28,.24),photo(.05,.38,.28,.24),photo(.05,.70,.28,.24),photo(1.67,.06,.28,.24),photo(1.67,.38,.28,.24),photo(1.67,.70,.28,.24),text('ONE STORY, MANY DETAILS',.40,.82,1.20,.08,.030)],2),
layout('layer-offset-pair','疊圖・斜角雙相紙','layered',[paper(.12,.13,.65,.59,-5),paper(.43,.52,.44,.34,7)]),
layout('layer-three-cards','疊圖・三張散落','layered',[paper(.14,.12,.60,.43,-5),paper(.30,.31,.57,.43,4),paper(.10,.58,.52,.29,-3)]),
layout('layer-inset-portrait','疊圖・肖像裡的小景','layered',[photo(.08,.08,.84,.84),paper(.53,.55,.34,.30,5),text('LITTLE DETAILS',.12,.82,.34,.05,.022)]),
layout('layer-crossed-landscapes','疊圖・交錯橫景','layered',[paper(.10,.15,.77,.37,-4),paper(.13,.48,.77,.37,4)]),
layout('layer-fan','疊圖・扇形三連','layered',[paper(.13,.19,.48,.59,-8),paper(.26,.17,.48,.59,0),paper(.39,.21,.48,.59,8)]),
layout('layer-diary-corner','疊圖・日記角落','layered',[photo(.07,.08,.78,.72),paper(.11,.58,.35,.26,-5),paper(.52,.63,.35,.26,5),text('NOTES FROM TODAY',.10,.89,.72,.05,.025)]),
layout('layer-floating-four','疊圖・四張漂浮','layered',[paper(.10,.12,.49,.38,-6),paper(.46,.16,.41,.37,5),paper(.16,.49,.47,.37,4),paper(.51,.54,.36,.31,-5)]),
layout('layer-tall-and-wide','疊圖・直幅遇見橫幅','layered',[paper(.13,.13,.48,.71,-3),paper(.36,.34,.53,.35,5),text('SIDE BY SIDE',.57,.78,.32,.07,.026)]),
layout('layer-ladder','疊圖・階梯記憶','layered',[paper(.10,.10,.47,.33,-3),paper(.29,.32,.47,.33,2),paper(.43,.57,.47,.33,-3)]),
layout('layer-center-window','疊圖・中央視窗','layered',[photo(.06,.08,.88,.84),paper(.26,.27,.48,.46,0,.018)]),
layout('layer-big-small','疊圖・一大三小','layered',[paper(.14,.14,.70,.69,-3),paper(.10,.64,.25,.22,-5),paper(.37,.68,.25,.22,3),paper(.64,.64,.25,.22,6)]),
layout('layer-memory-pinboard','疊圖・記憶拼貼牆','layered',[paper(.09,.14,.39,.35,-5),paper(.48,.10,.39,.41,4),paper(.14,.52,.44,.35,3),paper(.55,.55,.33,.29,-6),text('COLLECT THE ORDINARY',.15,.90,.74,.05,.022)]),
layout('layer-spread-bridge','疊圖・雙頁相紙橋','layered',[paper(.09,.16,.76,.65,-3),paper(.66,.25,.70,.58,3),paper(1.28,.14,.62,.60,-4)],2),
layout('layer-spread-postcards','疊圖・雙頁明信片','layered',[photo(.05,.09,.88,.77),photo(1.07,.13,.88,.73),paper(.72,.36,.55,.34,-6),text('POSTCARDS TO MYSELF',.47,.88,1.08,.06,.032)],2),
layout('layer-spread-center-stack','疊圖・跨頁中央堆疊','layered',[paper(.38,.18,1.06,.60,-3),paper(.65,.33,.93,.49,4),paper(.08,.60,.36,.25,-5),paper(1.55,.12,.35,.25,5)],2),
layout('layer-spread-album','疊圖・雙頁旅行相簿','layered',[paper(.08,.14,.60,.66,-4),paper(.49,.49,.43,.33,5),paper(1.08,.12,.68,.50,3),paper(1.52,.54,.38,.30,-5),text('TRAVEL NOTES',.96,.76,.47,.08,.036)],2),
layout('layer-three-page-chain','疊圖・三頁連鎖','layered',[paper(.12,.16,.86,.65,-3),paper(.82,.29,.85,.57,3),paper(1.58,.14,.80,.65,-3),paper(2.20,.38,.66,.44,4)],3),
layout('layer-three-page-journal','疊圖・三頁生活札記','layered',[photo(.08,.10,.84,.74),paper(.68,.59,.40,.26,-4),photo(1.12,.15,.76,.66),paper(1.70,.05,.39,.28,4),photo(2.12,.22,.78,.63),text('DAYS WORTH KEEPING',1.08,.86,.86,.06,.029)],3),
layout('editorial-wide-headline','敘事・大標與交疊小照','editorial',[text('STILL / HERE',.07,.05,.86,.12,.074),photo(.07,.23,.76,.65),paper(.58,.58,.34,.28,4),text('A PHOTO ESSAY',.08,.91,.70,.04,.024)]),
layout('editorial-margin-notes','敘事・側欄細節誌','editorial',[text('SLOW\nMOMENTS',.06,.09,.25,.25,.052),photo(.36,.07,.57,.73),paper(.12,.57,.37,.29,-4),text('LOOK A LITTLE CLOSER',.53,.86,.40,.07,.024)]),
layout('editorial-double-exposure-story','敘事・雙幅與腳註','editorial',[paper(.08,.12,.57,.57,-3),paper(.41,.34,.49,.49,3),text('TWO WAYS\nTO REMEMBER',.10,.77,.40,.12,.034)]),
layout('editorial-feature-spread','敘事・雙頁封面故事','editorial',[text('A QUIET\nAFTERNOON',.08,.10,.74,.28,.064),photo(1.02,.07,.90,.83),paper(.67,.46,.60,.34,-4),text('THE EVERYDAY ISSUE',.10,.84,.66,.06,.029)],2),
layout('editorial-contact-caption','敘事・照片索引','editorial',[photo(.08,.10,.53,.68),paper(.52,.16,.37,.30,4),paper(.53,.54,.35,.29,-4),text('01 / 02 / 03',.08,.83,.45,.06,.034),text('FIELD NOTES',.08,.91,.70,.04,.023)]),
layout('editorial-paired-pages','敘事・雙頁留白對話','editorial',[photo(.12,.11,.76,.64),text('THE THINGS\nWE NOTICE',.13,.82,.72,.12,.040),photo(1.13,.25,.74,.64),paper(.77,.48,.43,.28,-5),text('COLLECTED MOMENTS',1.14,.08,.70,.06,.027)],2),
layout('pan-layer-floating-panorama','長景・滿幅與浮動三照','panorama',[photo(0,.17,2,.66),paper(.10,.06,.37,.29,-4),paper(.80,.62,.40,.28,4),paper(1.52,.06,.36,.28,5)],2),
layout('pan-layer-window-bridge','長景・跨頁主角與小視窗','panorama',[photo(.05,.12,1.90,.76),paper(.25,.43,.36,.32,-5),paper(1.37,.33,.38,.36,5)],2),
layout('pan-layer-film-wings','長景・電影與相紙側翼','panorama',[photo(.20,.25,1.60,.50),paper(.06,.11,.41,.36,-5),paper(1.52,.55,.40,.32,5),text('SCENES OF OUR DAYS',.62,.85,.85,.06,.031)],2),
layout('pan-layer-diptych-overlap','長景・錯位雙主角','panorama',[paper(.10,.13,1.03,.62,-2),paper(.92,.27,.97,.59,3),paper(.75,.60,.42,.29,-5)],2),
layout('pan-layer-three-page-details','長景・三頁細節長卷','panorama',[photo(.04,.20,2.92,.60),paper(.17,.08,.39,.29,-4),paper(1.25,.64,.42,.27,3),paper(2.40,.08,.39,.29,4)],3),
layout('pan-layer-three-page-rhythm','長景・三頁交錯節奏','panorama',[paper(.10,.15,1.17,.62,-2),paper(1.04,.30,.84,.53,3),paper(1.72,.12,1.17,.62,-2),text('ONE LONG WEEKEND',1.02,.87,1.00,.06,.036)],3)

];
const CATEGORY_LABELS={fullbleed:'滿版・無留白',minimal:'留白極簡',editorial:'編輯敘事',grid:'格線／接觸表',collage:'自由拼貼',comic:'漫畫分鏡',layered:'疊圖相紙',panorama:'跨頁連續'};
const templateList=CATALOG.map(t=>[t.id,t.name,CATEGORY_LABELS[t.category]]);
function templateDefinition(type){const d=CATALOG.find(t=>t.id===type);if(!d)throw Error('未知版型');return {pages:d.pages,items:d.items}}
function templateGeometry(type,height){const definition=templateDefinition(type);return {pages:definition.pages,items:definition.items.map(i=>({...i,x:i.x*W,y:i.y*height,w:i.w*W,h:i.h*height,...(i.type==='text'?{fontSize:i.size*Math.min(W,height)}:i.mat!==undefined?{mat:i.mat*Math.min(W,height)}:{})}))}}
function templateFillNumbers(items,width,height){
 const radius=Math.min(W*.1,height*.085);
 const placed=[];
 const offsets=[[0,0],[-.25,-.22],[.25,-.22],[-.25,.22],[.25,.22],[-.4,-.4],[.4,-.4],[-.4,.4],[.4,.4],[-.4,0],[.4,0],[0,-.4],[0,.4]];
 return emptySlots(items).map((frame,index)=>{
  const angle=frame.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const cx=frame.x+frame.w/2,cy=frame.y+frame.h/2;
  const candidates=offsets.map(([u,v])=>[
   Math.max(radius,Math.min(width-radius,cx+u*frame.w*c-v*frame.h*s)),
   Math.max(radius,Math.min(height-radius,cy+u*frame.w*s+v*frame.h*c))
  ]);
  const higherFrames=items.slice(items.indexOf(frame)+1).filter(item=>item.type==='photo');
  const isVisible=([x,y])=>higherFrames.every(item=>{
   const angle=item.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
   const dx=x-item.x-item.w/2,dy=y-item.y-item.h/2;
   return Math.abs(dx*c+dy*s)>item.w/2||Math.abs(dy*c-dx*s)>item.h/2;
  });
  const spacing=([x,y])=>Math.min(Infinity,...placed.map(([px,py])=>Math.hypot(x-px,y-py)));
  const separated=candidates.filter(point=>spacing(point)>=radius*2.1);
  const [x,y]=separated.find(isVisible)||separated[0]||
   candidates.reduce((best,point)=>spacing(point)>spacing(best)?point:best,candidates[0]);
  placed.push([x,y]);
  const order=index+1;
  return `<g data-fill-order="${order}" transform="translate(${x} ${y})"><circle r="${radius}" fill="#24344c"/><text text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="${radius*1.28}" font-weight="700" fill="#fff">${order}</text></g>`;
 }).join('');
}
function templatePreview(type,height,photosOnly=false,showOrder=false){let model=templateGeometry(type,height),width=model.pages*W;const escape=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;');let markup=model.items.filter(item=>!photosOnly||item.type==='photo').map((i,n)=>{let transform='rotate('+i.rotation+' '+(i.x+i.w/2)+' '+(i.y+i.h/2)+')';return i.type==='photo'?'<rect x="'+i.x+'" y="'+i.y+'" width="'+i.w+'" height="'+i.h+'" transform="'+transform+'" fill="'+['#a5b09f','#819982','#bdc8b6','#91a7a0'][n%4]+'"/>'+((i.mat||0)>0?'<rect x="'+(i.x+i.mat/2)+'" y="'+(i.y+i.mat/2)+'" width="'+(i.w-i.mat)+'" height="'+(i.h-i.mat)+'" transform="'+transform+'" fill="none" stroke="'+i.matColor+'" stroke-width="'+i.mat+'"/>':''):'<text x="'+i.x+'" y="'+(i.y+i.fontSize)+'" font-size="'+i.fontSize+'" font-family="'+FONTS[0].family+'" font-weight="400" fill="#354537">'+i.text.split('\n').map((line,n)=>'<tspan x="'+i.x+'" dy="'+(n?i.fontSize*1.2:0)+'">'+escape(line)+'</tspan>').join('')+'</text>'}).join('');for(let n=1;n<model.pages;n++)markup+='<path d="M'+(n*W)+' 0V'+height+'" stroke="white" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M'+(n*W)+' 0V'+height+'" stroke="#8a9099" stroke-width="0.8" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>';if(showOrder)markup+=templateFillNumbers(model.items,width,height);return '<svg viewBox="0 0 '+width+' '+height+'" aria-hidden="true"><rect width="'+width+'" height="'+height+'" fill="#f7f4ed"/>'+markup+'</svg>'}
const layoutsForGroup=mode=>CATALOG.filter(template=>mode===0?template.pages===1:template.pages>1);
let builtinLayoutMode=0;
const builtinFilters=[{fullbleed:true,whitespace:true,page:0},{fullbleed:true,whitespace:true,page:0}];
function renderTemplates(){
 const {fullbleed,whitespace}=builtinFilters[builtinLayoutMode];
 const list=layoutsForGroup(builtinLayoutMode).filter(template=>template.category==='fullbleed'?fullbleed:whitespace);
 const max=Math.max(1,Math.ceil(list.length/6));
 templatePage=Math.max(0,Math.min(templatePage,max-1));
 const key=[H(),builtinLayoutMode,fullbleed,whitespace,templatePage].join('|');
 if(templateMarkupKey===key)return;
 templateMarkupKey=key;
 const container=$('#templates');
 container.replaceChildren();
 for(const template of list.slice(templatePage*6,templatePage*6+6)){
  const button=document.createElement('button');
  button.type='button';
  button.className='template';
  button.innerHTML='<span class="template-preview">'+templatePreview(template.id,H(),false,true)+'</span>';
  button.dataset.tip=template.pages===1?'套用單頁版型':'套用 '+template.pages+' 頁版型';
  button.setAttribute('aria-label',template.name+'，新增 '+template.pages+' 頁');
  button.onclick=()=>applyTemplate(template.id);
  container.append(button);
 }
 $('#emptyLayouts').hidden=list.length>0;
 $('#templatePage').textContent=list.length?`${templatePage+1} / ${max} · ${list.length} 款`:'0 款';
 $('#templatePrev').disabled=templatePage===0;
 $('#templateNext').disabled=templatePage===max-1;
}


function instantiateTemplate(type,height,offset,assets){let model=templateGeometry(type,height),n=0;return {pages:model.pages,items:model.items.map(g=>{let i=g.type==='photo'?makePhoto(null,offset+g.x,g.y,g.w,g.h):makeText(g.text,offset+g.x,g.y,g.w,g.h,g.fontSize);i.rotation=g.rotation;if(g.mat!==undefined){i.mat=g.mat;i.matColor=g.matColor}return i})}}
function applyTemplate(type){let needed=templateDefinition(type).pages;if(state.items.length&&state.pages+needed>20){notify('每個專案最多 20 頁');return}checkpoint();let offset=state.items.length?state.pages*W:0;if(offset)state.pages+=needed;else state.pages=Math.max(state.pages,needed);let model=instantiateTemplate(type,H(),offset,state.assets);state.items.push(...model.items);selected=state.items.at(-1)?.id;crop=false;changed();revealAddedPage(offset/W);notify('已新增可編輯版型'+(!state.assets.length?'；點選空白照片框後匯入照片':''))}
function replacementFrames(type,page,height){
 const left=page*W,right=left+W;
 return instantiateTemplate(type,height,left).items
  .filter(item=>item.type==='photo')
  .map(item=>{
   const bounds=window.StudioRenderCore.itemBounds(item);
   if(bounds.left>=left&&bounds.right<=right&&bounds.top>=0&&bounds.bottom<=height)return item;
   const clipPolygon=clipTemplateItem(item,left,right,height);
   return clipPolygon?{...item,clipPolygon}:null;
  }).filter(Boolean);
}

function pageLayoutSources(page,height){
 const sources=[],index=ensureScene();
 for(const item of state.items){
  if(item.type!=='photo'||!item.assetId||!intersectsPage(item,page,height))continue;
  const polygon=clipTemplateItem(item,page*W,(page+1)*W,height);
  const asset=index.getAsset(item.assetId);
  if(!asset||!polygon)continue;
  const {left,top}=window.StudioRenderCore.itemBounds({...item,clipPolygon:polygon});
  sources.push({asset,left,top});
 }
 return sources.sort((a,b)=>a.top-b.top||a.left-b.left).map(s=>s.asset);
}

let layoutObserver=null;
$('#pageLayoutDialog').addEventListener('close',()=>{
 if(!$('#pageLayoutDialog').open){layoutObserver?.disconnect();layoutObserver=null}
});
function openPageLayout(page){
 if(exporting||pageDrag||page<0||page>=state.pages)return;
 const project=state,dialog=$('#pageLayoutDialog'),grid=$('#pageLayoutGrid');
 $('#pageLayoutTitle').textContent='更換 P'+(page+1)+' 版面';
 const stillCurrent=()=>project===state&&page<state.pages;
 for(const [id,offset] of [['pageMoveLeft',-1],['pageMoveRight',1]]){
  const button=$('#'+id);
  button.disabled=page+offset<0||page+offset>=state.pages;
  button.onclick=()=>{if(stillCurrent()&&movePage(page,page+offset))dialog.close()};
 }
 $('#pageRemove').onclick=()=>{if(stillCurrent()&&deletePage(page))dialog.close()};
 layoutObserver?.disconnect();
 grid.replaceChildren();
 const height=H(),sources=pageLayoutSources(page,height);
 const text=state.items.filter(item=>item.type==='text'&&intersectsPage(item,page,height));
 const background=ensureScene().getAsset(state.backgroundConfig?.assetId);
 const assets=[...new Set(background?[background,...sources]:sources)];
 const images=new Map();
 function loadThumbnail(src,asset=background){
  if(!images.has(asset))images.set(asset,(async()=>{
   if(isVideo(asset))return decode(asset.poster);
   if(previews.lookup(asset,'thumb')===asset.src)await previews.prepare(asset);
   return decode(previews.lookup(asset,'thumb'));
  })());
  return images.get(asset);
 }
 const paint=new Map();
 const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);paint.get(entry.target)?.();
  }
 },{root:dialog}):null;
 layoutObserver=observer;
 const slotCount=t=>t.items.filter(i=>i.type==='photo').length;
 const rank=t=>slotCount(t)>=sources.length?slotCount(t)-sources.length:100+sources.length-slotCount(t);
 const choices=CATALOG.filter(t=>t.pages===1);
 if(sources.length)choices.sort((a,b)=>rank(a)-rank(b));
 for(const template of choices){
  if(template.pages!==1)continue;
  const count=template.items.filter(item=>item.type==='photo').length;
  if(!count)continue;
  const button=document.createElement('button');
  button.type='button';
  button.className='page-layout-option';
  const preview=document.createElement('span');
  preview.className='page-layout-preview';
  preview.innerHTML=templatePreview(template.id,H(),true);
  const label=document.createElement('span');
  label.textContent=template.name;
  const slots=document.createElement('small');
  slots.textContent=count+' 個框位'+(sources.length>count?' · '+(sources.length-count)+' 個素材留在素材庫':'');
  if(sources.length||text.length||background||state.background!=='#f7f4ed'||state.backgroundConfig?.mode==='gradient'){
   const draw=async()=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext?.('2d');
    if(!ctx||!dialog.open||!button.isConnected)return;
    canvas.width=200;canvas.height=Math.round(200*height/W);
    ctx.scale(canvas.width/W,canvas.height/height);
    const frames=replacementFrames(template.id,page,height);
    fillSlots(sources,frames);
    try{
     await paintProject(ctx,{...project,items:[...frames,...text],assets},page,loadThumbnail);
     if(dialog.open&&button.isConnected)preview.replaceChildren(canvas);
    }catch{if(button.isConnected)slots.textContent+=' · 預覽無法載入'}
   };
   paint.set(button,draw);
   observer?.observe(button);
  }
  button.append(preview,label,slots);
  button.onclick=()=>{
   if(state!==project||page>=state.pages){dialog.close();notify('作品已切換，請重新選擇頁面');return}
   if(replacePageLayout(page,template.id))dialog.close();
  };
  grid.append(button);
 }
 dialog.showModal();
 if(!observer)for(const draw of paint.values())void draw();
}
function replacePageLayout(page,type){
 if(exporting||pageDrag||!Number.isInteger(page)||page<0||page>=state.pages)return false;
 const template=CATALOG.find(entry=>entry.id===type&&entry.pages===1);
 if(!template)return false;
 const left=page*W,right=left+W,height=H();
 const fresh=replacementFrames(type,page,height);
 if(!fresh.length)return false;
 checkpoint();
 const kept=[],sources=pageLayoutSources(page,height);
 let insertAt=null;
 for(const item of state.items){
  if(item.type!=='photo'||!intersectsPage(item,page,height)){
   if(insertAt===null&&item.type==='text'&&intersectsPage(item,page,height))insertAt=kept.length;
   kept.push(item);
   continue;
  }
  const inside=clipTemplateItem(item,left,right,height);
  if(!inside){kept.push(item);continue}
  const before=page>0?clipTemplateItem(item,-Infinity,left,Infinity,-Infinity):null;
  const after=page<state.pages-1?clipTemplateItem(item,right,Infinity,Infinity,-Infinity):null;
  if(before)kept.push({...item,clipPolygon:before});
  if(after)kept.push({...item,id:before?uid():item.id,clipPolygon:after});
 }
 const filled=fillSlots(sources,fresh);
 kept.splice(insertAt??kept.length,0,...fresh);
 state.items=kept;
 selected=null;
 goToPage(page,'auto');
 changed(DIRTY.SCENE|DIRTY.INSPECTOR|DIRTY.NAV);
 const remaining=sources.length-filled;
 notify('已更換 P'+(page+1)+' 版面，帶入 '+filled+' 個素材'+(remaining?'；'+remaining+' 個保留在素材庫':'')+'。可按復原還原。');
 return true;
}
function compositionBounds(items){if(!items.length)return null;let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;for(const i of items){const b=window.StudioRenderCore.itemBounds(i);left=Math.min(left,b.left);right=Math.max(right,b.right);top=Math.min(top,b.top);bottom=Math.max(bottom,b.bottom)}return {left,top,right,bottom,width:right-left,height:bottom-top,cx:(left+right)/2,cy:(top+bottom)/2}}
function transformAspect(items,pages,oldHeight,newHeight){const bounds=compositionBounds(items);if(!bounds)return [];let scale=Math.min(1,pages*W/bounds.width,newHeight/bounds.height);if(scale>1-1e-12)scale=1;const dx=pages*W/2-bounds.cx*scale,dy=newHeight/2-bounds.cy*scale;return items.map(i=>({...i,x:i.x*scale+dx,y:i.y*scale+dy,w:i.w*scale,h:i.h*scale,...(i.type==='photo'?{panX:(i.panX||0)*scale,panY:(i.panY||0)*scale,...(i.mat!==undefined?{mat:i.mat*scale}:{})}:{fontSize:i.fontSize*scale})}))}
function updateViewport(refresh=true){
 const width=W*state.pages,height=H();
 Object.assign($('#canvas').style,{width:width+'px',height:height+'px',transform:`scale(${zoom})`,background:state.background});
 $('#canvasWrap').style.width=width*zoom+'px';$('#canvasWrap').style.height=height*zoom+'px';
 $('#zoomLabel').textContent=Math.round(zoom*100)+'%';$('#canvas').style.setProperty('--canvas-zoom',zoom);$('#canvas').style.setProperty('--handle-size',Math.max(12,12/zoom)+'px');$('#canvas').style.setProperty('--handle-border',2/zoom+'px');
 for(const label of $('#pageLabels').children)label.style.width=W*zoom+'px';if(refresh)invalidateRender(DIRTY.SCENE);
}
function fit(mode='page',refresh=true){
 if(!mode)return;autoFit=mode;const workspace=$('#workspace'),width=mode==='all'?W*Math.max(1,state.pages):W;
 zoom=Math.max(.01,Math.min(1,(workspace.clientWidth-48)/width,(workspace.clientHeight-70)/H()));
 updateViewport(refresh);if(mode==='all')workspace.scrollLeft=0;
}
$('#importPhotos').onclick=$('#emptyImport').onclick=()=>{importIntent='fill';$('#photoInput').click()};$('#photoInput').onchange=async e=>{const intent=importIntent;importIntent='fill';await importPhotos(e.target.files,intent);e.target.value=''};
$('#workspace').addEventListener('click',event=>{
 if(!selected||drag||pageDrag||exporting||event.target.closest('.item,button,input,select,a'))return;
 finishCrop(false,false);
 stopVideoPreview();
 selected=null;
 syncSelection();
});
['dragenter','dragover'].forEach(event=>$('#workspace').addEventListener(event,e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}));$('#workspace').addEventListener('drop',e=>{e.preventDefault();let target=state.items.find(i=>i.id===e.target.closest('.item')?.dataset.id&&i.type==='photo');selected=target?.id||null;let id=e.dataTransfer.getData('application/x-sequence-asset');if(id){let a=ensureScene().getAsset(id);if(a&&target){checkpoint();Object.assign(target,{assetId:a.id,zoom:1,panX:0,panY:0});crop=false;changed()}else if(a)addAsset(a,canvasPoint(e))}else importPhotos(e.dataTransfer.files)});$('.left').addEventListener('dragover',e=>e.preventDefault());$('.left').addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files.length)importPhotos(e.dataTransfer.files)});
function addFrame(){checkpoint();const first=!state.pages;if(first)state.pages=1;const page=Math.max(0,Math.min(state.pages-1,activePage)),item=makePhoto(null,page*W+100,H()*.1,880,H()*.8);state.items.push(item);selected=item.id;crop=false;changed(first?DIRTY.ALL:DIRTY.SCENE|DIRTY.INSPECTOR);showPanel('right','inspector')}
$('#addFrame').onclick=addFrame;$('#addFrameToolbar').onclick=addFrame;
$('#undo').onclick=undo;$('#redo').onclick=redo;$('#doneCrop').onclick=()=>finishCrop();$('#cancelCrop').onclick=()=>finishCrop(true);
$('#framePhotoAction').onclick=()=>choosePhoto(getItem());$('#frameVideoAction').onclick=toggleVideoPreview;$('#frameCropAction').onclick=()=>startCrop(getItem());$('#projectName').onchange=e=>{checkpoint();state.name=e.target.value.trim()||'未命名作品';changed(DIRTY.META)};$('#background').onchange=e=>{checkpoint();state.background=e.target.value;changed(DIRTY.BACKGROUND)};$('#aspect').onchange=e=>{if(e.target.value===state.aspect)return;checkpoint();let oldHeight=H();state.aspect=e.target.value;state.items=transformAspect(state.items,state.pages,oldHeight,H());selected=null;crop=false;changed();if(autoFit)fit(autoFit);notify('已將整幅連續作品等比縮小（如需要）並置中；照片裁切與跨頁關係保留。可按復原還原。')};$('#firstPage').onclick=$('#addPage').onclick=()=>{if(state.pages>=20){notify('每個專案最多 20 頁');return}checkpoint();state.pages++;changed();revealAddedPage(state.pages-1)};$('#addText').onclick=()=>{
 checkpoint();
 const first=!state.pages;if(first)state.pages=1;
 const item=makeText('寫下你的故事',Math.min(state.pages-1,activePage)*W+100,120);
 state.items.push(item);selected=item.id;
 changed(first?DIRTY.ALL:DIRTY.SCENE|DIRTY.INSPECTOR);showPanel('right','inspector');
};
$('#zoomIn').onclick=()=>{autoFit=null;zoom=Math.min(2,zoom+.1);updateViewport()};$('#zoomOut').onclick=()=>{autoFit=null;zoom=Math.max(.02,zoom-.1);updateViewport()};$('#fit').onclick=()=>fit('page');$('#fitAll').onclick=()=>fit('all');
window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.isComposing||exporting||document.querySelector('dialog[open]')?.open)return;if(swapSource&&e.key==='Escape'){swapSource=null;renderCanvasTools();e.preventDefault();return}if(pageDrag){if(e.key==='Escape'){e.preventDefault();endPageDrag()}return}if(drag){if(e.key==='Escape'){e.preventDefault();cancelDrag();if(cropSession)finishCrop(true)}return}if(e.key==='Escape'&&cropSession){e.preventDefault();finishCrop(true);return}if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)||document.activeElement.isContentEditable)return;if(e.key==='Escape'){crop=false;syncSelection();return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}if(document.activeElement.tagName==='BUTTON')return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();duplicate();return}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSelected();return}let i=getItem();if(i&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();checkpointItem(i);let n=e.shiftKey?10:1;i.x+=e.key==='ArrowRight'?n:e.key==='ArrowLeft'?-n:0;i.y+=e.key==='ArrowDown'?n:e.key==='ArrowUp'?-n:0;changed(DIRTY.SCENE|DIRTY.INSPECTOR)}});
function download(blob,name){let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
$('#newProject').onclick=()=>{if((state.items.length||state.assets.length)&&!confirm('建立新專案會清空目前畫布。請先確認已儲存專案 JSON；仍要繼續嗎？'))return;checkpoint();state={version:1,name:'未命名作品',aspect:'portrait',exportScale:1,background:'#f7f4ed',pages:1,assets:[],items:[]};selected=null;crop=false;changed();fit();notify('已建立空白專案；可使用復原回到上一個作品')};
$('#saveProject').onclick=()=>{closeFontPicker();finishCrop();download(new Blob([JSON.stringify(state)],{type:'application/json'}),state.name+'.sequence.json');notify(state.assets.some(linkedOnly)?'專案已下載，包含雲端連結、預覽與排版':'專案已下載，包含素材與可編輯排版')};$('#openProject').onclick=()=>$('#projectInput').click();
function validateProject(p){
 const fail=message=>{throw Error(message)},safeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(id);
 if(!p||typeof p.name!=='string'||p.version!==1||!Array.isArray(p.assets)||!Array.isArray(p.items)||!Number.isInteger(p.pages)||p.pages<0||p.pages>20||(p.pages===0&&p.items.length>0)||!Object.hasOwn(ASPECTS,p.aspect)||!/^#[0-9a-f]{6}$/i.test(p.background))fail('不是有效的序格專案');
 if(p.exportScale===undefined)p.exportScale=1;if(![1,2,3].includes(p.exportScale))fail('匯出倍率無效');
 const assetIds=new Set(),itemIds=new Set(),assetIndex=new Map();
 for(const a of p.assets){
  if(!a||!safeId(a.id)||assetIds.has(a.id)||typeof a.name!=='string'||typeof a.src!=='string'||!Number.isFinite(a.width)||!Number.isFinite(a.height)||a.width<=0||a.height<=0)fail('素材資料或識別碼無效');
  if(a.drive!==undefined){
   if(!a.drive||typeof a.drive.id!=='string'||!/^[A-Za-z0-9_-]{1,256}$/.test(a.drive.id)||typeof a.drive.offline!=='boolean'||typeof a.drive.revision!=='string'||a.drive.revision.length>256)fail('Drive 素材連結無效');
   a.drive={id:a.drive.id,offline:a.drive.offline,revision:a.drive.revision};
  }
  if(isVideo(a)){
   if(!(linkedOnly(a)?a.src===a.poster:VIDEO_URL.test(a.src))||typeof a.poster!=='string'||a.poster.length>1000000||!POSTER_URL.test(a.poster)||!Number.isFinite(a.duration)||a.duration<=0||a.duration>VIDEO_LIMIT)fail('影片資料無效');
  }else if(!IMAGE_URL.test(a.src))fail('照片資料無效');
  assetIds.add(a.id);
  assetIndex.set(a.id,a);
 }
 const bg=p.backgroundConfig===undefined?bgDefault():p.backgroundConfig;
 if(!bg||!['solid','image','gradient'].includes(bg.mode)||!['page','spread'].includes(bg.placement)||!Number.isFinite(bg.focalX)||!Number.isFinite(bg.focalY)||bg.focalX<0||bg.focalX>1||bg.focalY<0||bg.focalY>1||(bg.assetId!==null&&!assetIds.has(bg.assetId)))fail('背景設定無效');p.backgroundConfig=bg;
 if(isVideo(assetIndex.get(bg.assetId)))fail('背景素材須為圖片');
 if((bg.mode==='gradient'||bg.gradient!==undefined)&&!validGradient(bg.gradient))fail('漸層設定無效');
 if((bg.sourceWidth!==undefined&&(!Number.isFinite(bg.sourceWidth)||bg.sourceWidth<=0||bg.sourceWidth>21600))||(bg.sourceOffset!==undefined&&(!Number.isFinite(bg.sourceOffset)||bg.sourceOffset<0||bg.sourceOffset>1e6)))fail('背景範圍無效');
 for(const i of p.items){if(!i||!safeId(i.id)||itemIds.has(i.id)||assetIds.has(i.id)||!['photo','text'].includes(i.type)||!['x','y','w','h','rotation'].every(k=>Number.isFinite(i[k]))||Math.abs(i.x)>Number.MAX_SAFE_INTEGER||Math.abs(i.y)>Number.MAX_SAFE_INTEGER||i.w<=0||i.h<=0||i.w>12000||i.h>12000)fail('版面資料或識別碼無效');itemIds.add(i.id);
 if(i.clipPolygon!==undefined&&(!Array.isArray(i.clipPolygon)||i.clipPolygon.length<3||i.clipPolygon.length>16||!i.clipPolygon.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=-1e-7&&v<=1.0000001))))fail('邊界裁切資料無效');
 if(i.type==='photo'){if(i.mat!==undefined&&(!Number.isFinite(i.mat)||i.mat<0||i.mat>600))fail('相紙邊框無效');if(i.matColor!==undefined&&!/^#[0-9a-f]{6}$/i.test(i.matColor))fail('相紙顏色無效');if(i.matStyle!==undefined&&!['solid','double'].includes(i.matStyle))fail('框線樣式無效');if(i.zoom===undefined)i.zoom=1;if(i.panX===undefined)i.panX=0;if(i.panY===undefined)i.panY=0;if(i.assetId!==null&&!assetIds.has(i.assetId))fail('照片參照不存在');if(!Number.isFinite(i.zoom)||i.zoom<1||i.zoom>5||!Number.isFinite(i.panX)||!Number.isFinite(i.panY))fail('裁切資料無效');let a=assetIndex.get(i.assetId);if(a){let g=geometry(i,a);if(Math.abs(i.panX)>(g.w-i.w)/2+.01||Math.abs(i.panY)>(g.h-i.h)/2+.01)fail('裁切位置超出照片邊界')}}
 else {if(i.fontId===undefined)i.fontId=(FONTS.find(f=>f.id==='arial')||FONTS[0]).id;if(i.fontWeight===undefined)i.fontWeight=400;const font=FONTS.find(f=>f.id===i.fontId);if(!font||!font.weights.includes(i.fontWeight))fail('字體或字重無效');if(!Number.isFinite(i.fontSize)||i.fontSize<=0||i.fontSize>500||typeof i.text!=='string'||!/^#[0-9a-f]{6}$/i.test(i.color)||!['left','center','right'].includes(i.align))fail('文字資料無效');}
 }
 return p;
}
$('#projectInput').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{let next=validateProject(JSON.parse(await f.text()));if(exporting){notify('請等待匯出完成再開啟專案');return}if(state.items.length&&!confirm('開啟專案會取代目前畫布。請先確認已另存；仍要開啟嗎？'))return;checkpoint();state=next;selected=null;crop=false;changed();fit();void restoreFonts();notify('專案已開啟')}catch(err){notify('無法開啟專案：'+err.message)}};
function intersectsPage(i,n,height){const b=window.StudioRenderCore.itemBounds(i);return b.right>n*W&&b.left<(n+1)*W&&b.bottom>0&&b.top<height}
function createExportImageLoader(){
 const images=new Map();
 return src=>{
  let image=images.get(src);
  images.delete(src);
  if(!image)image=decode(src);
  images.set(src,image);
  if(images.size>3)images.delete(images.keys().next().value);
  return image;
 };
}
function paintPhotoBorder(ctx,item){
 const width=borderWidth(item);
 ctx.fillStyle=item.matColor||'#fffdf8';
 const band=(inset,thickness)=>{
  const w=item.w-inset*2,h=item.h-inset*2;
  ctx.fillRect(inset,inset,w,thickness);
  ctx.fillRect(inset,inset+h-thickness,w,thickness);
  ctx.fillRect(inset,inset+thickness,thickness,h-2*thickness);
  ctx.fillRect(inset+w-thickness,inset+thickness,thickness,h-2*thickness);
 };
 if(item.matStyle==='double'&&width>=3){
  band(0,width/3);
  band(2*width/3,width/3);
 }else band(0,width);
}
async function paintProject(ctx,project,n=null,loadImage=decode){
 const height=ASPECTS[project.aspect].height,bg=project.backgroundConfig||bgDefault(),a=project.assets.find(a=>a.id===bg.assetId),width=project.pages*W;
 if(bg.mode==='gradient'){
  for(let page=0;page<(n===null?project.pages:1);page++)paintGradient(ctx,bg.gradient,page*W,height);
 }else{
  ctx.fillStyle=project.background;
  ctx.fillRect(0,0,n===null?width:W,height);
 }
 if(bg.mode==='image'&&a){const spread=bg.placement==='spread',bw=spread?(bg.sourceWidth||width):W,g=backgroundGeometry(a,bw,height,bg.focalX,bg.focalY),img=await loadImage(a.src,a);
  if(spread)ctx.drawImage(img,g.x-(bg.sourceOffset||0)-(n===null?0:n*W),g.y,g.w,g.h);
  else for(let page=0;page<(n===null?project.pages:1);page++) {ctx.save();ctx.beginPath();ctx.rect(page*W,0,W,height);ctx.clip();ctx.drawImage(img,g.x+page*W,g.y,g.w,g.h);ctx.restore()}
 }
 const assets=new Map(project.assets.map(a=>[a.id,a]));
 for(const i of project.items){if(n!==null&&!intersectsPage(i,n,height))continue;ctx.save();ctx.translate(i.x+i.w/2-(n===null?0:n*W),i.y+i.h/2);ctx.rotate(i.rotation*Math.PI/180);ctx.translate(-i.w/2,-i.h/2);ctx.beginPath();ctx.rect(0,0,i.w,i.h);ctx.clip();
  if(i.clipPolygon){ctx.beginPath();i.clipPolygon.forEach(([x,y],index)=>ctx[index?'lineTo':'moveTo'](x*i.w,y*i.h));ctx.closePath();ctx.clip()}
  if(i.type==='photo'){const a=assets.get(i.assetId);if(a){const img=await loadImage(isVideo(a)?a.poster:a.src,a),g=geometry(i,a);ctx.drawImage(img,g.x,g.y,g.w,g.h)}else{ctx.fillStyle='#dedfd3';ctx.fillRect(0,0,i.w,i.h)}if(i.mat>0)paintPhotoBorder(ctx,i)}
  else{ctx.fillStyle=i.color;ctx.font=fontCSS(i);ctx.textBaseline='top';ctx.textAlign=i.align;const x=i.align==='center'?i.w/2:i.align==='right'?i.w:0;let y=0;for(const line of wrapText(ctx,i.text,i.w)){ctx.fillText(line,x,y);y+=i.fontSize*1.2}}ctx.restore();
 }
}
async function renderPage(n,format,scale=state.exportScale||1,loadImage,project=state){if(!loadImage)await waitForFonts();if(![1,2,3].includes(scale))throw Error('匯出倍率無效');const c=document.createElement('canvas');c.width=W*scale;c.height=H()*scale;const ctx=c.getContext('2d');ctx.scale(scale,scale);await paintProject(ctx,project,n,loadImage);return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('圖片轉換失敗')),format,.95))}

// Preview only the current page and its neighbors. The export renderer supplies clean artwork.
let postPreview=null;
function syncPostPreviewPage(index){
 const session=postPreview;
 if(!session)return;
 const page=Math.max(0,Math.min(session.slides.length-1,index));
 if(session.page===page)return;
 session.page=page;
 $('#postPreviewCount').textContent=(page+1)+' / '+session.slides.length;
 $('#postPreviewPrev').disabled=page===0;
 $('#postPreviewNext').disabled=page===session.slides.length-1;
 for(const [number,slide] of session.slides.entries()){
  slide.setAttribute('aria-hidden',String(number!==page));
  if(Math.abs(number-page)>1&&session.renders.has(number)){
   session.renders.delete(number);
   slide.replaceChildren();
  }
 }
 for(const number of [page,page-1,page+1]){
  if(number>=0&&number<session.slides.length)void paintPostPreviewPage(session,number);
 }
}
async function paintPostPreviewPage(session,page){
 if(session.renders.has(page))return;
 const pending={};
 session.renders.set(page,pending);
 const slide=session.slides[page];
 slide.textContent='載入中…';
 const current=()=>postPreview===session&&session.renders.get(page)===pending;
 try{
  await session.fonts;
  if(!current())return;
  const canvas=document.createElement('canvas');
  const scale=.5;
  canvas.width=W*scale;
  canvas.height=session.height*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  await paintProject(ctx,session.project,page,session.loadImage);
  if(current())slide.replaceChildren(canvas);
 }catch(error){
  if(current())slide.textContent='此頁未能預覽';
 }
}
function navigatePostPreview(index){
 if(!postPreview)return;
 syncPostPreviewPage(index);
 const viewport=$('#postPreviewViewport');
 viewport.scrollLeft=postPreview.page*viewport.clientWidth;
}
function openPostPreview(){
 if(exporting||drag||pageDrag||postPreview)return;
 closeFontPicker();
 finishCrop();
 stopVideoPreview();
 renderCanvasTools();
 const project=clone(state),height=ASPECTS[project.aspect].height;
 const dialog=$('#postPreviewDialog'),viewport=$('#postPreviewViewport'),track=$('#postPreviewTrack');
 const status=$('#postPreviewStatus');
 const videoIds=new Set(project.assets.filter(isVideo).map(asset=>asset.id));
 const hasVideo=project.items.some(item=>item.type==='photo'&&videoIds.has(item.assetId));
 $('#postPreviewHelp').textContent=hasVideo?'左右滑動或用方向鍵換頁。影片頁顯示首幀。':'左右滑動，或用方向鍵換頁。';
 status.hidden=true;
 viewport.style.setProperty('--preview-ratio',W/height);
 track.replaceChildren();
 const slides=Array.from({length:project.pages},(_,page)=>{
  const slide=document.createElement('div');
  slide.className='post-preview-page';
  slide.setAttribute('aria-label','第 '+(page+1)+' 頁');
  track.append(slide);
  return slide;
 });
 const session={project,height,slides,renders:new Map(),page:-1,drag:null,scrollFrame:0,loadImage:createExportImageLoader()};
 postPreview=session;
 session.fonts=Promise.all(usedFontGroups(project.items).map(group=>window.StudioFontLoader.ensure(group.id,group.text,group.weight))).catch(()=>{
  if(postPreview!==session)return;
  status.textContent='部分字體未載入，預覽使用可用的替代字體。';
  status.hidden=false;
 });
 dialog.showModal();
 navigatePostPreview(activePage);
 viewport.focus({preventScroll:true});
}
$('#openPostPreview').onclick=openPostPreview;
$('#postPreviewPrev').onclick=()=>{if(postPreview)navigatePostPreview(postPreview.page-1)};
$('#postPreviewNext').onclick=()=>{if(postPreview)navigatePostPreview(postPreview.page+1)};
$('#postPreviewDialog').addEventListener('keydown',event=>{
 if(!postPreview||!['ArrowLeft','ArrowRight'].includes(event.key))return;
 event.preventDefault();
 event.stopPropagation();
 navigatePostPreview(postPreview.page+(event.key==='ArrowRight'?1:-1));
});
$('#postPreviewDialog').addEventListener('close',()=>{
 if(!postPreview)return;
 if(postPreview.scrollFrame)cancelAnimationFrame(postPreview.scrollFrame);
 postPreview=null;
 $('#postPreviewViewport').classList.remove('dragging-preview');
 $('#postPreviewTrack').replaceChildren();
});
$('#postPreviewViewport').addEventListener('scroll',()=>{
 const session=postPreview,viewport=$('#postPreviewViewport');
 if(!session||session.drag||session.scrollFrame)return;
 session.scrollFrame=requestAnimationFrame(()=>{
  session.scrollFrame=0;
  if(postPreview===session&&viewport.clientWidth)syncPostPreviewPage(Math.round(viewport.scrollLeft/viewport.clientWidth));
 });
},{passive:true});
$('#postPreviewViewport').addEventListener('pointerdown',event=>{
 // Touch and trackpad use the browser's horizontal scrolling. Capture a mouse drag explicitly.
 if(!postPreview||event.pointerType!=='mouse'||event.button!==0||postPreview.slides.length<2)return;
 const viewport=event.currentTarget;
 postPreview.drag={id:event.pointerId,x:event.clientX,scroll:viewport.scrollLeft,page:postPreview.page};
 viewport.classList.add('dragging-preview');
 viewport.setPointerCapture(event.pointerId);
});
$('#postPreviewViewport').addEventListener('pointermove',event=>{
 const drag=postPreview?.drag;
 if(drag?.id===event.pointerId)event.currentTarget.scrollLeft=drag.scroll+drag.x-event.clientX;
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('#postPreviewViewport').addEventListener(type,event=>{
 const drag=postPreview?.drag;
 if(drag?.id!==event.pointerId)return;
 postPreview.drag=null;
 event.currentTarget.classList.remove('dragging-preview');
 const delta=event.clientX-drag.x;
 navigatePostPreview(drag.page+(type==='pointerup'&&Math.abs(delta)>=Math.min(60,event.currentTarget.clientWidth*.18)?-Math.sign(delta):0));
});
function wrapText(ctx,text,width){let lines=[];for(let paragraph of text.split('\n')){let line='';for(let char of paragraph){if(line&&ctx.measureText(line+char).width>width){lines.push(line);line=char}else line+=char}lines.push(line)}return lines}
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});function crc32(bytes){let c=0xffffffff;for(let b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function zipStore(files){let chunks=[],central=[],offset=0;const u16=(v,o,n)=>v.setUint16(o,n,true),u32=(v,o,n)=>v.setUint32(o,n,true);for(let f of files){let name=new TextEncoder().encode(f.name),data=f.data,crc=crc32(data),local=new Uint8Array(30+name.length),v=new DataView(local.buffer);u32(v,0,0x04034b50);u16(v,4,20);u32(v,14,crc);u32(v,18,data.length);u32(v,22,data.length);u16(v,26,name.length);local.set(name,30);chunks.push(local,data);let c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);u32(cv,0,0x02014b50);u16(cv,4,20);u16(cv,6,20);u32(cv,16,crc);u32(cv,20,data.length);u32(cv,24,data.length);u16(cv,28,name.length);u32(cv,42,offset);c.set(name,46);central.push(c);offset+=local.length+data.length}let centralSize=central.reduce((s,c)=>s+c.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);u32(ev,0,0x06054b50);u16(ev,8,files.length);u16(ev,10,files.length);u32(ev,12,centralSize);u32(ev,16,offset);return new Blob([...chunks,...central,end],{type:'application/zip'})}
function updateExportInfo(){
 const scale=state.exportScale||1;
 $('#exportScale').value=scale;
 $('#outputSize').textContent=W*scale+' px · '+scale+'× 輸出';
}
function archiveName(name){
 const clean=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').trim().replace(/[. ]+$/,'')||'未命名作品';
 const safe=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(clean)?'_'+clean:clean;
 return safe+'.zip';
}
function pageExportName(page,extension){
 return 'page-'+String(page+1).padStart(2,'0')+'.'+extension;
}
function pageVideoAssets(project,page,assets=new Map(project.assets.filter(isVideo).map(asset=>[asset.id,asset]))){
 if(!assets.size)return [];
 const ids=new Set();
 const height=ASPECTS[project.aspect].height;
 for(const item of project.items){
  if(item.type==='photo'&&assets.has(item.assetId)&&intersectsPage(item,page,height))ids.add(item.assetId);
 }
 return [...ids].map(id=>assets.get(id));
}
function videoRecorderType(){
 if(typeof window.MediaRecorder!=='function')return null;
 return ['video/mp4;codecs=avc1.420028','video/mp4','video/webm;codecs=vp8','video/webm']
  .find(type=>window.MediaRecorder.isTypeSupported(type))||null;
}
function videoExtension(type){return type.startsWith('video/mp4')?'mp4':'webm'}
function exportPlan(){
 const assets=new Map(state.assets.filter(isVideo).map(asset=>[asset.id,asset]));
 const sourceVideos=Array.from({length:state.pages},(_,page)=>pageVideoAssets(state,page,assets));
 const hasVideo=sourceVideos.some(videos=>videos.length);
 const allVideo=hasVideo&&$('#exportMode').value==='all';
 const format=$('#exportFormat').value==='image/png'?'image/png':'image/jpeg';
 const codec=hasVideo?videoRecorderType():null;
 const pages=sourceVideos.map((videos,page)=>{
  const video=allVideo||videos.length>0;
  const ext=video?(codec?videoExtension(codec):null):(format==='image/png'?'png':'jpg');
  return {page,videos,video,name:ext?pageExportName(page,ext):null};
 });
 return {hasVideo,allVideo,format,codec,pages,archive:archiveName(state.name),scale:state.exportScale||1};
}
function renderExportPlan(){
 $('#exportError').textContent='';
 const plan=exportPlan();
 const videos=plan.pages.filter(page=>page.video).length,images=plan.pages.length-videos;
 $('#exportVideoControls').hidden=!plan.hasVideo;
 $('#exportImageFormat').hidden=!images;
 $('#exportImageScale').hidden=!images;
 if(plan.hasVideo){
  const details=plan.allVideo?'純照片頁會成為 3 秒靜止影片。':'其餘頁面依圖片格式輸出。';
  $('#exportVideoHint').textContent=plan.codec?details+'影片以 1× 靜音輸出。錄製期間請保持此分頁在前景。':'此瀏覽器不支援影片輸出。';
 }
 const summary=[];
 if(videos)summary.push(videos+' 頁影片'+(plan.codec?' · '+videoExtension(plan.codec).toUpperCase()+' · '+W+' × '+H()+' px':''));
 if(images)summary.push(images+' 頁圖片 · '+W*plan.scale+' × '+H()*plan.scale+' px');
 $('#exportInfo').textContent=summary.join(' ／ ');
 $('#exportArchiveName').textContent='ZIP 檔名 '+plan.archive;
 $('#exportFileNames').textContent=plan.pages.map(({page,name})=>name||'P'+(page+1)+' 影片格式不支援').join('\n');
 $('#download').disabled=!!(exporting||(plan.hasVideo&&!plan.codec));
}
$('#exportMode').onchange=$('#exportFormat').onchange=renderExportPlan;
$('#exportScale').onchange=e=>{
 if(exporting){e.target.value=state.exportScale;return}
 checkpoint();state.exportScale=+e.target.value;scheduleSave();updateExportInfo();renderExportPlan();
};
$('#export').onclick=()=>{
 closeFontPicker();finishCrop();stopVideoPreview();renderCanvasTools();
 updateExportInfo();renderExportPlan();$('#exportDialog').showModal();
};
$('#download').onclick=exportZip;
async function renderVideoPage(project,page,assets,format){
 const canvas=document.createElement('canvas');
 if(typeof canvas.captureStream!=='function')throw Error('瀏覽器不支援影片匯出');
 canvas.width=W;
 canvas.height=ASPECTS[project.aspect].height;
 const ctx=canvas.getContext('2d');
 const videos=new Map(),images=new Map(),chunks=[];
 let recorder,stream,playTimer,stopTimer,recordingError;
 try{
  for(const asset of assets)videos.set(asset.id,await loadVideo(asset.src));
  const duration=videos.size?Math.max(...[...videos.values()].map(video=>video.duration)):3;
  const assetIds=new Set(project.items.filter(item=>item.type==='photo'&&intersectsPage(item,page,canvas.height)).map(item=>item.assetId));
  if(project.backgroundConfig?.mode==='image')assetIds.add(project.backgroundConfig.assetId);
  const pageProject={...project,items:project.items.filter(item=>intersectsPage(item,page,canvas.height)),
   assets:project.assets.filter(asset=>assetIds.has(asset.id))};
  for(const asset of pageProject.assets)if(!isVideo(asset))images.set(asset.src,await decode(asset.src));
  const load=(src,asset)=>videos.get(asset?.id)||images.get(src);
  const paint=()=>paintProject(ctx,pageProject,page,load);
  await paint();
  stream=canvas.captureStream(30);
  recorder=new window.MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:9000000});
  const recorded=new Promise((resolve,reject)=>{
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)};
   recorder.onerror=()=>{recordingError=Error('錄製影片失敗');reject(recordingError)};
   recorder.onstop=()=>{
    const blob=new Blob(chunks,{type:recorder.mimeType||format});
    if(blob.size)resolve(blob);else reject(Error('匯出的影片沒有畫面'));
   };
  });
  // Attach a handler while frames are being drawn so a codec error cannot become an unhandled rejection.
  recorded.catch(()=>{});
  recorder.start();
  await Promise.race([
   Promise.all([...videos.values()].map(video=>video.play())),
   recorded.then(()=>{throw Error('影片錄製提前結束')}),
   new Promise((_,reject)=>{playTimer=setTimeout(()=>reject(Error('影片啟播逾時')),15000)})
  ]);
  clearTimeout(playTimer);
  const start=performance.now();
  do{
   if(recordingError)throw recordingError;
   if(document.hidden||recorder.state!=='recording')throw Error('請保持此分頁在前景並重試影片匯出');
   await paint();
   await new Promise(resolve=>setTimeout(resolve,1000/30));
  }while(performance.now()-start<duration*1000);
  recorder.stop();
  return await Promise.race([recorded,new Promise((_,reject)=>{
   stopTimer=setTimeout(()=>reject(Error('影片編碼逾時')),15000);
  })]);
 }finally{
  clearTimeout(playTimer);
  clearTimeout(stopTimer);
  if(recorder&&recorder.state!=='inactive'){try{recorder.stop()}catch{}}
  stream?.getTracks().forEach(track=>track.stop());
  for(const video of videos.values())releaseVideo(video);
 }
}
function intersectsSequence(item,project){
 const bounds=window.StudioRenderCore.itemBounds(item);
 return bounds.left<W*project.pages&&bounds.right>0&&bounds.bottom>0&&bounds.top<ASPECTS[project.aspect].height;
}
async function exportZip(){
 if(exporting)return;
 const button=$('#download'),plan=exportPlan(),driveUrls=[];
 $('#exportError').textContent='';
 if(plan.hasVideo&&!plan.codec){notify('瀏覽器不支援影片匯出');return}
 stopVideoPreview();
 commitGesture();
 fontSelectionGeneration++;fontAttempt=null;
 exporting=true;
 $('.app').inert=true;document.querySelector('header').inert=true;
 const inputs=['download','exportScale','exportFormat','exportMode'];
 for(const id of inputs)$('#'+id).disabled=true;
 try{
  const files=[],loadImage=createExportImageLoader();
  const project={...state,assets:state.assets.slice()};
  const used=new Set(project.items.filter(i=>i.type==='photo'&&intersectsSequence(i,project)).map(i=>i.assetId));
  if(project.backgroundConfig?.mode==='image')used.add(project.backgroundConfig.assetId);
  const missing=[];
  for(const [index,asset] of project.assets.entries()){
   if(!used.has(asset.id)||!linkedOnly(asset))continue;
   button.textContent='讀取原檔：'+asset.name;
   try{
    const {blob}=await window.StudioDrive.original(asset.drive);
    const src=URL.createObjectURL(blob);driveUrls.push(src);
    project.assets[index]={...asset,src};
   }catch(error){missing.push(asset.name+'：'+error.message)}
  }
  if(missing.length)throw Error(missing.join('；'));
  const originals=new Map(project.assets.map(a=>[a.id,a]));
  await waitForFonts();
  for(const {page,videos,video,name} of plan.pages){
   button.textContent=`正在匯出 ${page+1} / ${plan.pages.length}…`;
   const blob=video?await renderVideoPage(project,page,videos.map(a=>originals.get(a.id)),plan.codec):await renderPage(page,plan.format,plan.scale,loadImage,project);
   if(video&&!name.endsWith('.'+videoExtension(blob.type)))throw Error('錄製格式和預定檔名不一致');
   files.push({name,data:new Uint8Array(await blob.arrayBuffer())});
  }
  download(zipStore(files),plan.archive);
  $('#exportDialog').close();
  notify('已匯出所有頁面。ZIP 檔名 '+plan.archive);
 }catch(error){
  const message='匯出失敗：'+error.message;
  if($('#exportDialog').open)$('#exportError').textContent=message;
  else notify(message);
 }
 finally{
  for(const url of driveUrls)URL.revokeObjectURL(url);
  exporting=false;$('.app').inert=false;document.querySelector('header').inert=false;
  for(const id of inputs)$('#'+id).disabled=false;
  flushPreviewSources();queuePreviews();renderProperties();renderCanvasTools();
  button.textContent='匯出所有頁面 ZIP ↓';
 }
}
function backgroundGeometry(a,width,height,focalX=.5,focalY=.5){const scale=Math.max(width/a.width,height/a.height),w=a.width*scale,h=a.height*scale;return {w,h,x:(width-w)*focalX,y:(height-h)*focalY}}
function validGradient(gradient){
 return !!gradient&&[gradient.start,gradient.end].every(color=>typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color))&&GRADIENT_ANGLES.includes(gradient.angle);
}
function gradientCSS({start,end,angle}){
 return `linear-gradient(${angle}deg in srgb, ${start}, ${end})`;
}
function paintGradient(ctx,{start,end,angle},x,height){
 const radians=angle*Math.PI/180;
 const dx=Math.sin(radians),dy=-Math.cos(radians);
 const half=(Math.abs(dx)*W+Math.abs(dy)*height)/2;
 const cx=x+W/2,cy=height/2;
 const fill=ctx.createLinearGradient(cx-dx*half,cy-dy*half,cx+dx*half,cy+dy*half);
 fill.addColorStop(0,start);
 fill.addColorStop(1,end);
 ctx.fillStyle=fill;
 ctx.fillRect(x,0,W,height);
}
function contrastText(colors){
 const luminance=color=>{
  const rgb=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16)/255);
  const linear=rgb.map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
 };
 const values=colors.map(luminance);
 const dark=Math.min(...values.map(value=>(value+.05)/.05));
 const light=Math.min(...values.map(value=>1.05/(value+.05)));
 return dark>=light?'#000000':'#ffffff';
}
function suggestedTextColor(){
 const bg=state.backgroundConfig||bgDefault();
 if(bg.mode==='image'&&bg.assetId)return '#ffffff';
 if(bg.mode==='gradient')return contrastText([bg.gradient.start,bg.gradient.end]);
 return PALETTES.find(([,color])=>color===state.background)?.[2]||contrastText([state.background]);
}
function renderBackgroundFill(bg,layer){
 $('#bgSolidControls').hidden=bg.mode!=='solid';
 $('#bgImageControls').hidden=bg.mode!=='image';
 $('#bgGradientControls').hidden=bg.mode!=='gradient';
 const gradient=bg.mode==='gradient'?bg.gradient:null;
 writeStyle(layer.style,'backgroundImage',gradient?gradientCSS(gradient):'none');
 writeStyle(layer.style,'backgroundSize',W+'px '+H()+'px');
 writeStyle(layer.style,'backgroundRepeat','repeat-x');
 if(gradient){
  $('#gradientStart').value=gradient.start;
  $('#gradientEnd').value=gradient.end;
  $('#gradientAngle').value=gradient.angle;
  Array.from($('#gradientSwatches').children).forEach((button,index)=>{
   const [,start,end,angle]=GRADIENTS[index];
   button.setAttribute('aria-pressed',String(gradient.start===start&&gradient.end===end&&gradient.angle===angle));
  });
 }
 const color=suggestedTextColor();
 $('#paletteSuggestion').textContent=bg.mode==='image'&&bg.assetId?'圖片背景預設建議白字':'建議文字色 '+color;
}
function renderBackground(){
 const bg=state.backgroundConfig||bgDefault(),layer=$('#backgroundLayer');
 renderBackgroundFill(bg,layer);
 if(lastBackground?.color!==state.background)$('#canvas').style.background=state.background;$('#background').value=state.background;
 $('#bgMode').value=bg.mode;$('#bgPlacement').value=bg.placement;$('#bgFocalX').value=bg.focalX;$('#bgFocalY').value=bg.focalY;
 const select=$('#bgAsset'),signature=JSON.stringify(state.assets.filter(a=>!isVideo(a)).map(a=>[a.id,a.name]));
 if(signature!==lastAssetOptions){select.replaceChildren();const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='選擇背景照片…';select.append(placeholder);for(const a of state.assets.filter(a=>!isVideo(a))){const option=document.createElement('option');option.value=a.id;option.textContent=a.name;select.append(option)}lastAssetOptions=signature}
 select.value=bg.assetId||'';
 const a=ensureScene().getAsset(bg.assetId),base=[bg.mode,bg.assetId,bg.placement,bg.sourceWidth,bg.sourceOffset,state.pages,H()].join('|');
 if(lastBackground?.base!==base||lastBackground.src!==a?.src){
  layer.replaceChildren();if(bg.mode==='image'&&a){
   const width=bg.placement==='spread'?state.pages*W:W;
   for(let n=0;n<(bg.placement==='spread'?1:state.pages);n++){
    const clip=document.createElement('div');clip.className='background-page';Object.assign(clip.style,{left:n*W+'px',width:width+'px',height:H()+'px'});
    const img=document.createElement('img');img.loading='lazy';img.decoding='async';setPreviewSource(img,a);img.alt='';clip.append(img);layer.append(clip);
   }
  }
 }
 if(bg.mode==='image'&&a){const width=bg.placement==='spread'?state.pages*W:W,g=backgroundGeometry(a,bg.placement==='spread'?(bg.sourceWidth||width):width,H(),bg.focalX,bg.focalY);if(bg.placement==='spread')g.x-=bg.sourceOffset||0;layer.querySelectorAll('img').forEach(img=>{for(const [key,value] of Object.entries({left:g.x+'px',top:g.y+'px',width:g.w+'px',height:g.h+'px'}))writeStyle(img.style,key,value)})}
 lastBackground={base,src:a?.src,focalX:bg.focalX,focalY:bg.focalY,color:state.background};
}
async function waitForFonts(){await Promise.all(usedFontGroups().map(group=>window.StudioFontLoader.ensure(group.id,group.text,group.weight)))}
function backgroundWithAsset(assetId){
 const bg={...(state.backgroundConfig||bgDefault()),assetId,mode:'image'};
 delete bg.sourceWidth;
 delete bg.sourceOffset;
 return bg;
}
function setBackground(key,value){
 const bg=state.backgroundConfig||bgDefault();
 const next=key==='assetId'?backgroundWithAsset(value):{...bg,[key]:value};
 if(key==='placement'){
  delete next.sourceWidth;
  delete next.sourceOffset;
 }
 if(next.mode==='gradient'&&!next.gradient){
  const [,start,end,angle]=GRADIENTS[0];
  next.gradient={start,end,angle};
 }
 if(JSON.stringify(bg)===JSON.stringify(next))return;
 checkpoint();
 state.backgroundConfig=next;
 changed(DIRTY.BACKGROUND);
}
$('#bgMode').onchange=e=>setBackground('mode',e.target.value);
$('#bgAsset').onchange=e=>setBackground('assetId',e.target.value||null);
$('#bgPlacement').onchange=e=>setBackground('placement',e.target.value);
for(const [id,key] of [['bgFocalX','focalX'],['bgFocalY','focalY']])bindLive($('#'+id),v=>{state.backgroundConfig={...(state.backgroundConfig||bgDefault()),[key]:Number(v)};invalidateRender(DIRTY.BACKGROUND)});
$('#importBackground').onclick=()=>$('#backgroundInput').click();
$('#backgroundInput').onchange=async e=>{await importPhotos(e.target.files,'background');e.target.value=''};
PALETTES.forEach(([name,color,textColor])=>{
 const button=document.createElement('button');
 button.style.background=color;button.style.color=textColor;
 button.dataset.tip=name+' · '+color;
 button.setAttribute('aria-label',name+'，背景 '+color+'，建議文字 '+textColor);
 button.textContent=name;
 button.onclick=()=>{
  checkpoint();
  state.background=color;
  state.backgroundConfig={...(state.backgroundConfig||bgDefault()),mode:'solid'};
  changed(DIRTY.BACKGROUND);
 };
 $('#paletteSwatches').append(button);
});
for(const [name,start,end,angle] of GRADIENTS){
 const gradient={start,end,angle};
 const button=document.createElement('button');
 button.textContent=name;
 button.style.backgroundImage=gradientCSS(gradient);
 button.style.color=contrastText([start,end]);
 button.setAttribute('aria-pressed','false');
 button.onclick=()=>{
  const bg=state.backgroundConfig||bgDefault();
  if(bg.mode==='gradient'){setBackground('gradient',gradient);return}
  checkpoint();
  state.backgroundConfig={...bg,mode:'gradient',gradient};
  changed(DIRTY.BACKGROUND);
 };
 $('#gradientSwatches').append(button);
}
for(const [id,key] of [['gradientStart','start'],['gradientEnd','end'],['gradientAngle','angle']]){
 $('#'+id).onchange=e=>{
  const gradient=state.backgroundConfig?.gradient;
  if(!gradient)return;
  const next={...gradient,[key]:key==='angle'?Number(e.target.value):e.target.value};
  if(validGradient(next))setBackground('gradient',next);
 };
}
$('#applySuggestedColor').onclick=()=>{
 closeFontPicker();
 if(drag)cancelDrag();
 finishCrop();
 commitGesture();
 const color=suggestedTextColor();
 const texts=state.items.filter(item=>item.type==='text');
 if(!texts.length){notify('目前作品沒有文字');return}
 const affected=texts.filter(item=>item.color!==color);
 if(!affected.length){notify('全部文字已使用建議色');return}
 pushPatch(affected);
 for(const item of affected)item.color=color;
 invalidateRender(DIRTY.SCENE|DIRTY.INSPECTOR);
 scheduleSave();
 notify('已套用建議色到全部文字');
};
$('#fillAssets').onclick=()=>{if(!state.assets.length||!emptySlots().length)return;checkpoint();fillSlots(state.assets);changed()};
$('#importOrder').parentElement.hidden=true;
const templateTabs=[$('#builtinLayoutsTab'),$('#spreadLayoutsTab'),$('#myLayoutsTab')];
const layoutFilterControls=[[$('#showFullbleedLayouts'),'fullbleed'],[$('#showWhitespaceLayouts'),'whitespace']];
function syncLayoutFilters(){
 for(const [control,key] of layoutFilterControls)control.checked=builtinFilters[builtinLayoutMode][key];
}
function showTemplateTab(index){
 const builtinPanel=$('#builtinLayoutsPanel'),personalPanel=$('#myLayoutsPanel'),isBuiltin=index<2;
 templateTabs.forEach((button,n)=>{
  button.setAttribute('aria-selected',String(n===index));
  button.tabIndex=n===index?0:-1;
 });
 builtinPanel.hidden=!isBuiltin;
 personalPanel.hidden=isBuiltin;
 if(!isBuiltin){renderMyTemplates();return}
 builtinPanel.setAttribute('aria-labelledby',templateTabs[index].id|| (index===0?'builtinLayoutsTab':'spreadLayoutsTab'));
 if(index!==builtinLayoutMode){
  builtinFilters[builtinLayoutMode].page=templatePage;
  builtinLayoutMode=index;
  templatePage=builtinFilters[index].page;
  syncLayoutFilters();
 }
 renderTemplates();
}
syncLayoutFilters();
templateTabs.forEach((button,index)=>{
 button.onclick=()=>showTemplateTab(index);
 button.addEventListener('keydown',event=>{
  const last=templateTabs.length-1;
  const target=event.key==='Home'?0:event.key==='End'?last:event.key==='ArrowLeft'?(index+last)%templateTabs.length:event.key==='ArrowRight'?(index+1)%templateTabs.length:null;
  if(target===null)return;
  event.preventDefault();event.stopPropagation();
  showTemplateTab(target);
  templateTabs[target].focus();
 });
});
for(const [control,key] of layoutFilterControls){
 control.onchange=()=>{builtinFilters[builtinLayoutMode][key]=control.checked;templatePage=0;renderTemplates()};
}
$('#templatePrev').onclick=()=>{templatePage--;renderTemplates()};
$('#templateNext').onclick=()=>{templatePage++;renderTemplates()};
const drawerButtons=[...document.querySelectorAll('.mobile-nav [data-drawer]')];
function markDrawer(name){
 document.body.dataset.drawer=name;
 for(const button of drawerButtons)button.setAttribute('aria-pressed',String(button.dataset.drawer===name));
}
markDrawer('canvas');
function showPanel(side,name){closeFontPicker();document.querySelectorAll(`[data-${side}-tab]`).forEach(b=>b.setAttribute('aria-selected',String(b.dataset[side+'Tab']===name)));const panels=side==='left'?['assets','templates']:['inspector','background'];if(panels.includes(document.body.dataset.drawer))markDrawer(name);panels.forEach(id=>$('#'+id+'Panel').hidden=id!==name);if(side==='left')invalidateRender(name==='assets'?DIRTY.ASSETS:DIRTY.TEMPLATES)}
for(const side of ['left','right']){
 const buttons=[...document.querySelectorAll(`[data-${side}-tab]`)];
 buttons.forEach((button,index)=>{button.onclick=()=>showPanel(side,button.dataset[side+'Tab']);button.addEventListener('keydown',e=>{let next=e.key==='ArrowRight'?(index+1)%buttons.length:e.key==='ArrowLeft'?(index+buttons.length-1)%buttons.length:e.key==='Home'?0:e.key==='End'?buttons.length-1:null;if(next===null)return;e.preventDefault();e.stopPropagation();buttons[next].click();buttons[next].focus()})});
}

drawerButtons.forEach(b=>b.onclick=()=>{markDrawer(b.dataset.drawer);if(['assets','templates'].includes(b.dataset.drawer))showPanel('left',b.dataset.drawer);if(['inspector','background'].includes(b.dataset.drawer))showPanel('right',b.dataset.drawer);requestAnimationFrame(()=>{if(autoFit)fit(autoFit)})});
const LEFT_WIDTH_KEY='sequence-studio.left-width';
const LEFT_MIN=168;
const sidebarResizer=$('#leftResize');
let leftPreference=null,leftResize=null,fitRequest=0;
try{
 const saved=Number(window.localStorage.getItem(LEFT_WIDTH_KEY));
 if(saved>=LEFT_MIN&&saved<=460)leftPreference=saved;
}catch{}
function leftWidthRange(){
 const viewport=window.innerWidth||1200;
 return {min:LEFT_MIN,max:Math.max(LEFT_MIN,Math.min(460,viewport-(viewport<=1100?200:232)-370))};
}
function defaultLeftWidth(){return (window.innerWidth||1200)<=1100?185:218}
function setLeftWidth(value){
 const {min,max}=leftWidthRange();
 const width=Math.round(Math.max(min,Math.min(max,value)));
 $('.app').style.setProperty('--left-width',width+'px');
 sidebarResizer.setAttribute('aria-valuemin',String(min));
 sidebarResizer.setAttribute('aria-valuemax',String(max));
 sidebarResizer.dataset.width=String(width);
 sidebarResizer.setAttribute('aria-valuenow',String(width));
 sidebarResizer.setAttribute('aria-valuetext',width+' 像素');
 return width;
}
function currentLeftWidth(){
 return Number(sidebarResizer.dataset.width)||defaultLeftWidth();
}
function finishLeftWidth(value,persist=true){
 const width=setLeftWidth(value);
 if(persist){
  leftPreference=width;
  try{window.localStorage.setItem(LEFT_WIDTH_KEY,String(width))}catch{}
 }
 if(autoFit)fit(autoFit);
 else invalidateRender(DIRTY.SCENE);
}
sidebarResizer.addEventListener('pointerdown',event=>{
 if(event.button!==0||leftResize||drag||pageDrag||exporting)return;
 event.preventDefault();
 sidebarResizer.focus({preventScroll:true});
 sidebarResizer.setPointerCapture(event.pointerId);
 leftResize={id:event.pointerId,x:event.clientX,width:currentLeftWidth(),frame:0,target:currentLeftWidth()};
 $('.app').classList.add('resizing-sidebar');
});
sidebarResizer.addEventListener('pointermove',event=>{
 const resize=leftResize;
 if(resize?.id!==event.pointerId)return;
 resize.target=resize.width+event.clientX-resize.x;
 if(!resize.frame)resize.frame=requestAnimationFrame(()=>{
  resize.frame=0;
  if(leftResize===resize)setLeftWidth(resize.target);
 });
});
function stopLeftResize(event,commit=false){
 const resize=leftResize;
 if(!resize||(event?.pointerId!==undefined&&resize.id!==event.pointerId))return;
 if(resize.frame)cancelAnimationFrame(resize.frame);
 leftResize=null;
 $('.app').classList.remove('resizing-sidebar');
 if(sidebarResizer.hasPointerCapture(resize.id))sidebarResizer.releasePointerCapture(resize.id);
 const target=commit&&Number.isFinite(event.clientX)?resize.width+event.clientX-resize.x:resize.width;
 finishLeftWidth(target,commit);
}
sidebarResizer.addEventListener('pointerup',event=>stopLeftResize(event,true));
sidebarResizer.addEventListener('pointercancel',stopLeftResize);
sidebarResizer.addEventListener('lostpointercapture',stopLeftResize);
sidebarResizer.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&leftResize){event.preventDefault();event.stopPropagation();stopLeftResize();return}
 if(leftResize||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();event.stopPropagation();
 const {min,max}=leftWidthRange();
 const step=event.shiftKey?48:16;
 const target=event.key==='Home'?min:event.key==='End'?max:currentLeftWidth()+(event.key==='ArrowRight'?step:-step);
 finishLeftWidth(target);
});
$('#toggleLeftWidth').onclick=()=>{
 const normal=defaultLeftWidth(),wide=Math.min(360,leftWidthRange().max);
 finishLeftWidth(currentLeftWidth()<=normal?wide:normal);
};
setLeftWidth(leftPreference??defaultLeftWidth());
window.addEventListener('resize',()=>{
 if(leftResize)stopLeftResize();
 setLeftWidth(leftPreference??defaultLeftWidth());
});
window.addEventListener('blur',()=>stopLeftResize());
if(window.ResizeObserver)new ResizeObserver(()=>{
 if(autoFit&&!drag&&!leftResize&&!fitRequest)fitRequest=requestAnimationFrame(()=>{
  fitRequest=0;
  if(autoFit&&!drag&&!leftResize)fit(autoFit);
 });
}).observe($('#workspace'));


// Personal templates are independent of project snapshots and drag updates.
const MY_TEMPLATE_KEY='sequence-studio.my-templates.v1';
let templateDB=null,templateSaving=false,myTemplatePage=0,thumbnailQueue=Promise.resolve();
let myTemplates=[],myTemplateRaw=null,myTemplateRevision=0,myTemplateMarkup='',editingTemplate=null,templateReadFailed=false;
function clipTemplateItem(i,left,right,height,top=0){
 const r=i.rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r),cx=i.x+i.w/2,cy=i.y+i.h/2;
 let points=(i.clipPolygon||[[0,0],[1,0],[1,1],[0,1]]).map(([x,y])=>{x=(x-.5)*i.w;y=(y-.5)*i.h;return [cx+x*c-y*s,cy+x*s+y*c]});
 for(const [axis,bound,sign] of [[0,left,1],[0,right,-1],[1,top,1],[1,height,-1]]){
  const output=[];for(let n=0;n<points.length;n++){const a=points[n],b=points[(n+1)%points.length],insideA=sign*(a[axis]-bound)>=0,insideB=sign*(b[axis]-bound)>=0;if(insideA)output.push(a);if(insideA!==insideB){const t=(bound-a[axis])/(b[axis]-a[axis]);output.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}}points=output;
 }
 if(points.length<3||Math.abs(points.reduce((sum,a,n)=>{const b=points[(n+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1]},0))<.001)return null;
 return points.map(([x,y])=>[Math.max(0,Math.min(1,((x-cx)*c+(y-cy)*s)/i.w+.5)),Math.max(0,Math.min(1,(-(x-cx)*s+(y-cy)*c)/i.h+.5))]);
}
function captureMyTemplate(name,start,end){
 name=String(name).trim();if(!name||name.length>80)throw Error('請輸入 1–80 字的模板名稱');
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>state.pages)throw Error('頁面範圍須為現有頁面，且起始頁不可大於結束頁');
 const left=(start-1)*W,right=end*W,items=[];
 for(const source of state.items){const polygon=clipTemplateItem(source,left,right,H());if(!polygon)continue;const i=clone(source);i.x-=left;i.clipPolygon=polygon;if(i.type==='photo')Object.assign(i,{assetId:null,zoom:1,panX:0,panY:0});items.push(i)}
 const bg=clone(state.backgroundConfig||bgDefault()),asset=state.assets.find(a=>a.id===bg.assetId);
 if(bg.mode==='image'&&bg.placement==='spread'){bg.sourceWidth=bg.sourceWidth||state.pages*W;bg.sourceOffset=(bg.sourceOffset||0)+left}
 const project={version:1,name,aspect:state.aspect,pages:end-start+1,background:state.background,backgroundConfig:bg,exportScale:1,assets:asset?[clone(asset)]:[],items};
 return validateMyTemplate({id:uid(),name,project});
}
function validateMyTemplate(value){
 if(!value||typeof value.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(value.id)||typeof value.name!=='string'||!value.name.trim()||value.name.length>80||!value.project||value.project.pages<1||!Array.isArray(value.project.items)||value.project.items.length>10000||!Array.isArray(value.project.assets)||value.project.assets.length>1)throw Error('模板格式無效');
 const p=validateProject(clone(value.project));
 if(p.items.some(i=>Math.abs(i.x)>1e6||Math.abs(i.y)>1e6||Math.abs(i.rotation)>360||i.type==='photo'&&(i.assetId!==null||i.zoom!==1||i.panX!==0||i.panY!==0)))throw Error('模板必須使用有效空框');
 if(p.assets.length&&p.assets[0].id!==p.backgroundConfig.assetId)throw Error('模板只能保留背景素材');
 // Rebuild a plain schema; imported arbitrary fields are never retained.
 p.items=p.items.map(i=>Object.fromEntries((i.type==='photo'?['id','type','x','y','w','h','rotation','assetId','zoom','panX','panY','clipPolygon','mat','matColor','matStyle']:['id','type','x','y','w','h','rotation','text','fontId','fontWeight','fontSize','color','align','clipPolygon']).filter(k=>i[k]!==undefined).map(k=>[k,clone(i[k])])));
 return {id:value.id,name:value.name.trim(),project:{version:1,name:value.name.trim(),aspect:p.aspect,pages:p.pages,background:p.background,backgroundConfig:clone(p.backgroundConfig),exportScale:1,assets:p.assets.map(a=>({id:a.id,name:a.name,src:a.src,width:a.width,height:a.height,...(a.drive?{drive:a.drive}:{})})),items:p.items}};
}
async function initMyTemplateStore(){
 try{if(!window.indexedDB)return;templateDB=await new Promise((resolve,reject)=>{const r=indexedDB.open('sequence-studio-templates',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('其他分頁阻擋模板儲存'))});templateDB.onversionchange=()=>{templateDB.close();templateDB=null;templateReadFailed=true;$('#myTemplateStatus').textContent='模板儲存格式已更新，請重新整理。'}}catch(error){$('#myTemplateStatus').textContent='模板使用相容儲存模式，背景圖片容量有限；請定期匯出備份。'}
}
async function templateStoredRaw(){
 if(!templateDB)return window.localStorage.getItem(MY_TEMPLATE_KEY);
 return new Promise((resolve,reject)=>{const tx=templateDB.transaction('library','readonly'),r=tx.objectStore('library').get('current');r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error)});
}
async function readMyTemplates(){
 try{const raw=await templateStoredRaw(),data=raw?JSON.parse(raw):{version:1,templates:[]};if(data.version!==1||!Array.isArray(data.templates)||data.templates.length>100)throw Error('模板備份版本無效');const list=data.templates.map(validateMyTemplate);if(new Set(list.map(t=>t.id)).size!==list.length)throw Error('重複的模板識別碼');myTemplates=list;myTemplateRaw=raw;templateReadFailed=false;myTemplateRevision++;return list}
 catch(error){templateReadFailed=true;$('#myTemplateStatus').textContent='無法讀取模板；原資料未覆寫。'+error.message;return []}
}
async function saveTemplateRecord(next){
 if(templateReadFailed)throw Error('模板資料未能讀取，請重新整理或先匯出可讀取的備份');
 if(templateSaving)throw Error('模板正在儲存，請稍後重試');
 if(next.length>100)throw Error('最多保存 100 個模板');const clean=next.map(validateMyTemplate);if(new Set(clean.map(t=>t.id)).size!==clean.length)throw Error('重複的模板識別碼');
 const raw=JSON.stringify({version:1,templates:clean}),expected=myTemplateRaw;let conflict=false;templateSaving=true;
 try{
  if(templateDB)await new Promise((resolve,reject)=>{const tx=templateDB.transaction('library','readwrite'),store=tx.objectStore('library'),r=store.get('current');r.onsuccess=()=>{if((r.result??null)!==expected){conflict=true;tx.abort();return}store.put(raw,'current')};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('模板儲存取消'))});
  else{if(window.localStorage.getItem(MY_TEMPLATE_KEY)!==expected){conflict=true;throw Error('conflict')}window.localStorage.setItem(MY_TEMPLATE_KEY,raw)}
 }catch(error){if(conflict){await readMyTemplates();invalidateRender(DIRTY.TEMPLATES);throw Error('其他分頁已更新模板，已重新載入；請重試此操作')}throw Error('模板儲存失敗，可能空間不足。請先匯出備份，或縮小背景圖片。')}
 finally{templateSaving=false}
 myTemplates=clean;myTemplateRaw=raw;myTemplateRevision++;invalidateRender(DIRTY.TEMPLATES);$('#myTemplateStatus').textContent='已儲存 '+clean.length+' 個模板於此瀏覽器；請定期匯出備份。';
 if(templateDB)try{window.localStorage.setItem(MY_TEMPLATE_KEY+'.changed',uid())}catch(error){}return clean;
}

function templateProject(record,height=H()){
 const t=validateMyTemplate(record),p=t.project,oldHeight=ASPECTS[p.aspect].height;
 // Use a uniform scale so rotated geometry and cross-page relationships cannot shear.
 if(height!==oldHeight){const scale=Math.min(1,height/oldHeight),dx=p.pages*W*(1-scale)/2,dy=(height-oldHeight*scale)/2;p.items=p.items.map(i=>({...i,x:i.x*scale+dx,y:i.y*scale+dy,w:i.w*scale,h:i.h*scale,...(i.type==='text'?{fontSize:i.fontSize*scale}:i.mat!==undefined?{mat:i.mat*scale}:{})}))}
 p.aspect=Object.keys(ASPECTS).find(k=>ASPECTS[k].height===height);return p;
}
function applyMyTemplate(record){
 if(exporting)return;const p=templateProject(record),offset=state.items.length?state.pages*W:0;
 if(offset&&state.pages+p.pages>20)throw Error('每個專案最多 20 頁');
 checkpoint();if(offset)state.pages+=p.pages;else state.pages=p.pages;
 const bg=clone(p.backgroundConfig);if(p.assets.length){const a={...p.assets[0],id:uid()};state.assets.push(a);bg.assetId=a.id}
 state.background=p.background;state.backgroundConfig=bg;
 for(const source of p.items){const i={...source,id:uid(),x:source.x+offset};state.items.push(i)}
 selected=state.items.at(-1)?.id||null;crop=false;changed();revealAddedPage(offset/W);void restoreFonts();notify('已新增我的模板；背景已套用至整個專案，照片可依序填入空框。');
}
async function importTemplateBackup(value){
 if(!value||value.version!==1||!Array.isArray(value.templates)||value.templates.length>100)throw Error('不是有效的模板備份');const incoming=value.templates.map(validateMyTemplate);
 if(new Set(incoming.map(t=>t.id)).size!==incoming.length)throw Error('備份含重複識別碼');
 // Import merges as copies; existing personal edits are never overwritten.
 return saveTemplateRecord([...myTemplates,...incoming.map(t=>({...t,id:uid()}))]);
}
function refreshTemplateRange(){
 const start=Number($('#myTemplateStart').value),end=Number($('#myTemplateEnd').value);
 const valid=Number.isInteger(start)&&Number.isInteger(end)&&start>=1&&end>=start&&end<=state.pages;
 $('#myTemplateRangePreview').textContent=valid?(start===end?'P'+start:'P'+start+'～P'+end)+' · '+(end-start+1)+' 頁':'請選擇有效頁面範圍';
}
function setTemplateRange(start,end){
 $('#myTemplateStart').value=start;
 $('#myTemplateEnd').value=end;
 refreshTemplateRange();
}
$('#myTemplateStart').oninput=$('#myTemplateEnd').oninput=refreshTemplateRange;
$('#myTemplateCurrentPage').onclick=()=>{
 const page=Math.max(1,Math.min(state.pages,activePage+1));
 setTemplateRange(page,page);
};
$('#myTemplateAllPages').onclick=()=>setTemplateRange(1,state.pages);
function openMyTemplateDialog(record=null,rename=false){
 if(!rename&&!state.pages){notify('請先新增頁面');return}
 editingTemplate=record?{record,rename,raw:myTemplateRaw}:null;
 $('#myTemplateTitle').textContent=rename?'重新命名模板':record?'更新我的模板':'儲存為我的模板';
 $('#myTemplateSubmit').textContent=rename?'儲存名稱':record?'更新模板':'儲存模板';
 $('#myTemplateName').value=record?.name||'我的模板';
 $('#myTemplateRange').hidden=rename;
 for(const id of ['myTemplateStart','myTemplateEnd']){
  const input=$('#'+id);
  input.max=state.pages;
  input.disabled=rename;
 }
 setTemplateRange(1,state.pages);
 $('#myTemplateError').textContent='';
 $('#myTemplateDialog').showModal();
 $('#myTemplateName').focus();
 $('#myTemplateName').select?.();
}
function renderMyTemplates(){
 if($('#templatesPanel').hidden||$('#myLayoutsPanel').hidden)return;
 $('#emptyMyLayouts').hidden=myTemplates.length>0;
 const max=Math.max(1,Math.ceil(myTemplates.length/6));myTemplatePage=Math.max(0,Math.min(myTemplatePage,max-1));$('#myTemplatePage').textContent=(myTemplatePage+1)+' / '+max+' · '+myTemplates.length+' 個';$('#myTemplatePrev').disabled=myTemplatePage===0;$('#myTemplateNext').disabled=myTemplatePage>=max-1;
 const key=myTemplateRevision+'|'+H()+'|'+myTemplatePage;if(myTemplateMarkup===key)return;myTemplateMarkup=key;const container=$('#myTemplates');container.replaceChildren();
 for(const record of myTemplates.slice(myTemplatePage*6,myTemplatePage*6+6)){const card=document.createElement('div');card.className='my-template-card';const apply=document.createElement('button');apply.className='template';const preview=document.createElement('canvas');preview.className='my-template-preview';preview.width=440;preview.height=Math.max(24,Math.round(440*H()/(record.project.pages*W)));
 const label=document.createElement('span');label.textContent=record.name;const hint=document.createElement('small');hint.textContent=record.project.pages+' 頁 · '+ASPECTS[record.project.aspect].label;label.append(hint);apply.append(preview,label);apply.onclick=()=>{try{applyMyTemplate(record)}catch(e){notify(e.message)}};card.append(apply);
 const actions=document.createElement('div');actions.className='actions';for(const [name,fn] of [['重新命名',()=>openMyTemplateDialog(record,true)],['更新',()=>openMyTemplateDialog(record)],['刪除',async()=>{if(confirm('刪除模板「'+record.name+'」？已套用的作品會保留。'))await saveTemplateRecord(myTemplates.filter(t=>t.id!==record.id))}]]){const b=document.createElement('button');b.textContent=name;b.onclick=async()=>{try{await fn()}catch(e){notify(e.message)}};actions.append(b)}card.append(actions);container.append(card);
 const ctx=preview.getContext?.('2d');if(ctx){ctx.scale(440/(record.project.pages*W),440/(record.project.pages*W));const p=templateProject(record);thumbnailQueue=thumbnailQueue.catch(()=>{}).then(async()=>{await waitForInteraction();if(myTemplateMarkup!==key)return;await Promise.all(p.items.filter(i=>i.type==='text').map(i=>window.StudioFontLoader.ensure(i.fontId,i.text,i.fontWeight)));await waitForInteraction();if(myTemplateMarkup!==key)return;await paintProject(ctx,p);for(let n=1;n<p.pages;n++){const line=()=>{ctx.beginPath();ctx.moveTo(n*W,0);ctx.lineTo(n*W,ASPECTS[p.aspect].height);ctx.stroke()};ctx.setLineDash([]);ctx.strokeStyle='white';ctx.lineWidth=p.pages*W/440*2;line();ctx.setLineDash([p.pages*W/440*5,p.pages*W/440*4]);ctx.strokeStyle='#8a9099';ctx.lineWidth=p.pages*W/440*.8;line();ctx.setLineDash([])}}).catch(()=>{hint.textContent+=' · 預覽載入失敗'})}
 }
}
$('#myTemplatePrev').onclick=()=>{myTemplatePage--;invalidateRender(DIRTY.TEMPLATES)};$('#myTemplateNext').onclick=()=>{myTemplatePage++;invalidateRender(DIRTY.TEMPLATES)};
$('#saveMyTemplate').onclick=()=>openMyTemplateDialog();$('#cancelMyTemplate').onclick=()=>$('#myTemplateDialog').close();
$('#myTemplateForm').onsubmit=async e=>{e.preventDefault();try{if(editingTemplate&&editingTemplate.raw!==myTemplateRaw)throw Error('模板庫已更新，請關閉對話框後重新選擇模板再編輯');const name=$('#myTemplateName').value.trim();let record;if(editingTemplate?.rename)record=validateMyTemplate({...editingTemplate.record,name});else record=captureMyTemplate(name,Number($('#myTemplateStart').value),Number($('#myTemplateEnd').value));if(editingTemplate)record.id=editingTemplate.record.id;await saveTemplateRecord(editingTemplate?myTemplates.map(t=>t.id===record.id?record:t):[...myTemplates,record]);$('#myTemplateDialog').close()}catch(error){$('#myTemplateError').textContent=error.message}};
$('#exportMyTemplates').onclick=()=>download(new Blob([JSON.stringify({version:1,templates:myTemplates})],{type:'application/json'}),'Sequence-Studio-my-templates.json');
$('#importMyTemplates').onclick=()=>$('#myTemplateInput').click();$('#myTemplateInput').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await importTemplateBackup(JSON.parse(await f.text()));notify('模板已匯入為副本，既有模板保留。')}catch(error){notify('無法匯入模板：'+error.message)}};
window.addEventListener('storage',async e=>{if((e.key===null||e.key===MY_TEMPLATE_KEY||e.key===MY_TEMPLATE_KEY+'.changed')&&!drag&&!gesture&&!templateSaving){await readMyTemplates();invalidateRender(DIRTY.TEMPLATES)}});
async function init(){restorePageCuts();$('.app').inert=true;document.querySelector('header').inert=true;await initMyTemplateStore();await readMyTemplates();render();fit();$('.app').inert=true;document.querySelector('header').inert=true;try{if(!window.indexedDB)throw Error('不支援儲存');db=await new Promise((res,rej)=>{let r=indexedDB.open('sequence-studio',2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('projects'))r.result.createObjectStore('projects');if(!r.result.objectStoreNames.contains('assets'))r.result.createObjectStore('assets')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>{notify('請先關閉其他分頁中的舊版編輯器，再重新整理以完成儲存格式更新');$('#saveStatus').textContent='等待舊版分頁關閉'}});db.onversionchange=()=>{db.close();db=null;$('#saveStatus').textContent='請重新整理';notify('儲存格式已有更新，請先另存專案 JSON，再重新整理此分頁')};let stored=await new Promise((res,rej)=>{let r=db.transaction('projects').objectStore('projects').get('current');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});await readPersistedIds();lastSavedRevision=stored?.localRevision||null;if(stored){state=await restoreLocalProject(stored);render();fit();void restoreFonts()}$('#saveStatus').textContent='已儲存於瀏覽器'}catch(e){disablePersistence();$('#saveStatus').textContent='自動儲存已暫停';notify('本機專案未能完整讀取，已暫停自動儲存以保留原資料。可開啟 JSON 備份；目前作品請另存 JSON。')}finally{$('.app').inert=false;document.querySelector('header').inert=false}}
$('.left').addEventListener('scroll',()=>{if(!drag)queuePreviews()},{passive:true});
for(const type of ['wheel','pointerdown'])$('#workspace').addEventListener(type,()=>{navScrollTarget=null},{passive:true});
$('#workspace').addEventListener('scroll',()=>{if(drag||leftResize)return;const w=$('#workspace');if(navScrollTarget!==null){const max=Math.max(0,w.scrollWidth-w.clientWidth);if(Math.abs(w.scrollLeft-navScrollTarget*W*zoom)<2||w.scrollLeft>=max-2)navScrollTarget=null}else activePage=Math.max(0,Math.min(state.pages-1,Math.round(w.scrollLeft/(W*zoom))));invalidateRender(DIRTY.SCENE|DIRTY.NAV)},{passive:true});
window.addEventListener('beforeunload',()=>{if(saveDirty&&!drag)save()});init();
// Test hooks for deterministic geometry, persistence and ZIP checks.
window.SequenceStudio={pageVideoAssets,movePage,endPageDrag,deletePage,setPageCuts,restorePageCuts,getActivePage:()=>activePage,previewFont,cancelFontPreview,openFontPicker,closeFontPicker,fontPickerKey,initMyTemplateStore,captureMyTemplate,validateMyTemplate,applyMyTemplate,saveTemplateRecord,readMyTemplates,importTemplateBackup,templateProject,paintProject,intersectsPage,ASPECTS,CATALOG,PALETTES,emptySlots,fillSlots,backgroundGeometry,bgDefault,fontCSS,waitForFonts,validateProject,templateDefinition,templateGeometry,templatePreview,instantiateTemplate,compositionBounds,transformAspect,geometry,zipStore,crc32,renderPage,getState:()=>clone(state)};
})();



