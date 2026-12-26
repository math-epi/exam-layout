// © math.epi
// 掛載題庫：把題庫的混合題拆成「題幹敘述＋小題」。題庫檔裡的混合題是一整段文字，小題用行首的 (1)(2)… 編號，答案、詳解也用同樣的編號。
// 只在編號、選項、答案全部對得上時才拆；有一項對不上就不拆（整題放進考卷，提醒老師自己調整），不用猜的。
// 小題題型：有選項＝單選或多選（看標註和答案有幾個）；標註「填充／選填」或沒有標註而有空格＝填充；其他（證明、作圖、說明理由…不能畫卡的）＝計算證明題。

/** 行首（或整段開頭）的小題編號：(1)、（1）。 */
const MIX_LINE=/(^|\n)[ \t\u3000]*[(（]\s*(\d)\s*[)）][ \t\u3000]*/g;
/** 答案的編號前面也可以是分號或全形空格。 */
const MIX_ANS=/(^|[；;\n\u3000])\s*[(（]\s*(\d)\s*[)）][ \t\u3000]*/g;
const MIX_LABEL=/[(（]\s*(單選|單一選擇|多選|多重選擇|複選|填充|選填|非選擇?|計算證明|計算|證明|作圖)題?(?:[，,][^()（）]{0,30})?\s*[)）]/;

/** 編號寫在數學式裡的（$(1)$…、$(2)x+1$…）移到數學式外面。 */
const mixTidy=t=>t.replace(/(^|[；;\n\u3000])([ \t]*)\$\s*\((\d)\)(\s*\$)?/g,(m,a,b,n,end)=>a+b+'('+n+')'+(end?'':'$')).trim();
const mixMarks=(t,re)=>[...t.matchAll(re)].map(m=>({n:+m[2],at:m.index,end:m.index+m[0].length}));
/** 照編號切開；marks 要依序。回傳 [開頭的共同部分,第一段,第二段…]。 */
const mixCut=(t,marks)=>[t.slice(0,marks.length?marks[0].at:t.length),...marks.map((m,i)=>t.slice(m.end,i+1<marks.length?marks[i+1].at:t.length))].map(s=>s.replace(/^[\s\u3000]+|[\s\u3000]+$/g,''));

/** 答案切成 (1)…(k)；編號要從 1 開始、連續，不能重複，否則回傳 null。 */
function mixAnswers(t){
  const M=mixMarks(t,MIX_ANS);
  // 選項用數字時答案會是「(1) (2)；(2) …」，只取依序出現的編號
  const L=[];M.forEach(m=>{if(m.n===L.length+1)L.push(m);});
  if(L.length<2||L[0].at!==0||M.length!==L.length)return null;
  return mixCut(t,L).slice(1).map(s=>s.replace(/[；;\s\u3000]+$/,''));
}
/** 題目切成 [共同題幹,小題1…小題k]：從最後一個「(1)」開始，編號要剛好依序到 k（前面的 (1)(2) 可能是遊戲規則之類的條列）。 */
function mixStems(t,k){
  const M=mixMarks(t,MIX_LINE);let a=M.length-1;
  while(a>=0&&M[a].n!==1)a--;
  const L=a<0?[]:M.slice(a);
  return L.length===k&&L.every((m,i)=>m.n===i+1)?mixCut(t,L):null;
}
/** 詳解分給各小題；編號重複或順序不對就不分，整段放在第一小題。 */
function mixSols(t,k){
  const M=mixMarks(t,MIX_LINE),out=Array(k).fill('');
  if(!M.length||!M.every((m,i)=>m.n>=1&&m.n<=k&&(!i||m.n>M[i-1].n))){out[0]=t;return out;}
  const [head,...P]=mixCut(t,M);
  M.forEach((m,i)=>{out[m.n-1]=P[i];});
  if(head)out[M[0].n-1]=head+'\n'+out[M[0].n-1];
  return out;
}
/** 找出題目裡的選項 (A)(B)…（數學式裡的不算）。回傳 {stem,options}；沒有選項時 options 是空陣列；字母不連續回傳 null。 */
function mixOptions(t){
  const mask=t.replace(/\$[^$]*\$/g,s=>'\u0000'.repeat(s.length)),M=[...mask.matchAll(/[(（]\s*([A-J])\s*[)）]/g)];
  if(!M.length)return {stem:t,options:[]};
  let a=M.length-1;while(a>=0&&M[a][1]!=='A')a--;
  const L=a<0?[]:M.slice(a);
  if(L.length<2||!L.every((m,i)=>m[1].charCodeAt(0)===65+i))return null;
  let stem=t.slice(0,L[0].index);
  const options=L.map((m,i)=>t.slice(m.index+m[0].length,i+1<L.length?L[i+1].index:t.length).replace(/^[\s\u3000]+|[\s\u3000]+$/g,''));
  // 題型標註有時寫在最後一個選項後面，移回題目
  const e=options.length-1,lab=options[e].match(new RegExp('[\\s\\u3000]*'+MIX_LABEL.source+'\\s*$'));
  if(lab){options[e]=options[e].slice(0,lab.index);stem=stem.replace(/[\s\u3000]+$/,'')+lab[0].trim();}
  if(options[e].includes('\n'))return null; // 選項後面還有別的文字，分不出是不是選項的一部分
  if(options.every((s,i)=>i===e?/。$/.test(s):!/。$/.test(s)))options[e]=options[e].slice(0,-1);
  return options.every(Boolean)?{stem:stem.replace(/[\s\u3000]+$/,''),options}:null;
}
const mixBlanks=t=>(t.match(/\\blank(?![A-Za-z])/g)||[]).length;
/** 填充小題的答案：每個空格一個，用「；」隔開（題庫填充題的寫法）；數量對不上回傳 null。空格後面已經印了單位時，答案裡的單位拿掉。 */
function mixFill(stem,ans){
  const n=mixBlanks(stem);if(!n)return null;
  const after=stem.split(/\\blank(?![A-Za-z])/).slice(1);
  for(const re of n===1?[/$^/]:[/[；;]/,/[\n\u3000]+/,/[，、,](?![^$]*\$(?:[^$]*\$[^$]*\$)*[^$]*$)/]){
    const L=ans.split(re).map(s=>s.trim().replace(/^[①-⑩]|。$/g,'').trim());
    if(L.length!==n)continue;
    const out=L.map((s,i)=>{const m=s.match(/^(\$[^$]+\$)\s*([^$\s]{1,5})$/);return m&&after[i].replace(/^[\s$]+/,'').startsWith(m[2])?m[1]:s;});
    if(out.every(s=>/^\$[^$]+\$$/.test(s)||/^[^$；]{1,12}$/.test(s)))return out.join('；');
  }
  return null;
}
/** 「承(1)」「由(1)知」改成「承第 1 小題」：小題加入考卷後會重新編號。 */
const mixRefs=t=>t.split(/(\$[^$]*\$)/).map((s,i)=>i%2?s:s.replace(/(承|由|同|續)\s*[(（]\s*(\d)\s*[)）](?:小?題)?/g,(m,a,n)=>a+'第 '+n+' 小題')).join('');

