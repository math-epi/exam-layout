// © math.epi
// 加密題庫檔（.exambank）：用密碼加密的題庫，掛載時在瀏覽器裡解開，密碼和內容都不會上傳。
// 檔案內容依序是：8 個字元 EXAMBANK、1 位元組版本（1）、4 位元組檔頭長度（big-endian）、檔頭 JSON、密文。
//   檔頭 {title,count,iter,salt,iv}（salt、iv 是 base64）：沒有密碼也看得到題庫名稱和題數，其他內容看不到
//   密文 = AES-256-GCM(gzip(題庫檔 JSON))，金鑰由密碼經 PBKDF2-SHA-256 算出；前面所有位元組一起驗證，改過就解不開
const LOCK_MAGIC='EXAMBANK',LOCK_ITER=600000,LOCK_MIN=8;
const lockB64=u=>btoa(String.fromCharCode(...u)),lockUn64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const lockPipe=(data,stream)=>new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
async function lockKey(pass,salt,iter){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
/** 讀加密題庫檔的檔頭；不是加密題庫檔回傳 null。 */
function lockRead(buf){
  const u=new Uint8Array(buf);
  if(u.length<13||String.fromCharCode(...u.subarray(0,8))!==LOCK_MAGIC)return null;
  if(u[8]!==1)throw new Error('加密題庫檔的格式版本是 '+u[8]+'，這一版工作台只能讀版本 1');
  const at=13+new DataView(buf).getUint32(9);
  try{
    const d=JSON.parse(new TextDecoder().decode(u.subarray(13,at)));
    if(!(d.iter>=1&&d.iter<=5e6))throw 0;
    return {title:String(d.title||''),count:+d.count||0,iter:d.iter,salt:lockUn64(d.salt),iv:lockUn64(d.iv),head:u.subarray(0,at),body:u.subarray(at)};
  }catch(e){throw new Error('加密題庫檔不完整');}
}
async function lockMake(text,title,count,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const j=new TextEncoder().encode(JSON.stringify({title,count,iter:LOCK_ITER,salt:lockB64(salt),iv:lockB64(iv)}));
  const head=new Uint8Array(13+j.length);
  head.set(new TextEncoder().encode(LOCK_MAGIC));head[8]=1;new DataView(head.buffer).setUint32(9,j.length);head.set(j,13);
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:head},await lockKey(pass,salt,LOCK_ITER),await lockPipe(text,new CompressionStream('gzip')));
  return new Blob([head,body],{type:'application/octet-stream'});
}
/** 解開加密題庫檔，回傳題庫檔 JSON 文字；密碼不對就丟出錯誤。 */
async function lockOpen(d,key){
  let z;try{z=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.iv,additionalData:d.head},key,d.body);}catch(e){throw new Error('密碼不對，請再試一次');}
  return new TextDecoder().decode(await lockPipe(z,new DecompressionStream('gzip')));
}

/** 密碼視窗。remember＝顯示「在這台電腦記住」（可以傳入自己的說明文字）；forgot＝按「忘記密碼？」時先關掉這個視窗再執行。mail＝要填 email 的登入（線上題庫），值是欄位下面的說明；沒有 email 的帳號空著。
    who＝這是哪一種密碼：放在帳號欄，瀏覽器的密碼管理才能把題庫檔和線上題庫的密碼分開記。游標先停在帳號欄：在 Mac 的 Chrome，游標在密碼欄時叫出自動填入，
    電腦密碼的視窗可能要多點一下才能打字（推測，見 docs/bank-changes.md）。帳號欄不用填，直接打字或貼上都會進密碼欄，密碼不會顯示出來。
    run(密碼, 是否記住, email) 成功就關閉並回傳 true；丟出錯誤就把訊息顯示在視窗裡。按取消回傳 false。 */
function lockAsk({title,note,ok,twice,remember,who,mail,forgot,run}){
  return new Promise(res=>{
    let done=false;
    // 這個視窗疊在「掛載題庫」上面：Esc 只關這一層
    const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dlg.close();}};
    const dlg=modalBox('lockDlg',title,()=>{window.removeEventListener('keydown',esc,true);res(done);},close=>{
      const box='display:block;width:100%;margin-top:10px;padding:9px 12px;font-size:16px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)';
      const pw=(id,label)=>h('input',{type:'password',id,name:id==='lockPw'?'password':'password2','aria-label':label,placeholder:label,autocomplete:twice?'new-password':'current-password',style:box});
      const a=pw('lockPw','密碼'),b=twice?pw('lockPw2','再輸入一次密碼'):null,keep=!remember?null:h('input',{type:'checkbox',id:'lockKeep'});
      const user=who?h('input',{type:'text',id:'lockUser',name:'username',autocomplete:'username',value:who,spellcheck:'false','aria-label':'密碼用途，不用修改','aria-describedby':'lockUserNote',style:box+';color:var(--muted)'}):null;
      const em=mail?h('input',{type:'text',inputmode:'email',id:'lockUser',name:'username',autocomplete:'username',autocapitalize:'none',spellcheck:'false','aria-label':'email，沒有的話空著',placeholder:'email（沒有的話空著）','aria-describedby':'lockUserNote',style:box}):null;
      if(user){
        user.onkeydown=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&([...e.key].length===1||['Backspace','Delete','Process'].includes(e.key)))a.focus();}; // 換到密碼欄，這個字就打在密碼欄
        user.onpaste=e=>{e.preventDefault();a.value=e.clipboardData.getData('text').trim();a.focus();};
        user.ondrop=e=>e.preventDefault();
      }
      const err=h('div',{id:'lockErr',role:'alert',style:'min-height:1.7em;margin-top:6px;color:var(--danger)'}),go=h('button',{type:'submit',class:'btn primary',id:'lockOk'},ok);
      const submit=async e=>{
        e.preventDefault();if(go.disabled)return;err.textContent='';
        if(twice&&a.value.length<LOCK_MIN){err.textContent='密碼至少要 '+LOCK_MIN+' 個字';a.focus();return;}
        if(twice&&a.value!==b.value){err.textContent='兩次輸入的密碼不一樣';b.focus();return;}
        if(!a.value){a.focus();return;}
        const m=em?em.value.trim():'';if(m&&!/^[^\s@]+@[^\s@]+$/.test(m)){err.textContent='email 的格式不對。沒有 email 的帳號，這一格請空著';em.focus();return;}
        if(user)user.value=who;go.disabled=true;go.textContent='處理中…';
        try{await run(a.value,!!(keep&&keep.checked),m);done=true;close();}
        catch(x){err.textContent=x.message;go.disabled=false;go.textContent=ok;a.select();}
      };
      setTimeout(()=>(user||em||a).focus(),0);
      return [h('form',{onsubmit:submit},h('div',{style:'font-weight:700;font-size:17px'},title),h('div',{class:'hint',style:'margin-top:4px'},note),user,user?h('div',{class:'hint',id:'lockUserNote',style:'margin-top:4px'},'上面這格不用改，直接輸入密碼就可以。'):null,em,a,em?h('div',{class:'hint',id:'lockUserNote',style:'margin-top:6px'},mail):null,b,
        keep?h('label',{style:'display:flex;gap:8px;align-items:center;margin-top:10px'},keep,typeof remember==='string'?remember:'在這台電腦記住，下次不用再輸入（公用電腦請不要勾）'):null,err,
        h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:8px'},forgot?h('button',{type:'button',class:'btn',id:'lockForgot',style:'margin-right:auto',onclick:()=>{close();forgot();}},'忘記密碼？'):null,h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消'),go))];
    },460);
    window.addEventListener('keydown',esc,true);
  });
}
