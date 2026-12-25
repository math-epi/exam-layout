// © math.epi
// 加密考卷檔：存檔時可以設密碼，開啟時要輸入密碼。加密和解密都在瀏覽器裡做，密碼不會上傳，也不會記在任何地方。
// 檔案仍是 .json（電腦選檔、Google 雲端硬碟都照舊）：{注意,type:'exam-locked',v:1,iter,salt,iv,hint,data}（hint 是密碼提示，沒寫就沒有）
//   data = base64(AES-256-GCM(gzip(考卷檔 JSON)))，金鑰由密碼經 PBKDF2-SHA-256 算出（lockKey，和加密題庫檔相同）
// S.locked＝true 表示這份考卷要加密存檔，會跟著考卷保存：開啟加密考卷後再存，預設仍然加密。
const EXAM_LOCK='exam-locked';
function examB64(u){let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s);}
async function examLockMake(text,pass,hint){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const z=await crypto.subtle.encrypt({name:'AES-GCM',iv},await lockKey(pass,salt,LOCK_ITER),await lockPipe(text,new CompressionStream('gzip')));
  return JSON.stringify({'注意':'這是有密碼的考卷檔，請用考卷排版工作台的「開啟舊檔」開啟。',type:EXAM_LOCK,v:1,iter:LOCK_ITER,salt:lockB64(salt),iv:lockB64(iv),...(hint?{hint}:{}),data:examB64(new Uint8Array(z))});
}
/** 解開加密考卷檔，回傳考卷檔 JSON 文字；密碼不對就丟出錯誤。 */
async function examLockOpen(o,pass){
  if(o.v!==1)throw new Error('這個加密考卷檔要用新版的工作台開啟');
  if(!(o.iter>=1&&o.iter<=5e6))throw new Error('加密考卷檔不完整');
  let iv,salt,data,z;
  try{iv=lockUn64(o.iv);salt=lockUn64(o.salt);data=lockUn64(o.data);}catch(e){throw new Error('加密考卷檔不完整');}
  const key=await lockKey(pass,salt,o.iter);
  try{z=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,data);}catch(e){throw new Error('密碼不對，請再試一次');}
  return new TextDecoder().decode(await lockPipe(z,new DecompressionStream('gzip')));
}
/** 問密碼並打開加密考卷檔；按取消回傳 null。 */
async function examUnlock(o,name){
  let text=null;
  await lockAsk({title:'輸入考卷密碼',who:'考卷檔',note:'「'+name+'」有設密碼，要輸入密碼才能開啟。',ok:'開啟考卷',hint:lockHint(o.hint),forgot:'密碼沒有辦法查詢或救回，請詢問設密碼的人。',run:async pass=>{text=await examLockOpen(o,pass);}});
  return text;
}
/** 要存的考卷檔內容：state 沒有要加密就是原本的文字；要加密就先請老師設密碼。按取消回傳 null。 */
async function examFileData(text,state){
  const name=examJsonName(state);
  if(!(state||S).locked)return text;
  let out=null;
  await lockAsk({title:'設定考卷密碼',who:'考卷檔',note:'下次開啟這個考卷檔要輸入這個密碼。密碼忘了沒有辦法救回，請記好。',ok:'加密並存檔',twice:{name,next:'繼續存檔'},run:async(pass,keep,hint)=>{out=await examLockMake(text,pass,hint);}});
  return out;
}
async function examSaveFile(text,state){
  const data=await examFileData(text,state);
  if(data!==null)await saveFile(examJsonName(state),data);
}
/** 存檔視窗裡的「用密碼保護」勾選；考卷裡有加密題庫的題目時多一行提醒。 */
function examLockOpt(id,onchange){
  const n=S.sections.flatMap(s=>s.qs).filter(q=>q.bank&&q.bank.locked).length;
  const box=h('input',{type:'checkbox',id,checked:!!S.locked,onchange:()=>{if(box.checked)S.locked=true;else delete S.locked;save();if(onchange)onchange();}});
  return h('div',{style:'margin-top:6px'},h('label',{style:'display:flex;gap:8px;align-items:center'},box,h('b',{},'用密碼保護這個考卷檔')),
    h('div',{class:'hint'},'勾選後，存檔時會請你設密碼，沒有密碼就看不到內容。只保護考卷檔，PDF、Word、zip、main.tex 不會加密。'),
    n?h('div',{class:'hint',id:id+'Bank',style:'color:var(--danger)'},'這份考卷有 '+n+' 題來自加密題庫。考卷檔沒有設密碼的話，拿到檔案的人不用題庫密碼也看得到這些題目，建議勾選。'):null);
}
