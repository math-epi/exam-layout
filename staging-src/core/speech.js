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

/**
 * 替一個算式加上說明。MathJax 內建的做法會連「探索模式」一起裝上：點到算式就出現 ⓘ 圖示和整頁英文說明，
 * 所以排版時關掉它（index.src.html 的 explorable、attachSpeech），這裡只跟它要說明文字，自己放上去。
 */
async function speechAttach(m,doc){
  const el=m.typesetRoot;
  doc.getWebworker();m.generatorPool.init(doc.options,doc.adaptor,doc.webworker);
  const [text]=await m.speechFor(MathJax.startup.toMML(m.root));
  if(!text||el!==m.typesetRoot)return;
  const svgs=el.querySelectorAll(':scope>svg');
  el.setAttribute('role','img');el.setAttribute('aria-label',text);el.setAttribute('has-speech','');
  svgs.forEach(v=>v.setAttribute('aria-hidden','true'));
}
