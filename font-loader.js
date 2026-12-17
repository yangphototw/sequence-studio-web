/* Lazy font loading. Fixed registry URLs never contain user text. */
(function(root){'use strict';
function createFontLoader(fonts,env=root,timeout=12000){
 const resources=new Map(),glyphLoads=new Map(),glyphReady=new Map(),statuses=new Map(),pending=new Map();
 function bounded(work,onTimeout=()=>{}){
  return new Promise((resolve,reject)=>{
   const timer=env.setTimeout(()=>{onTimeout();reject(Error('字型載入逾時，請稍後重試'))},timeout);
   Promise.resolve().then(work).then(value=>{env.clearTimeout(timer);resolve(value)},error=>{env.clearTimeout(timer);reject(error)});
  });
 }
 async function retry(work){
  for(let attempt=0;attempt<2;attempt++)try{return await work()}catch(error){if(attempt===1)throw error}
 }
 function resource(f){
  if(resources.has(f.id))return resources.get(f.id).promise;
  const entry={};
  // The shared resource owns its timeout and retry. A glyph request must never cancel it.
  entry.promise=retry(async()=>{
   let active=true,link=null,face=null;
   const cleanup=()=>{
    if(!active)return;
    active=false;
    if(link){link.onload=null;link.onerror=null;link.remove()}
    if(face)env.document.fonts.delete?.(face);
   };
   try{
    await bounded(async()=>{
     if(f.fontURL||f.embeddedId){
      if(!env.FontFace)throw Error('此瀏覽器不支援載入字型');
      const local=(f.localNames||[]).map(name=>'local('+JSON.stringify(name)+')'),options={weight:String(f.weights[0]||400)};
      if(local.length){
       try{face=new env.FontFace(f.family,local.join(','),options);await face.load();if(active)env.document.fonts.add(face);return}catch(error){face=null;if(!active)throw error}
      }
      const embedded=f.embeddedId?env.document.getElementById(f.embeddedId):null;
      if(f.embeddedId&&!embedded?.textContent)throw Error('內建字體資料不完整');
      const source=embedded?'data:font/woff2;base64,'+embedded.textContent.trim():f.fontURL;
      face=new env.FontFace(f.family,`url("${source}")`,options);
      await face.load();if(active)env.document.fonts.add(face);
     }else{
      if(!f.cssURL)throw Error('字型來源未設定');
      await new Promise((loaded,failed)=>{
       link=env.document.createElement('link');link.rel='stylesheet';link.href=f.cssURL;
       link.onload=loaded;link.onerror=()=>failed(Error('無法下載字型樣式'));
       env.document.head.append(link);
      });
     }
    },cleanup);
    if(link){link.onload=null;link.onerror=null}
   }catch(error){cleanup();throw error}
  }).catch(error=>{if(resources.get(f.id)===entry)resources.delete(f.id);throw error});
  resources.set(f.id,entry);
  return entry.promise;
 }
 async function ensure(id,text='繁體中文',weight=400){
  const f=fonts.find(f=>f.id===id);if(!f)throw Error('未知字型：'+id);
  if(!env.document.fonts){if(f.source==='remote'||f.lazy)throw Error('此瀏覽器無法載入線上字型');return}
  const sample=text||'繁體中文',key=JSON.stringify([id,weight,sample]);
  if(glyphReady.has(key)){statuses.set(id,'ready');return}
  if(glyphLoads.has(key))return glyphLoads.get(key);
  statuses.set(id,'loading');pending.set(id,(pending.get(id)||0)+1);
  const task=(async()=>{
   try{
    // Resource failures retry once for all callers; subset failures reuse the resource.
    if(f.source==='remote'||f.lazy)await resource(f);
    await retry(()=>bounded(async()=>{
     const faces=await env.document.fonts.load(`${weight} 32px "${f.family}"`,sample);
     if((f.source==='remote'||f.lazy)&&(!faces||!faces.length))throw Error('字型未成功載入');
    }));
    glyphReady.set(key,true);if(glyphReady.size>128)glyphReady.delete(glyphReady.keys().next().value);
    statuses.set(id,'ready');
   }catch(error){statuses.set(id,'error');throw Error(`${f.label}：${error.message}`)}
   finally{
    glyphLoads.delete(key);
    const count=pending.get(id)-1;
    if(count){pending.set(id,count);statuses.set(id,'loading')}else pending.delete(id);
   }
  })();
  glyphLoads.set(key,task);
  return task;
 }
 return {ensure,isReady:(id,text='繁體中文',weight=400)=>glyphReady.has(JSON.stringify([id,weight,text||'繁體中文'])),status:id=>statuses.get(id)||'idle'};
}
root.createStudioFontLoader=createFontLoader;
root.StudioFontLoader=createFontLoader(root.STUDIO_FONTS||[]);
})(window);


