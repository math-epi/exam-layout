// © math.epi
// 加密題庫檔（.exambank）：用密碼加密的題庫，掛載時在瀏覽器裡解開，密碼和內容都不會上傳。
// 檔案內容依序是：8 個字元 EXAMBANK、1 位元組版本（1）、4 位元組檔頭長度（big-endian）、檔頭 JSON、密文。
//   檔頭 {title,count,iter,salt,iv,hint}（salt、iv 是 base64；hint 是密碼提示，沒寫就沒有）：沒有密碼也看得到題庫名稱、題數和提示，其他內容看不到
//   密文 = AES-256-GCM(gzip(題庫檔 JSON))，金鑰由密碼經 PBKDF2-SHA-256 算出；前面所有位元組一起驗證，改過就解不開
const LOCK_MAGIC='EXAMBANK',LOCK_ITER=600000,LOCK_MIN=8,LOCK_HINT=60;
const lockB64=u=>btoa(String.fromCharCode(...u)),lockUn64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const lockPipe=(data,stream)=>new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
const lockBase=pass=>crypto.subtle.importKey('raw',new TextEncoder().encode(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']);
const lockDerive=(base,salt,iter)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const lockKey=async(pass,salt,iter)=>lockDerive(await lockBase(pass),salt,iter);
const lockHint=v=>typeof v==='string'?v.trim().slice(0,LOCK_HINT):'';
/** 讀加密題庫檔的檔頭；不是加密題庫檔回傳 null。 */
function lockRead(buf){
  const u=new Uint8Array(buf);
  if(u.length<13||String.fromCharCode(...u.subarray(0,8))!==LOCK_MAGIC)return null;
  if(u[8]!==1)throw new Error('加密題庫檔的格式版本是 '+u[8]+'，這一版工作台只能讀版本 1');
  const at=13+new DataView(buf).getUint32(9);
  try{
    const d=JSON.parse(new TextDecoder().decode(u.subarray(13,at)));
    if(!(d.iter>=1&&d.iter<=5e6))throw 0;
    return {title:String(d.title||''),count:+d.count||0,hint:lockHint(d.hint),iter:d.iter,salt:lockUn64(d.salt),iv:lockUn64(d.iv),head:u.subarray(0,at),body:u.subarray(at)};
  }catch(e){throw new Error('加密題庫檔不完整');}
}
async function lockMake(text,title,count,pass,hint){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const j=new TextEncoder().encode(JSON.stringify({title,count,iter:LOCK_ITER,salt:lockB64(salt),iv:lockB64(iv),...(hint?{hint}:{})}));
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

/* 用過的密碼：同一組密碼的題庫檔只要輸入一次。這一頁輸入過的放在記憶體；勾「在這台電腦記住」的另外存進 IndexedDB。
   存的是不能匯出的 CryptoKey，只能拿來開檔，讀不出原本的密碼。另開一個資料庫，不動題庫資料庫的版本。 */
const LOCK_DB='exam_lock',LOCK_KEEP=10; // 最多記住幾組密碼
let lockKnown=null; // [{base,saved}]，新的在前
function lockDb(mode,fn){
  return new Promise((res,rej)=>{
    const o=indexedDB.open(LOCK_DB,1);
    o.onupgradeneeded=()=>o.result.createObjectStore('keys',{autoIncrement:true});
    o.onerror=()=>rej(o.error);
    o.onsuccess=()=>{
      const db=o.result;
      try{
        const tx=db.transaction('keys',mode),out=fn(tx.objectStore('keys'));
        tx.oncomplete=()=>{db.close();res(out&&out.result);};
        tx.onerror=tx.onabort=()=>{db.close();rej(tx.error);};
      }catch(e){db.close();rej(e);}
    };
  });
}
async function lockKnownList(){
  if(!lockKnown){let L=[];try{L=await lockDb('readonly',s=>s.getAll());}catch(e){}if(!lockKnown)lockKnown=L.reverse().slice(0,LOCK_KEEP).map(base=>({base,saved:true}));}
  return lockKnown;
}
/** 記下剛輸入對的密碼；save＝也存進這台電腦。 */
async function lockLearn(pass,save){
  const base=await lockBase(pass),L=await lockKnownList();
  L.unshift({base,saved:!!save});
  if(save)await lockDb('readwrite',s=>s.add(base)).catch(()=>{});
}
/** 用過的密碼有一組打得開，就回傳 {key,saved,text}；都不行回傳 null。 */
async function lockTry(d){
  for(const {base,saved} of await lockKnownList())try{const key=await lockDerive(base,d.salt,d.iter);return {key,saved,text:await lockOpen(d,key)};}catch(e){}
  return null;
}
async function lockClear(){await lockDb('readwrite',s=>s.clear());lockKnown=[];}

/** 疊在「掛載題庫」等視窗上面的小視窗：Esc 只關這一層。 */
function lockBox(title,onClose,kids){
  const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dlg.close();}};
  const dlg=modalBox('lockDlg',title,()=>{window.removeEventListener('keydown',esc,true);onClose();},close=>[h('div',{style:'font-weight:700;font-size:17px'},title),...kids(close)],460);
  window.addEventListener('keydown',esc,true);
}
const lockRow=(...L)=>h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:8px'},...L);
/** 密碼視窗。who＝這是哪一種密碼，放在帳號欄，瀏覽器的密碼管理才能把題庫檔、線上題庫、考卷檔的密碼分開記，不會互相蓋掉。
    輸入密碼時帳號欄看得到，游標先停在這裡：在 Mac 的 Chrome，游標在密碼欄時叫出自動填入，電腦密碼的視窗可能要多點一下才能打字（推測，見 docs/bank-changes.md）。
    這一欄不用填，直接打字或貼上都會進密碼欄，密碼不會顯示出來。設定新密碼時帳號欄藏起來。remember＝顯示「在這台電腦記住」（可以傳入自己的說明文字）；hint＝顯示密碼提示；forgot＝「忘記密碼？」的說明。
    twice＝設定新密碼：要輸入兩次、可以寫提示，成功後再顯示「請把密碼存好」（twice 是 {name,next}：檔案名稱、最後一個按鈕的文字）。
    run(密碼, 是否記住, 提示) 成功就關閉並回傳 true；丟出錯誤就把訊息顯示在視窗裡。按取消回傳 false。 */
function lockAsk({title,who,note,ok,twice,remember,hint,forgot,run}){
  return new Promise(res=>{
    let done=null;
    lockBox(title,()=>{if(done&&twice)lockSaved(twice,done).then(()=>res(true));else res(!!done);},close=>{
      const box='display:block;width:100%;margin-top:10px;padding:9px 12px;font-size:16px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)';
      const pw=(id,label)=>h('input',{type:'password',id,name:id==='lockPw'?'password':'password2','aria-label':label,placeholder:label,autocomplete:twice?'new-password':'current-password',style:box});
      const a=pw('lockPw','密碼'),b=twice?pw('lockPw2','再輸入一次密碼'):null,keep=!remember?null:h('input',{type:'checkbox',id:'lockKeep'});
      const tip=twice?h('input',{type:'text',id:'lockHint',maxlength:LOCK_HINT,'aria-label':'密碼提示','aria-describedby':'lockHintNote',placeholder:'密碼提示（可以不填）',autocomplete:'off',style:box}):null;
      const user=h('input',{type:'text',id:'lockUser',name:'username',autocomplete:'username',value:who,spellcheck:'false',...(twice?{tabindex:-1,'aria-hidden':'true',style:'display:none'}
        :{'aria-label':'密碼用途，不用修改','aria-describedby':'lockUserNote',style:box+';color:var(--muted)'})});
      user.onkeydown=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&([...e.key].length===1||['Backspace','Delete','Process'].includes(e.key)))a.focus();}; // 換到密碼欄，這個字就打在密碼欄
      user.onpaste=e=>{e.preventDefault();a.value=e.clipboardData.getData('text').trim();a.focus();};
      user.ondrop=e=>e.preventDefault();
      const err=h('div',{id:'lockErr',role:'alert',style:'min-height:1.7em;margin-top:6px;color:var(--danger)'}),go=h('button',{type:'submit',class:'btn primary',id:'lockOk'},ok);
      const submit=async e=>{
        e.preventDefault();if(go.disabled)return;err.textContent='';
        const h1=tip?lockHint(tip.value):'';
        if(twice&&a.value.length<LOCK_MIN){err.textContent='密碼至少要 '+LOCK_MIN+' 個字';a.focus();return;}
        if(twice&&a.value!==b.value){err.textContent='兩次輸入的密碼不一樣';b.focus();return;}
        if(h1.toLowerCase().includes(a.value.toLowerCase())&&a.value){err.textContent='提示裡不能直接寫密碼';tip.focus();return;}
        if(!a.value){a.focus();return;}
        user.value=who;go.disabled=true;go.textContent='處理中…';
        try{await run(a.value,!!(keep&&keep.checked),h1);done={pass:a.value,hint:h1};close();}
        catch(x){err.textContent=x.message;go.disabled=false;go.textContent=ok;a.select();}
      };
      setTimeout(()=>(twice?a:user).focus(),0);
      return [h('form',{onsubmit:submit},h('div',{class:'hint',style:'margin-top:4px'},note),
        hint?h('div',{id:'lockTip',style:'margin-top:8px;overflow-wrap:anywhere'},h('b',{},'密碼提示：'),hint):null,user,twice?null:h('div',{class:'hint',id:'lockUserNote',style:'margin-top:4px'},'上面這格不用改，直接輸入密碼就可以。'),a,b,
        tip,tip?h('div',{class:'hint',id:'lockHintNote',style:'margin-top:4px'},'輸入密碼時會顯示這個提示。拿到檔案的人都看得到，請不要直接寫密碼。'):null,
        keep?h('label',{style:'display:flex;gap:8px;align-items:center;margin-top:10px'},keep,typeof remember==='string'?remember:'在這台電腦記住，下次不用再輸入（公用電腦請不要勾）'):null,
        forgot?h('details',{id:'lockForgot',style:'margin-top:8px'},h('summary',{style:'cursor:pointer'},'忘記密碼？'),h('div',{class:'hint'},forgot)):null,err,
        lockRow(h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消'),go))];
    });
  });
}
/** 設好密碼以後：讓使用者複製密碼或下載備忘。密碼只在這個視窗裡，關掉就沒有了。 */
function lockSaved({name,next},{pass,hint}){
  return new Promise(res=>lockBox('請把密碼存好',res,close=>{
    const st=h('div',{id:'lockSt',role:'status',style:'min-height:1.7em;margin-top:6px'}),line=(k,v)=>k+'：'+v+'\r\n';
    const copy=async()=>{try{await navigator.clipboard.writeText(pass);st.textContent='已複製密碼，可以貼到「密碼」App 或自己的筆記。';}catch(e){st.textContent='這個瀏覽器不能自動複製，請改按「下載密碼備忘」。';}};
    const memo=()=>{
      const d=new Date();
      anchorDl('密碼備忘_'+name.replace(/[\\/:*?"<>|]/g,'_')+'.txt',new Blob(['\ufeff'+line('檔案',name)+line('密碼',pass)+(hint?line('提示',hint):'')+line('設定日期',d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate())+'\r\n這份備忘直接寫著密碼，請不要和加密檔放在一起，也不要傳給別人。\r\n'],{type:'text/plain;charset=utf-8'}));
      st.textContent='已下載密碼備忘。請不要和加密檔放在一起。';
    };
    const end=h('button',{type:'button',class:'btn primary',id:'lockEnd',onclick:close},next);
    setTimeout(()=>end.focus(),0);
    return [h('div',{class:'hint',style:'margin-top:4px'},'「'+name+'」已經用密碼加密。關掉這個視窗以後，就沒有地方可以查到這組密碼。'),
      h('div',{class:'addrow',style:'margin-top:12px'},h('button',{type:'button',class:'btn',id:'lockCopy',onclick:copy},'複製密碼'),h('button',{type:'button',class:'btn',id:'lockMemo',onclick:memo},'下載密碼備忘')),st,lockRow(end)];
  }));
}
/** 清除記住的密碼以前先確認：忘了密碼的人清掉就打不開了。 */
function lockSure(){
  return new Promise(res=>{
    let yes=false;
    lockBox('清除已記住的密碼',()=>res(yes),close=>[h('div',{class:'hint',style:'margin-top:4px'},'清除後，這台電腦上的加密題庫都要重新輸入密碼才能打開。請先確定你還知道密碼。'),
      lockRow(h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消'),h('button',{type:'button',class:'btn primary',id:'lockOk',onclick:()=>{yes=true;close();}},'清除'))]);
  });
}
