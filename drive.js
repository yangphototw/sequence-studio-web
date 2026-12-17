(() => {
 'use strict';
 const scope='https://www.googleapis.com/auth/drive.file';
 const mimeTypes='image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm';
 let token='',expiry=0,loading;
 const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(id);
 function connected(){return !!token&&Date.now()+30000<expiry}
 function script(src){
  return new Promise((resolve,reject)=>{
   const el=document.createElement('script');el.src=src;el.async=true;
   el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('無法載入 Google 登入服務，請檢查連線後重試'))};
   document.head.append(el);
  });
 }
 async function ready(){
  if(location.protocol==='file:')throw Error('請用專案內的 Start-Studio.cmd 開啟網頁版，再連結 Drive。已有作品可用專案 JSON 搬移。');
  const config=window.SEQUENCE_DRIVE_CONFIG;
  if(!config?.clientId||!config.apiKey||!config.projectNumber)throw Error('尚未設定 Google Drive。請依 DEPLOYMENT.md 填寫 dist/drive-config.js，然後重新整理。');
  if(!loading)loading=Promise.all([
   window.google?.accounts?.oauth2?null:script('https://accounts.google.com/gsi/client'),
   (async()=>{if(!window.gapi)await script('https://apis.google.com/js/api.js');
    await new Promise((resolve,reject)=>gapi.load('picker',{callback:resolve,onerror:()=>reject(Error('選檔器載入失敗')),timeout:15000,ontimeout:()=>reject(Error('選檔器載入逾時'))}));
   })()
  ]).catch(error=>{loading=null;throw error});
  await loading;
 }
 function authorize(){
  if(connected())return Promise.resolve();
  return new Promise((resolve,reject)=>{
   google.accounts.oauth2.initTokenClient({client_id:window.SEQUENCE_DRIVE_CONFIG.clientId,scope,
    callback:response=>{
     if(response.error||!response.access_token){reject(Error('未取得 Google Drive 授權'));return}
     token=response.access_token;expiry=Date.now()+Number(response.expires_in)*1000;resolve();
    },error_callback:()=>reject(Error('登入已取消或彈出視窗被封鎖'))
   }).requestAccessToken({prompt:''});
  });
 }
 function pick(){
  const config=window.SEQUENCE_DRIVE_CONFIG;
  return new Promise(resolve=>{
   const view=new google.picker.DocsView().setIncludeFolders(true).setSelectFolderEnabled(false).setMimeTypes(mimeTypes);
   const picker=new google.picker.PickerBuilder().setAppId(config.projectNumber).setDeveloperKey(config.apiKey)
    .setOAuthToken(token).addView(view).enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
    .setCallback(result=>{
     if(result.action!=='picked'&&result.action!=='cancel')return;
     picker.dispose();resolve(result.action==='picked'?result.docs:[]);
    }).build();
   picker.setVisible(true);
  });
 }
 async function request(id,query){
  if(!validId(id))throw Error('雲端檔案識別碼無效');
  if(!connected())throw Error('請在素材面板開啟 Google Drive 並重新連線，再重試');
  const url=new URL('https://www.googleapis.com/drive/v3/files/'+id);
  url.search=new URLSearchParams({...query,supportsAllDrives:'true'}).toString();
  const res=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(180000)});
  if(res.status===401){token='';throw Error('授權已到期，請重新連線 Google Drive')}
  if(!res.ok)throw Error(res.status===403||res.status===404?'請確認帳號、檔案權限與下載權限':'無法取得原檔（'+res.status+'）');
  return res;
 }
 async function metadata(id){
  return (await request(id,{fields:'id,name,mimeType,headRevisionId,trashed,capabilities(canDownload)'})).json();
 }
 async function original(link){
  const meta=await metadata(link.id);
  if(meta.trashed||meta.capabilities?.canDownload===false)throw Error('檔案已移除或禁止下載');
  if(link.revision&&meta.headRevisionId!==link.revision)throw Error('雲端原檔已更新，請重新選取素材後替換');
  if(!mimeTypes.split(',').includes(meta.mimeType))throw Error('此檔案類型不支援');
  const blob=await (await request(link.id,{alt:'media'})).blob();
  return {meta,blob};
 }
 window.StudioDrive={ready,authorize,connected,pick,original,validId};
})();
