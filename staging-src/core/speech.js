// © math.epi
// 算式給螢幕報讀軟體用的說明（aria-label）。MathJax 預設每個算式都要等說明做好，整份排版才算完成；
// 題目多時，預覽大半的等待都花在這裡，所以改成預覽先換好，停下來之後再一個一個補上。

const SPEECH_WAIT=1500;   // 最後一次排版後，停多久才開始補（毫秒）
let speechRun=0,speechTimer=0;

const speechIdle=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:1000}):setTimeout(r,50));

/** 排版後呼叫：重新計時；還在補的那一輪會停下來。 */
function speechLater(){
  speechRun++;clearTimeout(speechTimer);
  speechTimer=setTimeout(()=>speechFill(speechRun).catch(()=>{}),SPEECH_WAIT);
}

async function speechFill(run){
  const doc=MathJax.startup.document;
  // 沒有離開畫面、也還沒有說明的算式
  const wait=[...doc.math].filter(m=>m.typesetRoot&&m.typesetRoot.isConnected&&!m.typesetRoot.hasAttribute('has-speech'));
  for(const m of wait){
    await speechIdle();
    if(run!==speechRun)return;
    if(document.activeElement.contains(m.typesetRoot)&&document.activeElement.isContentEditable)continue;   // 正在這個欄位打字：改了會打斷注音，下次再補
    if(m.typesetRoot.isConnected)await speechAttach(m,doc);
  }
}

/** MathJax 只替還沒走到「加說明」這一步的算式做；排版時跳過了這一步，所以先退回去，做完再放回原來的進度。 */
function speechAttach(m,doc){
  const at=m.state();
  m.state(MathJax._.core.MathItem.STATE.ATTACHSPEECH-1);
  m.attachSpeech(doc);
  m.state(at);
  return m.outputData.speechPromise;
}
