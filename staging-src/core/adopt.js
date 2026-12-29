// © math.epi
// 上一步／下一步時，把還原的內容放進現在這份考卷，沒變的題目沿用原來的物件。
// 題目卡上的欄位記著自己是哪一題（同一個物件），物件不換，卡片就能留著不必重做。

/** 圖檔的內容很長，比對時只看長度和頭尾 */
const adoptRep=(k,v)=>typeof v==='string'&&v.length>=2000?v.length+':'+v.slice(0,64)+v.slice(-64):v;
const adoptSame=(a,b)=>JSON.stringify(a,adoptRep)===JSON.stringify(b,adoptRep);
/** 只是流水號，不影響畫面 */
const ADOPT_COUNT=['nextId','nextFig'];

/** 兩份考卷只有大題和題目不同（設定、圖都一樣）時傳回 true */
function onlySections(a,b){
  const keys=new Set([...Object.keys(a),...Object.keys(b)]);
  return [...keys].every(k=>k==='sections'||ADOPT_COUNT.includes(k)||adoptSame(a[k],b[k]));
}

/** 把 next 的大題和題目放進 S；內容相同的大題、題目沿用 S 原來的物件 */
function adoptSections(next){
  const secs=new Map(S.sections.map(s=>[s.id,s])),qs=new Map(S.sections.flatMap(s=>s.qs).map(q=>[q.id,q]));
  const shell=s=>({...s,qs:0}),keep=(old,now)=>old&&adoptSame(old,now)?old:now;
  const list=next.sections.map(s=>{
    const L=s.qs.map(q=>keep(qs.get(q.id),q)),old=secs.get(s.id);
    return {s:old&&adoptSame(shell(old),shell(s))?old:s,L};
  });
  list.forEach(({s,L})=>s.qs.splice(0,Infinity,...L));
  S.sections.splice(0,Infinity,...list.map(x=>x.s));
  ADOPT_COUNT.forEach(k=>{S[k]=next[k];});
}

/** 只有版頭不同：題目都不動，只換設定的內容 */
function adoptHeader(next){
  Object.keys(S.cfg).forEach(k=>{if(!(k in next.cfg))delete S.cfg[k];});
  Object.assign(S.cfg,next.cfg);
}
