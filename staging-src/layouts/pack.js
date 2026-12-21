// 版型檔（版型包）的第一層與第二層過濾：匯入時先過、套用與載入時 cleanTpl 再過一次
const PACK_TYPE='exam-header-templates',PACK_VER=2,PACK_MAX_FILE=400000,PACK_MAX_ONE=20000,PACK_MAX_N=100;
// 版型包 v2：資料分成命名區塊（head 版頭、hf 頁首頁尾、page 紙張邊線、format 樣式、notes 提醒、answer 答案卡）。
// 程式內部與瀏覽器存放仍用平的格式（flat）；只在匯出／匯入這一層轉換，舊的 v1 版型檔照讀。
const PACK_PAGE_KEYS=['pageFmt','frameOn','frameStyle','frameW','frameColor','blankW'];
const PACK_HEAD_KEYS=[...TPL_STR,...TPL_BOOL].filter(k=>!PACK_PAGE_KEYS.includes(k));
const PACK_HEAD_EXT=['custom','customDrafts','quiz','gsat'];
const PACK_SECS=[['head','版頭'],['hf','頁首頁尾'],['page','紙張與邊線'],['format','版面樣式與字型'],['notes','試卷提醒'],['answer','答案卡']];
function packFromFlat(d){
  const pick=(src,keys)=>{const o={};keys.forEach(k=>{if(src[k]!==undefined)o[k]=src[k];});return o;};
  const p={head:Object.assign({style:d.hdStyle},pick(d,PACK_HEAD_KEYS),pick(d,PACK_HEAD_EXT))};
  if(d.hf)p.hf=d.hf;
  const pg=pick(d,PACK_PAGE_KEYS);if(Object.keys(pg).length)p.page=pg;
  if(d.fmt)p.format=d.fmt;
  const nt=pick(d,['top','end','endPos']);if(Object.keys(nt).length)p.notes=nt;
  if(d.sheet)p.answer=d.sheet;
  return p;
}
function packToFlat(p){
  if(!isObj(p)||!isObj(p.head)||typeof p.head.style!=='string')return null;
  const d={hdStyle:p.head.style};
  [...PACK_HEAD_KEYS,...PACK_HEAD_EXT].forEach(k=>{if(p.head[k]!==undefined)d[k]=p.head[k];});
  if(isObj(p.hf))d.hf=p.hf;
  if(isObj(p.page))PACK_PAGE_KEYS.forEach(k=>{if(p.page[k]!==undefined)d[k]=p.page[k];});
  if(isObj(p.format))d.fmt=p.format;
  if(isObj(p.notes))['top','end','endPos'].forEach(k=>{if(p.notes[k]!==undefined)d[k]=p.notes[k];});
  if(isObj(p.answer))d.sheet=p.answer;
  return d;
}
// 只套用其中幾個區塊（例如只換版頭）：先過濾成乾淨的 flat，再挑區塊
function packPick(flat,parts){
  const p=packFromFlat(flat),q={};
  parts.forEach(k=>{if(p[k]!==undefined)q[k]=p[k];});
  if(!q.head)q.head={style:flat.hdStyle};
  const d=packToFlat(q);if(!parts.includes('head'))delete d.hdStyle;
  return d;
}
// ───── 舊格式讀取（版本轉換）─────
// 版型檔的格式用版號 v 標示；每個版號對應一個「讀取函式」，把該版的 data 轉成程式內部用的平格式（flat）。
// 讀進來之後一律是平格式，再存檔、匯出就一定是最新版（PACK_VER）。
// 改格式時：PACK_VER 加 1，並在這張表補一個讀取函式；舊版本的函式不要刪（老師手上的舊檔可能放很久）。
const PACK_READERS={
  1:data=>data,           // v1：平格式，直接就是內部格式
  2:data=>packToFlat(data) // v2：分區格式（head／hf／page／format／notes／answer）
};
function packReadData(v,data){const read=PACK_READERS[v];return read?read(data):null;}
function packCheck(raw){
  // 回傳 {ok,items:[{name,data}],bad,why}；只認白名單欄位，不收圖片、程式碼或超大檔
  if(typeof raw!=='string'||raw.length>PACK_MAX_FILE)return {ok:false,why:'檔案太大，不像版型檔。'};
  let j;try{j=JSON.parse(raw);}catch(e){return {ok:false,why:'讀不出這個檔案。'};}
  if(!isObj(j)||j.type!==PACK_TYPE||!Array.isArray(j.templates))return {ok:false,why:'這不是版型檔。考卷檔請用上方的「開啟舊檔」。'};
  if(!(Number.isInteger(j.v)&&j.v>=1))return {ok:false,why:'版型檔缺少版本資訊。'};
  if(j.v>PACK_VER)return {ok:false,why:'這個版型檔是較新版本做的，請先更新工作台再匯入。'};
  const items=[];let bad=0;
  j.templates.slice(0,PACK_MAX_N).forEach(x=>{
    const name=isObj(x)&&typeof x.name==='string'?x.name.replace(/[\u0000-\u001f]/g,'').trim().slice(0,40):'';
    let ok=!!name&&isObj(x.data);
    if(ok){try{ok=JSON.stringify(x.data).length<=PACK_MAX_ONE;}catch(e){ok=false;}}
    const flat=ok?packReadData(j.v,x.data):null;
    const data=flat?cleanTpl(flat):null;
    if(data&&JSON.stringify(data).length<=PACK_MAX_ONE)items.push({name,data});else bad++;
  });
  return {ok:items.length>0,items,bad,why:items.length?'':'檔案裡沒有可用的版型。'};
}
function packCapCust(c){c.rows.forEach(r=>r.cells.forEach(x=>{if(typeof x.text==='string')x.text=x.text.slice(0,2000);}));}
function cleanTpl(d){
  if(!isObj(d)||!LAYOUT_OPTIONS.some(x=>x[0]===d.hdStyle))return null;
  const o={hdStyle:d.hdStyle};
  if(isObj(d.sheet))o.sheet=sheetNorm(Object.assign({},d.sheet));
  TPL_STR.forEach(k=>{if(typeof d[k]==='string')o[k]=d[k].slice(0,5000);});
  if(o.idPos&&!ID_POS_ALL.some(x=>x[0]===o.idPos))delete o.idPos;
  if(o.titleMode&&o.titleMode!=='free'&&o.titleMode!=='fill')delete o.titleMode;
  TPL_BOOL.forEach(k=>{if(typeof d[k]==='boolean')o[k]=d[k];});
  if(isObj(d.hf)){o.hf={onePage:d.hf.onePage===true};HF_SLOTS.forEach(([k])=>{o.hf[k]=typeof d.hf[k]==='string'?d.hf[k].slice(0,500):'';});}
  if(isObj(d.fmt)){
    const f={};
    TPL_FMT_STR.forEach(k=>{const v=d.fmt[k];if(typeof v==='string')f[k]=v.slice(0,200);else if(typeof v==='number'&&isFinite(v))f[k]=String(v);});
    TPL_FMT_BOOL.forEach(k=>{if(typeof d.fmt[k]==='boolean')f[k]=d.fmt[k];});
    if(isObj(d.fmt.fonts)){f.fonts={};TPL_FONT_KEYS.forEach(k=>{if(typeof d.fmt.fonts[k]==='string')f.fonts[k]=d.fmt.fonts[k].slice(0,200);});}
    o.fmt=f;
  }
  if(Array.isArray(d.top))o.top=cleanBlocks(d.top);else if('noticeMode' in d)o.top=legacyTop(d,S.cfg.card);
  if(Array.isArray(d.end))o.end=cleanBlocks(d.end);
  if('endPos' in d)o.endPos=cleanPos(d.endPos);
  if(LAY(o).packClean&&LAY(o).packClean(d,o)===false)return null;
  return o;
}

