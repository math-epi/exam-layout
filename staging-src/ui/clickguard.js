// © math.epi
// 換畫面時擋住連按：老師在畫面卡住時多按的幾下，瀏覽器會留到換好才送出，落在新畫面同一位置的按鈕上。

const GUARD_MS=400;

/** 畫面真的畫出來之後才執行；分頁在背景時 requestAnimationFrame 不會跑，所以另外設時限。 */
function afterPaint(fn){
  let done=false;const go=()=>{if(!done){done=true;fn();}};
  requestAnimationFrame(()=>setTimeout(go,0));setTimeout(go,300);
}

/** 開始擋滑鼠、觸控的點按，和連按的 Esc、Enter、空白鍵；傳回「換好了」的函式：呼叫後再擋 GUARD_MS。
    看的是按下的時間，不是送到的時間，所以卡住時按的都擋得到；之後才按的不受影響。 */
function clickGuard(){
  const downs=['pointerdown','mousedown','touchstart'],evs=[...downs,'pointerup','mouseup','touchend','click','dblclick','keydown'];
  let until=Infinity,eaten=false;
  const eat=e=>{
    if(!e.isTrusted)return;
    if(e.type==='keydown'){if(e.timeStamp<until&&['Escape','Enter',' '].includes(e.key)){e.stopImmediatePropagation();e.preventDefault();}return;}
    if(downs.includes(e.type))eaten=e.timeStamp<until;
    const late=e.timeStamp>=until;
    if(late&&(!eaten||(e.type==='click'&&e.detail===0)))return;  // detail 0：用鍵盤按的，不是剛才那一下
    if(e.type==='click')eaten=false;
    e.stopImmediatePropagation();if(e.cancelable&&!e.type.startsWith('touch'))e.preventDefault();
  };
  evs.forEach(v=>window.addEventListener(v,eat,{capture:true,passive:false}));
  return ()=>{until=performance.now()+GUARD_MS;setTimeout(()=>evs.forEach(v=>window.removeEventListener(v,eat,{capture:true})),15000);};
}
