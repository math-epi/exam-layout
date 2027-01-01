/* ============================================================
 * 輸出｜Word（數學式（LaTeX → MathML → Word 的 OMML））
 * ------------------------------------------------------------
 * wxTexToMml 把 LaTeX 數學式經 MathJax 轉成 MathML，wxConv 依元素種類轉成 Word 的 OMML（分數、根號、上下標、矩陣、括號、箭頭等），wxMmlToOmml 是入口。
 * Word 匯出的整體流程：預覽的 HTML → wxBuildDocx（package.js）→ wxBlocks／wxHeader…（flow.js、exam.js）→ 文字、圖、數學式（text.js、image.js、math.js）。
 * ============================================================ */

const WX_MML_NS='http://www.w3.org/1998/Math/MathML';

function wxCircleFix(tex){
  const key='\\enclose{circle}{';let out='',i=0;
  while(i<tex.length){
    const j=tex.indexOf(key,i);
    if(j<0){out+=tex.slice(i);break;}
    out+=tex.slice(i,j);
    let d=1,k=j+key.length;
    for(;k<tex.length&&d>0;k++){const c=tex[k];if(c==='\\'){k++;continue;}if(c==='{')d++;else if(c==='}')d--;}
    const inner=tex.slice(j+key.length,k-1);
    const m=/(?:\\small\s*|\}|\s)(\d{1,3})(?:\}|\s)*$/.exec(inner);
    out+=m?'\\text{'+wxCircled(m[1])+'}':'\\text{○}';
    i=k;
  }
  return out;
}
/** 不平行的自訂符號是疊出來的（// 加反斜線），Word 疊不起來，會變成分開的三條線，改用現成的 ∦。 */
const wxNparFix=tex=>tex.replace(/\\npar(?![a-zA-Z])/g,'\\nparallel ');
const wxMmlCache=new Map();

async function wxTexToMml(tex,disp){
  const key=(disp?'D':'I')+tex;if(wxMmlCache.has(key))return wxMmlCache.get(key);
  let doc=null;
  try{
    await MathJax.startup.promise;
    const src=wxNparFix(wxCircleFix(tex));
    let s;
    if(MathJax.tex2mmlPromise)s=await MathJax.tex2mmlPromise(src,{display:!!disp});
    else if(MathJax.tex2mml)s=MathJax.tex2mml(src,{display:!!disp});
    else{const node=MathJax.startup.document.convert(src,{display:!!disp,end:MathJax._.core.MathItem.STATE.CONVERT});s=MathJax.startup.toMML(node);}
    doc=new DOMParser().parseFromString(s,'application/xml');
    if(doc.getElementsByTagName('parsererror').length||doc.getElementsByTagName('merror').length)doc=null;
  }catch(e){doc=null;}
  wxMmlCache.set(key,doc);return doc;
}
const WX_NARY=new Set('∑∏∐⋂⋃⨁⨂⨀∫∬∭∮'.split(''));
const WX_REL=new Set('=<>≤≥≠≈≡≅∼∝∈∉⊂⊃⊆⊇→←⇒⇔⟹⟺+-−±∓,;'.split(''));
const WX_OVERBAR=new Set(['‾','¯','―','—','_','ˉ','−','-','─']);
const WX_ACC={'^':'̂','ˆ':'̂','~':'̃','˜':'̃','→':'⃗','⃗':'⃗','⇀':'⃑','↼':'⃐','˙':'̇','·':'̇','.':'̇','¨':'̈','ˇ':'̌','`':'̀','´':'́','˘':'̆','↔':'⃡','⃡':'⃡'};
const WX_VARIANT={'double-struck':{scr:'double-struck'},script:{scr:'script'},'bold-script':{scr:'script',sty:'b'},fraktur:{scr:'fraktur'},'bold-fraktur':{scr:'fraktur',sty:'b'},'sans-serif':{scr:'sans-serif'},monospace:{scr:'monospace'},bold:{sty:'b'},italic:{sty:'i'},'bold-italic':{sty:'bi'},normal:{sty:'p'}};

// © math.epi
function wxKids(n){return [...n.childNodes].filter(x=>x.nodeType===1);}