function currentTpl(withTitle){
  const C=S.cfg;
  const d={hdStyle:layoutKeyOf(C),hf:clone(getHF(C)),top:cleanBlocks(C.top),end:cleanBlocks(C.end),endPos:cleanPos(C.endPos)};
  [...TPL_STR,...TPL_BOOL].forEach(k=>{if(k==='titleText'&&!withTitle)return;if(C[k]!=null)d[k]=C[k];});
  {const f={};TPL_FMT_STR.forEach(k=>{if(C[k]!=null)f[k]=String(C[k]);});TPL_FMT_BOOL.forEach(k=>{if(C[k]!=null)f[k]=!!C[k];});f.fonts=Object.assign({},C.fonts||{});d.fmt=f;}
  if(LAY(C).packSave)LAY(C).packSave(C,d);
  if(!GS_ST(layoutKeyOf(C)))d.sheet=clone(getSheet());
  return d;
}

function readTpls(){
  try{const t=JSON.parse(localStorage.getItem(TPL_KEY)||'null');
    if(isObj(t)&&Array.isArray(t.list))return {v:1,def:t.def||null,list:t.list.filter(x=>isObj(x)&&typeof x.name==='string'&&isObj(x.data))};}catch(e){}
  return {v:1,def:null,list:[]};
}

function writeTpls(T){try{localStorage.setItem(TPL_KEY,JSON.stringify(T));return true;}catch(e){return false;}}
const tplId=()=>'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// © math.epi
function freeName(list,name){let n=name,i=2;while(list.some(x=>x.name===n))n=`${name}（${i++}）`;return n;}

function putTpl(data,parts){
  let d=cleanTpl(data);if(!d)return false;
  if(parts&&parts.length)d=packPick(d,parts);
  const C=S.cfg,{fmt,...base}=d;
  if(!parts||parts.includes('head')){if(!('idPos' in base))base.idPos='r2';
  if(!('idText' in base))base.idText='';}
  if(!cval(base.titleText))delete base.titleText;
  Object.assign(C,base);
  if(fmt){const {fonts,...rest}=fmt;Object.assign(C,rest);if(fonts)C.fonts=Object.assign({},C.fonts,fonts);}
  if(C.yearMode==='auto')C.year=String(autoYear());
  if(C.semMode==='auto')C.semester=autoSem();
  return true;
}