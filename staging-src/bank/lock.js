// © math.epi
// 加密題庫檔（.exambank）：用密碼加密的題庫，掛載時在瀏覽器裡解開，密碼和內容都不會上傳。
// 檔案內容依序是：8 個字元 EXAMBANK、1 位元組版本、4 位元組檔頭長度（big-endian）、檔頭 JSON、密文 AES-256-GCM(gzip(題庫檔 JSON))。
//   檔頭沒有密碼也看得到，和密文一起驗證，改過就解不開。salt、iv、key 都是 base64
//   版本 1（一組密碼、不限期、離線可用）：檔頭 {title,count,iter,salt,iv}，密文的金鑰由密碼經 PBKDF2-SHA-256 算出
//   版本 2（要連網取得授權；issue.js 製作）：檔頭 {title,count,iter,salt,url,fid,iv}，密文的金鑰＝使用者鑰匙包裡的一半＋伺服器上這份題庫的另一半，檔案裡都沒有。
//     密碼經 PBKDF2、HKDF 算出「代號」和「開鎖金鑰」。工作台把代號送到授權伺服器（url），伺服器確認密碼沒過期、沒註銷，才回傳這位使用者的鑰匙包，以及沒有停用的題庫的另一半；
//     鑰匙包要用開鎖金鑰才打得開，裡面是 {fid:一半的金鑰}。所以改網頁程式也跳不過期限，伺服器也看不到密碼和題目。
//     擋不住：有正確密碼的人在期限內把題目或金鑰另外存下來
const LOCK_MAGIC='EXAMBANK',LOCK_ITER=600000,LOCK_MIN=8;
const lockB64=u=>btoa(String.fromCharCode(...u)),lockUn64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const lockPipe=(data,stream)=>new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
async function lockKey(pass,salt,iter){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const lockDay=d=>d.split('-').map(Number).join('/');
/** 期限格式正確（真的有這一天）。 */
const lockDayOk=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;

/* ── 授權伺服器（docs/bank-server.gs） ── */
const LOCK_URL=/^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/;
const LOCK_STOP={none:'密碼不對，請再試一次',off:'這組密碼已經停用，不能再打開題庫。請向提供題庫的人詢問',many:'這組密碼在太多裝置上用過，已經自動暫停。請向提供題庫的人詢問',expired:'這組密碼的有效期限已經過了，不能再打開題庫。請向提供題庫的人詢問',book:'這份題庫已經停用，不能再打開。請向提供題庫的人詢問',offline:'要連上網路才能打開這份題庫。現在連不到授權伺服器，請確認網路後再試一次'};
const LOCK_NOTE='這份題庫要連網使用，會記錄使用者名稱、時間、題庫和裝置代號，供提供題庫的人查看。';
const lockStop=k=>Object.assign(new Error(LOCK_STOP[k]),{stop:k});
/** 呼叫授權伺服器。用 text/plain 是為了不觸發跨網域的預先詢問（Apps Script 不支援）。 */
async function lockCall(url,body){
  if(!LOCK_URL.test(url))throw new Error('授權伺服器的網址不正確');
  try{
    const d=await (await fetch(url,{method:'POST',credentials:'omit',cache:'no-store',body:JSON.stringify(body),headers:{'Content-Type':'text/plain;charset=utf-8'},signal:AbortSignal.timeout(30000)})).json();
    if(typeof d.ok!=='boolean')throw 0;
    return d;
  }catch(e){throw lockStop('offline');}
}
const lockInfo=t=>({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:new TextEncoder().encode(t)});
/** 同一位題庫主人發的檔案，網址和 salt 都相同，用同一組登入資料。 */
const lockFrom=d=>d.url+' '+lockB64(d.salt);
/** 密碼 → 登入資料 {from,url,id 代號,key 開鎖金鑰}。可以存在 IndexedDB；key 不能匯出。 */
async function lockLogin(pass,salt,iter,url){
  const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass.normalize('NFC')),'PBKDF2',false,['deriveBits']);
  const base=await crypto.subtle.importKey('raw',await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},raw,256),'HKDF',false,['deriveBits','deriveKey']);
  return {from:lockFrom({url,salt}),url,id:lockB64(new Uint8Array(await crypto.subtle.deriveBits(lockInfo('id'),base,256))),key:await crypto.subtle.deriveKey(lockInfo('key'),base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
}
/** 瀏覽器與系統，例如 Chrome／macOS。 */
function lockUA(){
  const u=navigator.userAgent,f=L=>(L.find(x=>x[0].test(u))||[0,'other'])[1];
  return f([[/Edg/,'Edge'],[/OPR/,'Opera'],[/Firefox|FxiOS/,'Firefox'],[/Chrome|CriOS/,'Chrome'],[/Safari/,'Safari']])+'／'+f([[/iPhone|iPad/,'iOS'],[/Android/,'Android'],[/Windows/,'Windows'],[/CrOS/,'ChromeOS'],[/Mac/,'macOS'],[/Linux/,'Linux']]);
}
/** 這個瀏覽器的隨機代號：伺服器用來計算一組密碼在幾台裝置上用過，超過上限就自動暫停。 */
function lockDevice(){
  const K='exam_bank_device';let v='';
  try{v=localStorage.getItem(K)||'';if(!v){v=crypto.randomUUID().slice(0,8);localStorage.setItem(K,v);}}catch(e){}
  return v;
}
/** 向伺服器取得授權，回傳 {keys:{fid:一半},halves:{fid:另一半},expires,name}；密碼不能用就丟出錯誤，stop 是原因。停用的題庫沒有 halves。 */
async function lockGrant(who,fids){
  const d=await lockCall(who.url,{op:'key',id:who.id,fids,dev:lockDevice(),ua:lockUA()});
  if(!d.ok)throw lockStop(LOCK_STOP[d.why]?d.why:'offline');
  try{return {keys:JSON.parse(await lockUnbox(who.key,d.pack)),halves:Object(d.halves),expires:lockDayOk(d.expires)?d.expires:'',name:String(d.name||'')};}
  catch(e){throw new Error('授權資料不完整，請向提供題庫的人詢問');}
}
/** 兩個一半（base64）合成密文的金鑰。 */
async function lockJoin(a,b){
  const k=await crypto.subtle.importKey('raw',lockUn64(a),'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({...lockInfo('book'),salt:lockUn64(b)},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
/** 用金鑰加密一小段文字（鑰匙包）：base64(12 位元組 iv＋密文)。 */
async function lockBox(key,text){
  const iv=lockIv(),z=new Uint8Array(await crypto.subtle.encrypt(lockGcm(iv),key,new TextEncoder().encode(text))),u=new Uint8Array(12+z.length);
  u.set(iv);u.set(z,12);return examB64(u);
}
async function lockUnbox(key,s){const u=lockUn64(s);return new TextDecoder().decode(await crypto.subtle.decrypt(lockGcm(u.subarray(0,12)),key,u.subarray(12)));}

/** 讀加密題庫檔的檔頭；不是加密題庫檔回傳 null。 */
function lockRead(buf){
  const u=new Uint8Array(buf);
  if(u.length<13||String.fromCharCode(...u.subarray(0,8))!==LOCK_MAGIC)return null;
  if(u[8]!==1&&u[8]!==2)throw new Error('加密題庫檔的格式版本是 '+u[8]+'，這一版工作台只能讀版本 1 和 2');
  const at=13+new DataView(buf).getUint32(9);
  try{
    const d=JSON.parse(new TextDecoder().decode(u.subarray(13,at)));
    if(!(d.iter>=1&&d.iter<=5e6)||(u[8]===2&&!(LOCK_URL.test(d.url)&&/^[\w-]+$/.test(d.fid))))throw 0;
    return {title:String(d.title||''),count:+d.count||0,iter:d.iter,net:u[8]===2,url:d.url,fid:d.fid,salt:lockUn64(d.salt),iv:lockUn64(d.iv),head:u.subarray(0,at),body:u.subarray(at)};
  }catch(e){throw new Error('加密題庫檔不完整');}
}
const lockGcm=(iv,head)=>({name:'AES-GCM',iv,...(head?{additionalData:head}:{})}),lockIv=()=>crypto.getRandomValues(new Uint8Array(12));
/** 檔頭＋密文。 */
async function lockPack(ver,d,iv,key,text){
  const j=new TextEncoder().encode(JSON.stringify({...d,iv:lockB64(iv)})),head=new Uint8Array(13+j.length);
  head.set(new TextEncoder().encode(LOCK_MAGIC));head[8]=ver;new DataView(head.buffer).setUint32(9,j.length);head.set(j,13);
  return new Blob([head,await crypto.subtle.encrypt(lockGcm(iv,head),key,await lockPipe(text,new CompressionStream('gzip')))],{type:'application/octet-stream'});
}
/** 一組密碼、不限期（版本 1）。 */
async function lockMake(text,title,count,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  return lockPack(1,{title,count,iter:LOCK_ITER,salt:lockB64(salt)},lockIv(),await lockKey(pass,salt,LOCK_ITER),text);
}
/** 要連網取得授權（版本 2）。book＝{fid,key,half}。 */
async function lockMakeNet(text,title,count,salt,url,book){
  return lockPack(2,{title,count,iter:LOCK_ITER,salt,url,fid:book.fid},lockIv(),await lockJoin(book.key,book.half),text);
}
/** 解開加密題庫檔，回傳題庫檔 JSON 文字。key：版本 1 是 lockKey 的金鑰；版本 2 是 lockGrant 的結果。 */
async function lockOpen(d,key){
  if(d.net){
    if(!Object.hasOwn(key.keys,d.fid))throw new Error('這組密碼沒有包含這份題庫，請向提供題庫的人詢問');
    if(!Object.hasOwn(key.halves,d.fid))throw lockStop('book');
    key=await lockJoin(key.keys[d.fid],key.halves[d.fid]);
  }
  let z;try{z=await crypto.subtle.decrypt(lockGcm(d.iv,d.head),key,d.body);}catch(e){throw new Error(d.net?'加密題庫檔不完整':'密碼不對，請再試一次');}
  return new TextDecoder().decode(await lockPipe(z,new DecompressionStream('gzip')));
}

/** 密碼視窗。remember＝顯示「在這台電腦記住」；run(密碼, 是否記住) 成功就關閉並回傳 true；丟出錯誤就把訊息顯示在視窗裡。按取消回傳 false。 */
function lockAsk({title,note,ok,twice,remember,run}){
  return new Promise(res=>{
    let done=false;
    // 這個視窗疊在「掛載題庫」上面：Esc 只關這一層
    const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dlg.close();}};
    const dlg=modalBox('lockDlg',title,()=>{window.removeEventListener('keydown',esc,true);res(done);},close=>{
      const pw=(id,label)=>h('input',{type:'password',id,'aria-label':label,placeholder:label,autocomplete:twice?'new-password':'current-password',style:'display:block;width:100%;margin-top:10px;padding:9px 12px;font-size:16px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)'});
      const a=pw('lockPw','密碼'),b=twice?pw('lockPw2','再輸入一次密碼'):null,keep=!remember?null:h('input',{type:'checkbox',id:'lockKeep'});
      const err=h('div',{id:'lockErr',role:'alert',style:'min-height:1.7em;margin-top:6px;color:var(--danger)'}),go=h('button',{type:'submit',class:'btn primary',id:'lockOk'},ok);
      const submit=async e=>{
        e.preventDefault();if(go.disabled)return;err.textContent='';
        if(twice&&a.value.length<LOCK_MIN){err.textContent='密碼至少要 '+LOCK_MIN+' 個字';a.focus();return;}
        if(twice&&a.value!==b.value){err.textContent='兩次輸入的密碼不一樣';b.focus();return;}
        if(!a.value){a.focus();return;}
        go.disabled=true;go.textContent='處理中…';
        try{await run(a.value,!!(keep&&keep.checked));done=true;close();}
        catch(x){err.textContent=x.message;go.disabled=false;go.textContent=ok;a.select();}
      };
      setTimeout(()=>a.focus(),0);
      return [h('form',{onsubmit:submit},h('div',{style:'font-weight:700;font-size:17px'},title),h('div',{class:'hint',style:'margin-top:4px'},note),a,b,
        keep?h('label',{style:'display:flex;gap:8px;align-items:center;margin-top:10px'},keep,'在這台電腦記住，下次不用再輸入（公用電腦請不要勾）'):null,err,
        h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:8px'},h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消'),go))];
    },460);
    window.addEventListener('keydown',esc,true);
  });
}
