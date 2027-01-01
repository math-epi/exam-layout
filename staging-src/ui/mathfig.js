/* ============================================================
 * 介面｜畫數學圖形（數學繪圖工具）
 * ------------------------------------------------------------
 * 工具是另一個網頁（MATHFIG_URL），放在 iframe 裡，用 postMessage 交換資料。
 * 約定見 https://github.com/math-epi/math-figure 的「介面說明.md」。
 * MATHFIG_URL 是空的（正式站還沒開放）時，不出現任何按鈕；已經畫好的圖照樣能看、能印。
 * 圖存成什麼樣子見 core/mathfig.js。
 * ============================================================ */

const MF_WAIT=20000; // 等工具打開的時間（毫秒）

/** 工具送回的內容 → 圖庫的一張圖；內容不對時回傳 null。 */
function mfFromSave(m){
  const str=v=>typeof v==='string'?v:'',teacher=str(m.tikz),student=str(m.tikzStudent)||teacher;
  const ok=t=>t.length<400000&&/^\s*\\begin\{tikzpicture\}[\s\S]*\\end\{tikzpicture\}\s*$/.test(t);
  if(!ok(teacher)||!ok(student))return null;
  const a=parseTikzText(student),b=parseTikzText(teacher),libs=(Array.isArray(m.libs)?m.libs:[]).map(String).filter(l=>/^[A-Za-z0-9_.\-]+$/.test(l)&&!TIKZ_LIBS.split(',').includes(l));
  const mf=mfClean({data:m.data,full:b.body!==a.body?b.body:''});
  if(!mf||!a.body)return null;
  return Object.assign({name:str(m.title).trim().slice(0,40)||'數學圖形',body:a.body,svg:'',notes:'',scale:1,mf},libs.length?{libs}:{});
}

/** 打開工具。data＝舊圖的條件（新圖不給）；onSave(圖, 原始訊息) 在老師按下按鈕後呼叫一次。 */
function mfOpen(data,onSave){
  if(!MATHFIG_URL||document.getElementById('mfDlg'))return;
  const url=new URL(MATHFIG_URL),back=document.activeElement;let ready=false;
  const frame=h('iframe',{src:url.href,'aria-label':'數學繪圖工具',allow:'clipboard-write'});
  const note=h('div',{class:'mf-note',role:'status'},'正在打開畫圖工具…');
  const close=()=>{clearTimeout(timer);window.removeEventListener('message',onMsg);document.removeEventListener('keydown',onKey,true);ov.remove();try{if(back&&back.isConnected)back.focus({preventScroll:true});}catch(e){}};
  const bClose=h('button',{class:'btn small',type:'button',id:'mfClose'},'關閉');
  const head=h('div',{class:'mf-head'},h('b',{},data?'再改這張圖':'畫數學圖形'),bClose);
  const ov=h('div',{id:'mfDlg',role:'dialog','aria-modal':'true','aria-label':'畫數學圖形'},h('div',{class:'mf-card'},head,h('div',{class:'mf-body'},frame,note)));
  bClose.addEventListener('click',()=>{ // 畫到一半時要按兩次才關
    if(!ready||bClose.classList.contains('armed'))return close();
    bClose.classList.add('armed');bClose.textContent='沒放進考卷的圖會不見，再按一次關閉';
    setTimeout(()=>{bClose.classList.remove('armed');bClose.textContent='關閉';},4000);
  });
  const onKey=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();bClose.click();}};
  const onMsg=e=>{
    if(e.source!==frame.contentWindow||e.origin!==url.origin||!e.data)return;
    const m=e.data;
    if(m.type==='math-figure:ready'){
      ready=true;clearTimeout(timer);note.hidden=true;
      try{frame.contentWindow.addEventListener('keydown',onSaveKey,true);}catch(e){}   // 在工具裡按 ⌘S 也不要變成瀏覽器的儲存網頁
      frame.contentWindow.postMessage(Object.assign({type:'math-figure:open',label:data?'改好了':'放進考卷'},data?{data}:{}),url.origin);
      frame.focus();
    }else if(m.type==='math-figure:cancel')close();
    else if(m.type==='math-figure:save'){
      const f=mfFromSave(m);
      if(!f){note.hidden=false;note.classList.add('bad');note.textContent='這張圖的資料不完整，沒有放進考卷。請再按一次；還是不行請告訴我們。';setTimeout(()=>{note.hidden=true;},6000);return;}
      close();onSave(f,m);
    }
  };
  const timer=setTimeout(()=>{note.classList.add('bad');note.textContent='連不上畫圖工具。請確認網路，關閉後再試一次；考卷內容沒有改變。';},MF_WAIT);
  window.addEventListener('message',onMsg);document.addEventListener('keydown',onKey,true);
  document.body.append(ov);bClose.focus();
}

/** 剛畫好的圖放進題目時，讓圖寬裝得下它印出來的大小（最多占版面 45%），字才不會擠在一起。 */
function mfFitWidth(q,cm){
  const page=mfTextCm();
  if(!(cm>0)||!page||figIds(q).length!==1||q.figFit)return;
  q.figW=Math.round(Math.max(26,Math.min(45,cm/page*100)));
}
/** 預覽上版面的寬度（公分）；量不到時回傳 0。 */
function mfTextCm(){
  const p=document.querySelector('#outMain .pvq');if(!p)return 0;
  const em=parseFloat(getComputedStyle(p).fontSize);
  return em?p.offsetWidth/em/emPerCm():0;
}

/** 畫一張新圖放進圖庫；use(圖號, 公分寬) 再把它用在題目或詳解。 */
function mfNew(use){
  mfOpen(null,(f,m)=>{
    HIST.commit();
    const id=addParsedFigs([f])[0];
    if(use)use(id,+m.widthCm||0);
    changed();rerender(true);
  });
}

/** 再改這張圖：圖號不變，用到它的題目都會換成新的樣子。老師改過的圖名留著。 */
function mfAgain(f){
  mfOpen(f.mf.data,n=>{
    const cur=findFig(f.id);if(!cur)return;
    HIST.commit();
    Object.assign(cur,{body:n.body,svg:'',mf:n.mf});
    if(n.libs)cur.libs=n.libs;else delete cur.libs;
    changed();rerender(true);toast('已改好圖 '+cur.id+(figUse(cur.id)>1?'，用到它的 '+figUse(cur.id)+' 個地方都會換成新的。':'。'));
  });
}

/** 「畫數學圖形」按鈕；還沒開放時回傳 null。 */
function mfNewBtn(use){
  return MATHFIG_URL?h('button',{class:'btn small primary mf-new',type:'button',title:'選圖形、填條件就畫好：函數、向量、三角形、立體圖形、統計圖…',onclick:()=>mfNew(use)},'畫數學圖形…'):null;
}
/** 「再改這張圖」按鈕；不是工具畫的圖，或還沒開放時回傳 null。 */
function mfAgainBtn(f){
  return MATHFIG_URL&&f&&f.mf?h('button',{class:'btn small mf-again',type:'button',title:'打開畫圖工具，從上次填的條件接著改',onclick:()=>mfAgain(f)},'再改這張圖…'):null;
}