/** 拆一題。成功回傳 {stem,subs:[{kind,stem,options,answer,solution}]}，分不出來回傳 {why:原因}。 */
function mixSplit(x){
  const A=mixAnswers(mixTidy(x.answer));if(!A)return {why:'答案沒有依小題編號'};
  const T=mixStems(mixTidy(x.stem),A.length);if(!T)return {why:'小題編號和答案對不上'};
  const sols=mixSols(mixTidy(x.solution),A.length),subs=[];
  for(let i=0;i<A.length;i++){
    const o=mixOptions(T[i+1]),answer=A[i];
    if(!o)return {why:'選項不完整'};
    const lab=(o.stem.match(MIX_LABEL)||[])[1]||'',sub={kind:'calc',stem:mixRefs(o.stem),options:o.options,answer,solution:mixRefs(sols[i])};
    if(!o.stem)return {why:'小題沒有題目'};
    if(o.options.length){
      const L=answer.replace(/[$(（)）、，,。\s]|\\text|[{}]/g,'');
      if(!/^[A-J]+$/.test(L)||[...L].some(c=>c.charCodeAt(0)-64>o.options.length))return {why:'選擇小題的答案不是選項代號'};
      const many=/多|複/.test(lab)||(!lab&&/哪些|哪幾|多選|複選/.test(o.stem));
      if(lab&&!/選/.test(lab)||/填|非/.test(lab))return {why:'題型標註和選項不合'};
      if(L.length>1&&/單/.test(lab))return {why:'標註單選但答案不只一個'};
      sub.kind=many||L.length>1?'multi':'single';sub.answer=L;
    }else{
      if(/單|多|複/.test(lab))return {why:'標註選擇題但找不到選項'};
      if(!lab||/填/.test(lab)){const f=mixFill(o.stem,answer);if(f){sub.kind='fill';sub.answer=f;}else if(/填/.test(lab)||mixBlanks(o.stem))sub.note='填充小題的答案和空格對不上';}
    }
    subs.push(sub);
  }
  return {stem:T[0],subs};
}
/** 詳解附圖分給各小題：詳解寫了「圖1、圖2」就照編號，其他的放在第一個提到「圖」的小題。 */
function mixPics(sols,pics){
  const out=sols.map(()=>[]),first=Math.max(0,sols.findIndex(s=>/圖/.test(s)));
  pics.forEach((p,k)=>{const i=sols.findIndex(s=>new RegExp('圖\\s*\\$?'+(k+1)+'(?!\\d)').test(s));out[i<0?first:i].push(p);});
  return out;
}