function wxName(n){return n&&n.localName;}

function wxNodeText(n){return (n.textContent||'').replace(/[⁡⁢⁣⁤]/g,'');}

function wxColorOf(v){
  if(!v)return null;v=String(v).trim();
  if(/^#[0-9a-fA-F]{6}$/.test(v))return v.slice(1).toUpperCase();
  if(/^#[0-9a-fA-F]{3}$/.test(v))return v.slice(1).split('').map(c=>c+c).join('').toUpperCase();
  const N={red:'FF0000',blue:'0000FF',black:'000000',green:'008000',gray:'808080',grey:'808080'};return N[v.toLowerCase()]||null;
}

function wxMR(t,o,ctx){
  if(t==='')return '';
  o=o||{};const rp=[],b=!!(ctx&&ctx.b);
  if(b&&!o.nor)o=Object.assign({},o,{sty:o.sty==='p'||o.sty==='b'||o.scr?'b':'bi'});   // 粗體：直的還是直的，斜的還是斜的
  if(o.nor)rp.push('<m:nor/>');
  if(o.scr)rp.push(`<m:scr m:val="${o.scr}"/>`);
  if(o.sty)rp.push(`<m:sty m:val="${o.sty}"/>`);
  const wp=[];
  wp.push(`<w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:eastAsia="${WX_FONT_EA}" w:cs="Cambria Math"/>`);
  if(b)wp.push('<w:b/><w:bCs/>');
  if(ctx&&ctx.color)wp.push(`<w:color w:val="${ctx.color}"/>`);
  if(ctx&&ctx.sz)wp.push(`<w:sz w:val="${ctx.sz}"/><w:szCs w:val="${ctx.sz}"/>`);
  return `<m:r>${rp.length?'<m:rPr>'+rp.join('')+'</m:rPr>':''}<w:rPr>${wp.join('')}</w:rPr><m:t xml:space="preserve">${wxEsc(t)}</m:t></m:r>`;
}
const WX_CJK=/[⺀-鿿豈-﫿＀-￯　-〿㄀-ㄯ]/;

function wxE(inner){return `<m:e>${inner}</m:e>`;}

// © math.epi
function wxNaryOf(n){
  const nm=wxName(n);
  if(nm==='mo'){const t=wxNodeText(n);return WX_NARY.has(t)?{chr:t,sub:null,sup:null,und:t!=='∫'&&!/[∬∭∮]/.test(t)}:null;}
  if(['msub','msup','msubsup','munder','mover','munderover'].includes(nm)){
    const k=wxKids(n);if(!k.length||wxName(k[0])!=='mo')return null;const t=wxNodeText(k[0]);if(!WX_NARY.has(t))return null;
    const sub=(nm==='msub'||nm==='msubsup'||nm==='munder'||nm==='munderover')?k[1]:null;
    const sup=(nm==='msup')?k[1]:(nm==='msubsup'||nm==='munderover')?k[2]:(nm==='mover')?k[1]:null;
    return {chr:t,sub,sup,und:nm.startsWith('munder')||nm==='mover'};
  }
  return null;
}

function wxIsRel(n){
  if(wxName(n)!=='mo')return false;const t=wxNodeText(n).trim();return t.length>0&&WX_REL.has(t);
}

function wxSeq(list,ctx){
  let out='';
  for(let i=0;i<list.length;i++){
    const n=list[i],ny=wxNaryOf(n);
    if(ny){
      const body=[];let j=i+1;
      while(j<list.length&&!wxIsRel(list[j])){body.push(list[j]);j++;}
      const hide=(v)=>v?'':'<m:subHide m:val="1"/>';
      out+=`<m:nary><m:naryPr><m:chr m:val="${wxEsc(ny.chr)}"/><m:limLoc m:val="${ny.und?'undOvr':'subSup'}"/>${ny.sub?'':'<m:subHide m:val="1"/>'}${ny.sup?'':'<m:supHide m:val="1"/>'}</m:naryPr><m:sub>${ny.sub?wxConv(ny.sub,ctx):''}</m:sub><m:sup>${ny.sup?wxConv(ny.sup,ctx):''}</m:sup>${wxE(wxSeq(body,ctx))}</m:nary>`;
      i=j-1;continue;
    }
    out+=wxConv(n,ctx);
  }
  return out;
}

function wxSpace(w){
  const v=parseFloat(w);if(!(v>0))return '';
  const c=v>=0.9?' ':v>=0.45?' ':v>=0.3?' ':v>=0.2?' ':v>=0.1?' ':'';
  return c;
}

function wxFence(k,ctx){
  const f=k[0],l=k[k.length-1];
  const b=wxNodeText(f).trim(),e=wxNodeText(l).trim();
  const inner=k.slice(1,-1);
  return wxDelim(b,e,wxDelimParts(inner,ctx));
}

/** 矩陣、分段函數、方程組、對齊的多行算式，都用 Word 的矩陣，每一欄照原本的方向對齊。
 *  不用方程組（eqArr）：加 maxDist 時 Word 會把算式撐到整行寬，前後的文字被擠到別行；它的對齊記號 & 在 LibreOffice 會印出來。 */
function wxMtable(n,ctx){
  const b=wxMtableBlocks(n,ctx),t=b.length>1?wxDelim('','',b):b[0];
  return wxLineAttr(n,'frame').length?`<m:borderBox>${wxE(t)}</m:borderBox>`:t;
}
/** 矩陣在直線的地方切成幾塊；沒有直線就只有一塊。Word 的矩陣不能畫直線，要用括號的分隔線（wxDelim）接起來。 */
function wxMtableBlocks(n,ctx){
  const cellsOf=r=>wxKids(r).filter(c=>wxName(c)==='mtd');
  const rows=wxKids(n).filter(r=>/^(mtr|mlabeledtr)$/.test(wxName(r))).map(cellsOf);
  const nc=Math.max(1,...rows.map(r=>r.length)),al=(n.getAttribute('columnalign')||'center').trim().split(/\s+/);
  const aligns=Array.from({length:nc},(_,i)=>/^(left|right)$/.test(al[Math.min(i,al.length-1)])?al[Math.min(i,al.length-1)]:'center');
  const cuts=[0,...wxLineAttr(n,'columnlines').map(i=>i+1).filter(i=>i<nc),nc];
  const gap=wxRowGapLines(n,rows.length);
  return cuts.slice(1).map((to,k)=>wxMatrixPart(rows,aligns,cuts[k],to,gap,ctx));
}
/** 換行寫成 \\[4pt] 時加寬的行距，換算成 Word 要多幾個「半行」（一行約 1.17em）。
 *  Word 的行距是整個矩陣共用一個值，只能是半行的倍數，所以取各列的平均；縮小行距（負值）Word 做不到，不處理。
 *  不用「固定行高」：遇到分數那種高的列，上下會疊在一起。
 *  MathJax 的 rowspacing 每列一個值，最後一列後面那個是沒有加寬的原本行距；整個表格只有一個值就是都沒有加寬。 */
function wxRowGapLines(n,nr){
  const g=(n.getAttribute('rowspacing')||'').trim().split(/\s+/).map(v=>parseFloat(v)/(/pt$/.test(v)?10:1));
  if(nr<2||g.length<nr||!g.every(isFinite))return 0;
  const extra=g.slice(0,nr-1).reduce((a,v)=>a+v-g[nr-1],0)/(nr-1);
  return Math.max(0,Math.round(extra/0.585));
}
/** 矩陣的行距：1、2 是 1.5 倍和兩倍行距，更寬的用「幾個半行」 */
function wxRowGapProps(gap){
  return gap<1?['','']:gap<3?[`<m:rSpRule m:val="${gap}"/>`,'']:['<m:rSpRule m:val="4"/>',`<m:rSp m:val="${gap+2}"/>`];
}
/** 矩陣的第 from 到 to-1 欄；gap＝行距要多幾個半行 */
function wxMatrixPart(rows,aligns,from,to,gap,ctx){
  const part=aligns.slice(from,to);
  // 靠右、靠左相鄰的兩欄（例如在等號對齊）要緊接著，欄距設 0，其他欄之間自己補空白
  const joined=i=>part[i-1]==='right'&&part[i]==='left',tight=part.some((a,i)=>i>0&&joined(i));
  const lead=(c,i)=>!tight||!i?'':!joined(i)?wxMR('\u2003',{nor:1},ctx):wxStartsWithRel(c)?wxMR('\u2005',{nor:1},ctx):'';
  const cell=(c,i)=>(c?lead(c,i)+wxSeq(wxKids(c),ctx):'')||wxMR('\u2009',{nor:1},ctx);   // 空的格子 Word 會畫出虛線方框，放一個細空白
  const row=r=>'<m:mr>'+part.map((_,i)=>wxE(cell(r[from+i],i))).join('')+'</m:mr>';
  const [rule,size]=wxRowGapProps(gap);
  return `<m:m><m:mPr>${rule}${tight?'<m:cGpRule m:val="3"/>':''}${size}${tight?'<m:cGp m:val="0"/>':''}<m:mcs>${part.map(a=>`<m:mc><m:mcPr><m:count m:val="1"/><m:mcJc m:val="${a}"/></m:mcPr></m:mc>`).join('')}</m:mcs></m:mPr>${rows.map(row).join('')}</m:m>`;
}
/** 括號；裡面有好幾塊時，中間用和括號一樣高的直線隔開 */
function wxDelim(b,e,parts){
  return `<m:d><m:dPr><m:begChr m:val="${wxEsc(b)}"/>${parts.length>1?'<m:sepChr m:val="|"/>':''}<m:endChr m:val="${wxEsc(e)}"/><m:grow m:val="1"/></m:dPr>${parts.map(wxE).join('')}</m:d>`;
}
/** 括號裡的內容：只有一個矩陣時，照它的直線切開，否則就是一塊 */
function wxDelimParts(k,ctx){
  return k.length===1&&wxName(k[0])==='mtable'&&!wxLineAttr(k[0],'frame').length?wxMtableBlocks(k[0],ctx):[wxSeq(k,ctx)];
}
/** MathML 的線（columnlines、rowlines、frame）：傳回有畫線的位置 */
function wxLineAttr(n,name){
  return (n.getAttribute(name)||'').trim().split(/\s+/).flatMap((v,i)=>v==='solid'||v==='dashed'?[i]:[]);
}
/** Word 的數學式排不出來、要整個改放圖片的算式：有橫線的矩陣或表格；有直線又有分數、根號的矩陣（直線兩邊的列高會不同，數字對不齊） */
function wxNeedsPicture(doc){
  return [...doc.getElementsByTagName('mtable')].some(t=>wxLineAttr(t,'rowlines').length>0
    ||wxLineAttr(t,'columnlines').length>0&&['mfrac','msqrt','mroot','mtable','munder','mover','munderover'].some(x=>t.getElementsByTagName(x).length>0));
}
function wxStartsWithRel(c){
  const mo=c.getElementsByTagName('mo')[0];
  return !!mo&&wxIsRel(mo)&&wxNodeText(c).trim().startsWith(wxNodeText(mo).trim());
}

// © math.epi
// 每種 MathML 元素一個轉換函式；參數 (元素, 子元素陣列, 轉換狀態, 元素名稱)，回傳 OMML 字串。
// 外層容器：直接依序轉換子節點
function wxCvSeq(n,k,ctx){
  return wxSeq(k.length?k:[],ctx);
}
// mstyle：只處理顏色，其餘照常
function wxCvStyle(n,k,ctx){
  const c=wxColorOf(n.getAttribute('mathcolor')||n.getAttribute('color'));
  return wxSeq(k,c?Object.assign({},ctx,{color:c}):ctx);
}
// mrow：左右都是括號的 INNER 群組當成括號（fence），其他依序轉
function wxCvRow(n,k,ctx){
  if(n.getAttribute('data-mjx-texclass')==='INNER'&&k.length>=2&&wxName(k[0])==='mo'&&wxName(k[k.length-1])==='mo')return wxFence(k,ctx);
  return wxSeq(k,ctx);
}
// 識別字：中文用一般字，多字母用正體，其餘照 mathvariant
function wxCvMi(n,k,ctx){
  const t=wxNodeText(n);if(!t)return '';
  if(WX_CJK.test(t))return wxMR(t,{nor:1},ctx);
  const mv=n.getAttribute('mathvariant');
  let o=mv&&WX_VARIANT[mv]?Object.assign({},WX_VARIANT[mv]):{};
  if(!mv&&t.length>1)o={sty:'p'};
  return wxMR(t,o,ctx);
}
// 數字：正體
function wxCvMn(n,k,ctx){
  return wxMR(wxNodeText(n),{sty:'p'},ctx);
}
// 運算符號：撇號換成 ′
function wxCvMo(n,k,ctx){
  let t=wxNodeText(n);if(!t)return '';
  if(t==="'")t='′';
  return wxMR(t,{sty:'p'},ctx);
}
// 文字：一般字
function wxCvMtext(n,k,ctx){
  const t=wxNodeText(n);if(!t)return '';
  return wxMR(t,{nor:1},ctx);
}
// 空白
function wxCvSpace(n,k,ctx){
  const c=wxSpace(n.getAttribute('width')||'0');return c?wxMR(c,{nor:1},ctx):'';
}
// 上標
function wxCvSup(n,k,ctx){
  return `<m:sSup>${wxE(wxConv(k[0],ctx))}<m:sup>${wxConv(k[1],ctx)}</m:sup></m:sSup>`;
}
// 下標
function wxCvSub(n,k,ctx){
  return `<m:sSub>${wxE(wxConv(k[0],ctx))}<m:sub>${wxConv(k[1],ctx)}</m:sub></m:sSub>`;
}
// 上下標
function wxCvSubSup(n,k,ctx){
  return `<m:sSubSup>${wxE(wxConv(k[0],ctx))}<m:sub>${wxConv(k[1],ctx)}</m:sub><m:sup>${wxConv(k[2],ctx)}</m:sup></m:sSubSup>`;
}
// 分數（linethickness=0 是無分數線）
function wxCvFrac(n,k,ctx){
  const nb=n.getAttribute('linethickness')==='0';
  return `<m:f><m:fPr><m:type m:val="${nb?'noBar':'bar'}"/></m:fPr><m:num>${wxConv(k[0],ctx)}</m:num><m:den>${wxConv(k[1],ctx)}</m:den></m:f>`;
}
// 平方根
function wxCvSqrt(n,k,ctx){
  return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>${wxE(wxSeq(k,ctx))}</m:rad>`;
}
// n 次方根
function wxCvRoot(n,k,ctx){
  return `<m:rad><m:radPr/><m:deg>${wxConv(k[1],ctx)}</m:deg>${wxE(wxConv(k[0],ctx))}</m:rad>`;
}
// 上方／下方符號：橫線、向量箭頭、重音；其餘當成上下限
function wxCvOverUnder(n,k,ctx,nm){
  const over=nm==='mover',base=k[0],lim=k[1];
  let lm=lim;while(lm&&wxName(lm)==='mrow'&&wxKids(lm).length===1)lm=wxKids(lm)[0];
  if(lm&&wxName(lm)==='mo'){
    const c=wxNodeText(lm).trim();
    if(WX_OVERBAR.has(c))return `<m:bar><m:barPr><m:pos m:val="${over?'top':'bot'}"/></m:barPr>${wxE(wxConv(base,ctx))}</m:bar>`;
    if(over&&'→⇀↔←↼⟶⟵'.includes(c)&&wxNodeText(base).replace(/\s/g,'').length>1)return `<m:groupChr><m:groupChrPr><m:chr m:val="${wxEsc(c)}"/><m:pos m:val="top"/><m:vertJc m:val="bot"/></m:groupChrPr>${wxE(wxConv(base,ctx))}</m:groupChr>`;
    if(over)return `<m:acc><m:accPr><m:chr m:val="${wxEsc(WX_ACC[c]||c)}"/></m:accPr>${wxE(wxConv(base,ctx))}</m:acc>`;
  }
  return over?`<m:limUpp>${wxE(wxConv(base,ctx))}<m:lim>${wxConv(lim,ctx)}</m:lim></m:limUpp>`:`<m:limLow>${wxE(wxConv(base,ctx))}<m:lim>${wxConv(lim,ctx)}</m:lim></m:limLow>`;
}
// 上下限同時有
function wxCvUnderOver(n,k,ctx){
  return `<m:limUpp>${wxE(`<m:limLow>${wxE(wxConv(k[0],ctx))}<m:lim>${wxConv(k[1],ctx)}</m:lim></m:limLow>`)}<m:lim>${wxConv(k[2],ctx)}</m:lim></m:limUpp>`;
}
// 表格（矩陣、對齊方程式）
function wxCvTable(n,k,ctx){
  return wxMtable(n,ctx);
}
// 隱形（佔位不顯示）
function wxCvPhantom(n,k,ctx){
  return `<m:phant><m:phantPr><m:show m:val="0"/></m:phantPr>${wxE(wxSeq(k,ctx))}</m:phant>`;
}
// 框線、刪除線
function wxCvEnclose(n,k,ctx){
  const nt=(n.getAttribute('notation')||'box').split(/\s+/);
  const strike=nt.some(x=>/strike/.test(x)),sides=['top','bottom','left','right'];
  if(nt.every(x=>x==='left'||x==='right'))return wxDelim(nt.includes('left')?'|':'',nt.includes('right')?'|':'',wxDelimParts(k,ctx));   // 左右邊線
  if(nt.every(x=>sides.includes(x)))return `<m:borderBox><m:borderBoxPr>${[['Top','top'],['Bot','bottom'],['Left','left'],['Right','right']].map(([k,s])=>nt.includes(s)?'':`<m:hide${k} m:val="1"/>`).join('')}</m:borderBoxPr>${wxE(wxSeq(k,ctx))}</m:borderBox>`;   // 只畫其中幾邊
  const pr=strike?`<m:hideTop m:val="1"/><m:hideBot m:val="1"/><m:hideLeft m:val="1"/><m:hideRight m:val="1"/>${nt.includes('updiagonalstrike')?'<m:strikeBLTR m:val="1"/>':''}${nt.includes('downdiagonalstrike')?'<m:strikeTLBR m:val="1"/>':''}${nt.includes('horizontalstrike')?'<m:strikeH m:val="1"/>':''}${nt.includes('verticalstrike')?'<m:strikeV m:val="1"/>':''}`:'';
  return `<m:borderBox><m:borderBoxPr>${pr}</m:borderBoxPr>${wxE(wxSeq(k,ctx))}</m:borderBox>`;
}
// 沒有對應的元素：有子節點就依序轉，否則當文字
function wxCvOther(n,k,ctx){
  return k.length?wxSeq(k,ctx):wxMR(wxNodeText(n),{},ctx);
}
// 元素名稱 → 轉換函式的對照表。要支援新的 MathML 元素：寫一個 wxCvXxx，加進這張表。
const WX_CONV=Object.assign(Object.create(null),{
  math:wxCvSeq,
  semantics:wxCvSeq,
  mpadded:wxCvSeq,
  mstyle:wxCvStyle,
  mrow:wxCvRow,
  mi:wxCvMi,
  mn:wxCvMn,
  mo:wxCvMo,
  mtext:wxCvMtext,
  mspace:wxCvSpace,
  msup:wxCvSup,
  msub:wxCvSub,
  msubsup:wxCvSubSup,
  mfrac:wxCvFrac,
  msqrt:wxCvSqrt,
  mroot:wxCvRoot,
  mover:wxCvOverUnder,
  munder:wxCvOverUnder,
  munderover:wxCvUnderOver,
  mtable:wxCvTable,
  mphantom:wxCvPhantom,
  menclose:wxCvEnclose
});
function wxConv(n,ctx){
  const nm=wxName(n),k=wxKids(n);
  return (WX_CONV[nm]||wxCvOther)(n,k,ctx,nm);
}

function wxMmlToOmml(doc,ctx){
  const root=doc.documentElement;
  return wxConv(root,ctx||{});
}