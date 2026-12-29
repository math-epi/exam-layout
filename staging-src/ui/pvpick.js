/* ============================================================
 * 介面｜點預覽的題目
 * ------------------------------------------------------------
 * 點右邊預覽的某一題（或大題標題）時，左邊捲到那一題，預覽留在原地。
 * 左邊還在捲的時候，畫面經過的是別的題目；這段時間 whereNow() 一律回答「老師剛點的那一題」，
 * 預覽才不會跟著經過的題目捲走。左邊停下來，或老師自己動了左邊，就恢復成預覽跟著左邊走。
 * ============================================================ */

let pvPick=null;       // 左邊正在前往的位置 {sid,qid}（點大題標題時 qid 是 null）；不在前往途中就是 null
let pvPickedQ=null;    // 最後一次在預覽點的題目 id：預覽重畫時讓它留在原來的高度

// 開始前往：左邊停下來（或老師自己動了左邊）才放手
function pvPickStart(sid,qid){
  const me=pvPick={sid,qid},t0=performance.now();pvPickedQ=qid;
  let y=scrollY,still=t0;
  const m=document.getElementById('outMain');if(m)m.scrollTo({top:m.scrollTop,behavior:'instant'});   // 預覽若還在捲（剛才捲過左邊），就停在這裡
  const taken=e=>{if(!(e.target.closest&&e.target.closest('#outMain')))end(true);};   // 在預覽上捲動或點選，不影響左邊
  const evs=['wheel','touchstart','mousedown'];
  const end=byUser=>{
    evs.forEach(v=>removeEventListener(v,taken,true));
    if(pvPick===me)pvPickEnd(byUser);
  };
  const arrived=()=>{   // 展開收合的題目要重畫，左邊可能晚一點才開始捲：還沒看到那張卡片就繼續等
    const el=document.querySelector(qid!=null?`#sections [data-qid="${qid}"]`:`#sections [data-sid="${sid}"]`);if(!el)return false;
    const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;
  };
  const tick=now=>{
    if(pvPick!==me){end();return;}
    if(Math.abs(scrollY-y)>.5){y=scrollY;still=now;}
    if((now-t0>700&&now-still>250&&arrived())||now-t0>5000){end();return;}
    requestAnimationFrame(tick);
  };
  evs.forEach(v=>addEventListener(v,taken,{passive:true,capture:true}));
  requestAnimationFrame(tick);
}

// 放手：記下左邊現在停在哪一題，預覽不用再捲過去
function pvPickEnd(byUser){
  const to=pvPick;pvPick=null;
  if(to.qid!=null&&!byUser)userScrolled=false;
  const w=whereNow();lastPvQ=w?w.qid:null;
}

// 重畫預覽時用：剛點的那一題若在畫面上，換完內容後留在原來的高度；否則照原本的捲動位置
function pvSwapKeep(main,swap){
  const st=main.scrollTop,sl=main.scrollLeft;
  const top=()=>{
    const el=pvPickedQ!=null&&pvPickedQ===lastPvQ?main.querySelector(`.paper [data-pq="${pvPickedQ}"]:not(.pv-stage *)`):null;if(!el)return null;
    const r=el.getBoundingClientRect(),m=main.getBoundingClientRect();
    return r.bottom>m.top&&r.top<m.bottom?r.top:null;
  };
  const a=top();
  swap();
  main.scrollTop=st;main.scrollLeft=sl;
  if(a==null)return;
  const el=main.querySelector(`.paper [data-pq="${pvPickedQ}"]:not(.pv-stage *)`);
  if(el)main.scrollTop+=el.getBoundingClientRect().top-a;
}
