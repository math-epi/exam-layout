// © math.epi
// 掛載題庫：從雲端載入。貼上分享連結，由瀏覽器直接向雲端讀檔（不經過任何中間的伺服器），讀到以後和「選題庫檔…」走同一條路。
// 可以直接讀的：Google 雲端硬碟（官方 API＋本站的金鑰，不用登入）、Dropbox（官方下載網域）、iCloud 雲碟（分享網頁自己用的介面，Apple 沒有公開文件，將來可能失效）。
// 不能直接讀的：OneDrive／SharePoint（要登入微軟帳號，或不允許別的網頁讀取）、其他不允許跨網域讀取的網站：請老師先下載，再從電腦選檔。
const CLOUD_MAX=300*1024*1024;
const CLOUD_BY_HAND='請先把檔案下載到電腦，再按「選題庫檔…」；電腦裝了雲端同步程式的話，也可以直接從同步資料夾選檔。';
const CLOUD_ICLOUD='https://ckdatabasews.icloud.com/database/1/com.apple.cloudkit/production/public/records/resolve';

/** 看懂一個連結：回傳 {kind,…}；用不了的連結丟出錯誤，訊息直接給老師看。 */
function cloudParse(link){
  let u;try{u=new URL(link);}catch(e){throw new Error('這不是完整的連結，請從雲端的「共用」或「複製連結」重新複製');}
  if(u.protocol!=='https:')throw new Error('連結要以 https:// 開頭');
  const host=u.hostname.replace(/^www\./,''),is=d=>host===d||host.endsWith('.'+d),path=u.pathname;let m;
  const folder=()=>{throw new Error('這是資料夾的連結，請改貼題庫檔本身的連結');};
  if(host==='docs.google.com')throw new Error('這是 Google 文件的連結，不是題庫檔');
  if(is('drive.google.com')||is('drive.usercontent.google.com')){
    if(/\/folders\//.test(path))folder();
    const id=(m=/\/file\/(?:u\/\d+\/)?d\/([\w-]+)/.exec(path))?m[1]:u.searchParams.get('id');
    if(!id||!/^[\w-]+$/.test(id))throw new Error('看不出是哪一個檔案，請在 Google 雲端硬碟的檔案上按「共用」→「複製連結」');
    return {kind:'google',id,key:u.searchParams.get('resourcekey')||''};
  }
  if(is('dropbox.com')||is('dropboxusercontent.com')){
    if(/^\/(?:scl\/fo|sh)\//.test(path))folder();
    u.hostname='dl.dropboxusercontent.com';['dl','raw'].forEach(k=>u.searchParams.delete(k));
    return {kind:'dropbox',url:u.href};
  }
  if(is('icloud.com')){
    if(!(m=/\/iclouddrive\/([\w-]+)/.exec(path)))throw new Error('只能讀 iCloud 雲碟的檔案連結（網址裡有 iclouddrive）');
    return {kind:'icloud',id:m[1],name:cloudName(u.hash.slice(1))};
  }
  if(is('1drv.ms')||is('onedrive.live.com')||is('sharepoint.com')||is('onedrive.com'))throw new Error('OneDrive 不允許網頁直接讀取分享連結。'+CLOUD_BY_HAND);
  return {kind:'other',url:u.href,name:cloudName(path.split('/').pop())};
}
function cloudName(s){try{return decodeURIComponent(s);}catch(e){return s;}}

/** 跨網域被擋、斷線都會變成 TypeError，換成看得懂的訊息。 */
async function cloudFetch(url,opt,blocked){
  try{return await fetch(url,{credentials:'omit',...opt});}
  catch(e){if(e.name==='AbortError')throw e;throw new Error(navigator.onLine===false?'目前沒有網路':blocked);}
}
/** 讀完整個檔案。先看開頭：不是題庫檔（例如分享網頁、影片）就不再下載。 */
async function cloudBytes(r,onSize){
  const total=+r.headers.get('content-length')||0,big='檔案超過 300 MB，不像是題庫檔';
  if(total>CLOUD_MAX){r.body.cancel();throw new Error(big);}
  const rd=r.body.getReader(),parts=[];let got=0,head='';
  for(;;){
    const {done,value}=await rd.read();if(done)break;
    parts.push(value);got+=value.length;
    if(head.length<16){
      head+=String.fromCharCode(...value.subarray(0,16));
      const h0=head.replace(/^\u00ef\u00bb\u00bf/,'').trimStart();
      if(h0&&h0[0]!=='{'&&!(LOCK_MAGIC.startsWith(h0.slice(0,8))||h0.startsWith(LOCK_MAGIC))){rd.cancel();throw new Error(h0[0]==='<'?'連結打開的是網頁，不是檔案。請確認檔案已開放給知道連結的人，而且連結是檔案本身的分享連結':'這個檔案不是題庫檔（.json 或 .exambank）');}
    }
    if(got>CLOUD_MAX){rd.cancel();throw new Error(big);}
    onSize(got,total);
  }
  return new Blob(parts);
}
const CLOUD_LOST='連不到雲端，請確認網路，或廣告／內容阻擋器是否擋住了。也可以自己下載：'+CLOUD_BY_HAND;

/** 讀一個分享連結，回傳 File。onSize(已讀, 全部) 用來顯示進度。 */
async function cloudRead(link,signal,onSize){
  const c=cloudParse(link);
  let r,name=c.name||'';
  if(c.kind==='google'){
    const api=q=>cloudFetch(GD_API+'/'+c.id+'?'+q+'&supportsAllDrives=true&key='+GD_API_KEY,{signal,headers:c.key?{'X-Goog-Drive-Resource-Keys':c.id+'/'+c.key}:{}},CLOUD_LOST);
    const m=await api('fields=name,mimeType');
    if(m.status===404)throw new Error('Google 雲端硬碟找不到這個檔案，或檔案沒有開放。請檔案的主人按「共用」，把「一般存取權」改成「知道連結的任何人」；如果檔案是分享到你的帳號，請改按下面的「從我的 Google 雲端硬碟選檔」');
    if(!m.ok)throw new Error('Google 雲端硬碟暫時不能讀取（'+m.status+'）。'+CLOUD_BY_HAND);
    const d=await m.json();name=d.name;
    if(d.mimeType==='application/vnd.google-apps.folder')throw new Error('這是資料夾的連結，請改貼題庫檔本身的連結');
    r=await api('alt=media');
    if(r.status===403)throw new Error('檔案的主人不允許下載，或今天的下載次數太多。'+CLOUD_BY_HAND);
  }else if(c.kind==='dropbox'){
    r=await cloudFetch(c.url,{signal},CLOUD_LOST);
    name=cloudName(new URL(c.url).pathname.split('/').pop());
    if(r.status===404||r.status===410)throw new Error('Dropbox 找不到這個檔案，連結可能已經失效，請重新複製連結');
  }else if(c.kind==='icloud'){
    const q=await cloudFetch(CLOUD_ICLOUD,{signal,method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({shortGUIDs:[{value:c.id}]})},CLOUD_LOST);
    const x=q.ok?((await q.json()).results||[])[0]||{}:{},f=x.rootRecord&&x.rootRecord.fields,at=f&&f.fileContent&&f.fileContent.value&&f.fileContent.value.downloadURL;
    if(!at)throw new Error('iCloud 雲碟讀不到這個檔案。請確認分享的是檔案（不是資料夾），而且設成「知道連結的任何人」；仍然不行時，'+CLOUD_BY_HAND);
    r=await cloudFetch(at.replace('${f}','bank'),{signal},CLOUD_LOST);
  }else r=await cloudFetch(c.url,{signal},'這個網站不允許網頁直接讀取檔案。'+CLOUD_BY_HAND);
  if(!r.ok)throw new Error('讀取失敗（'+r.status+'）。請確認連結還有效、檔案有開放；或者自己下載：'+CLOUD_BY_HAND);
  return new File([await cloudBytes(r,onSize)],name||'雲端題庫');
}

/** 從老師自己的 Google 雲端硬碟選一個題庫檔（要登入；只拿到選的那一個檔的權限）。沒有選就回傳 null。 */
async function cloudDrivePick(dlg,say){
  await gdToken();say('');
  dlg.style.visibility='hidden';
  let it;try{it=await gdPick(false,{title:'選擇題庫檔（.json 或 .exambank）',mime:''});}finally{dlg.style.visibility='';}
  if(!it)return null;
  say('下載中…');
  return new File([await cloudBytes(await gdFetch(GD_API+'/'+encodeURIComponent(it.id)+'?alt=media&supportsAllDrives=true'),(a,b)=>say('下載中… '+cloudSize(a,b)))],it.name);
}
const cloudSize=(a,b)=>(a/1048576).toFixed(1)+(b?' / '+(b/1048576).toFixed(1):'')+' MB';

/** 「從雲端載入」視窗。onFiles(檔案陣列, 是否來自分享連結) 負責掛載（加密檔會在那裡問密碼）。 */
function openBankCloud(onFiles){
  if(document.getElementById('cloudDlg'))return;
  const ac=new AbortController();
  modalBox('cloudDlg','從雲端載入題庫',()=>ac.abort(),close=>{
    const links=h('textarea',{id:'cloudLinks',rows:3,spellcheck:'false','aria-label':'題庫檔的分享連結',placeholder:'https://…（可以貼好幾個，一行一個）',style:'display:block;width:100%;margin-top:6px;padding:9px 12px;font-size:15px;line-height:1.5;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);resize:vertical'});
    const msg=h('div',{id:'cloudMsg',role:'status',style:'min-height:1.7em;margin-top:8px;font-size:14px;white-space:pre-line;overflow-wrap:anywhere'});
    const say=(t,bad)=>{msg.textContent=t;msg.style.color=bad?'var(--danger)':'';};
    const go=h('button',{type:'button',class:'btn primary',id:'cloudGo'},'載入');
    const gd=GD_ON&&!DEMO?h('button',{type:'button',class:'btn',id:'cloudDrive',disabled:true},'從我的 Google 雲端硬碟選檔'):null;
    let busy=false,ready=false;
    const lock=on=>{busy=on;go.disabled=on;if(gd)gd.disabled=on||!ready;};
    go.onclick=async()=>{
      const L=[...new Set(links.value.split(/\s+/).filter(Boolean))];if(busy)return;
      if(!L.length){say('請先貼上連結。',true);links.focus();return;}
      lock(true);const files=[],bad=[],left=[];
      for(const [i,x] of L.entries()){
        const no=L.length>1?'第 '+(i+1)+' 個：':'';say(no+'連接中…');
        try{files.push(await cloudRead(x,ac.signal,(a,b)=>say(no+'下載中… '+cloudSize(a,b))));}
        catch(e){if(ac.signal.aborted)return;bad.push(no+e.message+'。');left.push(x);}
      }
      if(ac.signal.aborted)return;
      if(!bad.length)close();
      else{links.value=left.join('\n');say(bad.join('\n').replace(/。。/g,'。'),true);lock(false);}
      if(files.length)await onFiles(files,true);
    };
    if(gd){
      gd.onclick=async()=>{
        if(busy)return;lock(true);say('等待 Google 授權…');
        try{const f=await cloudDrivePick(document.getElementById('cloudDlg'),say);if(ac.signal.aborted)return;if(f){close();await onFiles([f],false);return;}say('');}
        catch(e){console.error(e);const t=gdErrText(e);say(/雲端硬碟操作失敗/.test(t)?e.message:t,true);}
        lock(false);
      };
      gdLoad().then(()=>{ready=true;gd.disabled=busy;}).catch(()=>{gd.title=gdErrText(new Error('load'));});
    }
    setTimeout(()=>links.focus(),0);
    return [h('div',{style:'font-weight:700;font-size:17px'},'從雲端載入題庫'),
      h('div',{style:'margin-top:6px'},'貼上題庫檔的分享連結。可以用 Google 雲端硬碟、Dropbox、iCloud 雲碟的連結，不用登入。'),links,
      h('div',{id:'cloudWarn',role:'note',style:'margin-top:10px;padding:8px 12px;border-radius:8px;background:var(--b-fff4e0);font-size:13.5px'},h('b',{},'要用連結分享題庫，請用加密檔（.exambank）。'),'拿到連結的人都能下載檔案；加密檔載入時要輸入密碼，密碼請另外告訴對方。'),
      msg,h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:4px'},gd,h('button',{type:'button',class:'btn',id:'cloudNo',onclick:close},'取消'),go),
      h('div',{class:'hint',style:'margin-top:12px;line-height:1.7'},'OneDrive 和其他雲端不能用連結載入：'+CLOUD_BY_HAND)];
  },600);
}
