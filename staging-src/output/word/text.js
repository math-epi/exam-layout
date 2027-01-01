/* ============================================================
 * 輸出｜Word（文字、段落與字型）
 * ------------------------------------------------------------
 * XML 跳脫、圈號、行距與字級狀態、段落屬性 wxPPr／wxP、文字屬性 wxRPr／wxRun、把一段 HTML 文字（含 $…$ 數學式）轉成 run 的 wxText。
 * Word 匯出的整體流程：預覽的 HTML → wxBuildDocx（package.js）→ wxBlocks／wxHeader…（flow.js、exam.js）→ 文字、圖、數學式（text.js、image.js、math.js）。
 * ============================================================ */

function wxEsc(s){return String(s==null?'':s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

function wxCircled(n){n=parseInt(n,10);if(n>=1&&n<=20)return String.fromCharCode(0x2460+n-1);if(n>=21&&n<=35)return String.fromCharCode(0x3251+n-21);if(n>=36&&n<=50)return String.fromCharCode(0x32B1+n-36);return '('+n+')';}

const WX_FONT_EA='Microsoft JhengHei';

let WX_SZ=22,WX_EM=220,WX_K=1,WX_FIXED=false;
const WX_LINE='3A5896';

function wxNum(v,d){const x=parseFloat(v);return isFinite(x)?x:(d==null?0:d);}

function wxStyleAttr(el,prop){const m=new RegExp('(?:^|;)\\s*'+prop+'\\s*:\\s*([^;]+)','i').exec(el.getAttribute&&el.getAttribute('style')||'');return m?m[1].trim():'';}

function wxPPr(o){
  o=o||{};let x='';
  if(o.keepNext)x+='<w:keepNext/>';
  if(o.keepLines)x+='<w:keepLines/>';
  if(o.pb)x+='<w:pageBreakBefore/>';
  if(o.border)x+=`<w:pBdr>${o.border}</w:pBdr>`;
  if(o.shd)x+=`<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>`;
  if(o.tabs)x+=`<w:tabs>${o.tabs}</w:tabs>`;
  const sp=[];
  if(o.before!=null)sp.push(`w:before="${Math.round(o.before)}"`);
  if(o.after!=null)sp.push(`w:after="${Math.round(o.after)}"`);
  if(o.line!=null){
    // 內文行距：Word 的「1.5 倍行高」以字型自身行高為底（微軟正黑約 1.3em），會比預覽大很多；
    // 改成「最小行高」＝預覽的 1.1667em×倍率，算式高的行仍會自動撐開。表格內的緊湊行（<300）維持原樣。
    if(!o.rule&&o.line>=300)sp.push(`w:line="${Math.round(o.line/240*1.1667*WX_SZ*10)}" w:lineRule="atLeast"`);
    else sp.push(`w:line="${Math.round(o.line)}" w:lineRule="${o.rule||'auto'}"`);
  }
  if(sp.length)x+=`<w:spacing ${sp.join(' ')}/>`;
  if(o.left!=null||o.hanging!=null||o.first!=null||o.right!=null){
    x+=`<w:ind w:left="${Math.round(o.left||0)}"${o.right?` w:right="${Math.round(o.right)}"`:''}${o.hanging?` w:hanging="${Math.round(o.hanging)}"`:''}${o.first?` w:firstLine="${Math.round(o.first)}"`:''}/>`;
  }
  if(o.jc)x+=`<w:jc w:val="${o.jc}"/>`;
  return x;
}

function wxP(runs,o,ctx){
  o=Object.assign({},o||{});
  if(ctx&&ctx.pbNext){o.pb=true;ctx.pbNext=false;}
  let r=runs||'';
  if(ctx&&ctx.pendingFig&&!o.noFig){r=ctx.pendingFig+r;ctx.pendingFig=null;}
  return `<w:p><w:pPr>${wxPPr(o)}</w:pPr>${r}</w:p>`;
}

// © math.epi
function wxRPr(st){
  let x='';
  if(st.b)x+='<w:b/><w:bCs/>';
  if(st.i)x+='<w:i/><w:iCs/>';
  if(st.strike)x+='<w:strike/>';
  if(st.color)x+=`<w:color w:val="${st.color}"/>`;
  if(st.sz)x+=`<w:sz w:val="${st.sz}"/><w:szCs w:val="${st.sz}"/>`;
  if(st.u)x+=`<w:u w:val="${st.u}"/>`;
  if(st.box)x+='<w:bdr w:val="single" w:sz="4" w:space="0" w:color="auto"/>';
  if(st.em)x+='<w:em w:val="dot"/>';
  return x;
}

function wxRun(t,st){
  if(t==='')return '';
  const rp=wxRPr(st||{});
  return `<w:r>${rp?'<w:rPr>'+rp+'</w:rPr>':''}<w:t xml:space="preserve">${wxEsc(t)}</w:t></w:r>`;
}
// Word 欄位（頁碼、總頁數…）：shown 是 Word 更新欄位以前先顯示的字
function wxField(code,shown,st){
  const rp=wxRPr(st||{}),run=x=>`<w:r>${rp?'<w:rPr>'+rp+'</w:rPr>':''}${x}</w:r>`,mark=t=>run(`<w:fldChar w:fldCharType="${t}"/>`);
  return mark('begin')+run(`<w:instrText xml:space="preserve"> ${code} </w:instrText>`)+mark('separate')+wxRun(shown,st)+mark('end');
}
// 版頭的總頁數：和 PDF 一樣只算題目卷。後面附答案卷時，改抓題目卷最後一段（書籤）所在的頁碼
const WX_QEND='examqlast';
function wxPageTotal(shown,st,ctx){return wxField(ctx.hasSheet?`PAGEREF ${WX_QEND}`:'NUMPAGES',shown,st);}
// 在題目卷的最後一段加上書籤（blocks 是答案卷之前已經轉好的內容）
function wxMarkQuestionEnd(blocks){
  for(let i=blocks.length-1;i>=0;i--){
    const at=blocks[i].lastIndexOf('</w:p>');
    if(at<0)continue;
    blocks[i]=blocks[i].slice(0,at)+`<w:bookmarkStart w:id="0" w:name="${WX_QEND}"/><w:bookmarkEnd w:id="0"/>`+blocks[i].slice(at);
    return;
  }
}
const WX_TAB='<w:r><w:tab/></w:r>';

function wxStyleFor(el,st){
  const s=Object.assign({},st),tag=el.tagName.toLowerCase(),c=el.classList;
  if(tag==='b'||tag==='strong')s.b=true;
  if(tag==='i'||tag==='em')s.i=true;
  if(tag==='u')s.u='single';
  if(c.contains('fu'))s.u='single';
  if(c.contains('fd'))s.u='double';
  if(c.contains('fw'))s.u='wave';
  if(c.contains('fe'))s.em=true;
  if(c.contains('fb'))s.box=true;
  for(const [k,hex] of TX_COL)if(c.contains('cf'+k))s.color=hex;
  for(const k of c){const m=/^z([ud])(\d)$/.exec(k);if(m){const f=(m[1]==='u'?SZ_UP:SZ_DN)[+m[2]-1];if(f)s.sz=Math.max(12,Math.round((s.sz||WX_SZ)*f));}}
  const col=wxColorOf(wxStyleAttr(el,'color'));if(col)s.color=col;
  const fw=wxStyleAttr(el,'font-weight');if(/^(bold|[6-9]00)$/.test(fw))s.b=true;
  if(/italic/.test(wxStyleAttr(el,'font-style')))s.i=true;
  if(/underline/.test(wxStyleAttr(el,'text-decoration')))s.u='single';
  const fs=wxStyleAttr(el,'font-size');if(/em$/.test(fs))s.sz=Math.max(12,Math.round((s.sz||WX_SZ)*wxNum(fs)));
  return s;
}
const WX_BLOCK_TAGS=new Set(['div','table','p','ul','ol','li','h1','h2','h3','h4','h5','h6','tr','tbody','thead']);

function wxIsBlock(el){
  const t=el.tagName.toLowerCase(),c=el.classList;
  if(c.contains('cardsw')||c.contains('ol')||c.contains('ot')||c.contains('slm')||c.contains('n')||c.contains('pslb')||c.contains('qz-bl')||c.contains('qz-let')||c.contains('as-u')||c.contains('ofig')||c.contains('opfx'))return false;
  if(t==='span'&&/display\s*:\s*(flex|block|grid)/.test(wxStyleAttr(el,'display'))&&!c.contains('qz-par'))return false;
  return WX_BLOCK_TAGS.has(t);
}

/** 數學式的底線和外框：Word 的文字底線、文字框線對數學式沒有作用，改用數學式自己的橫線和方框（波浪線只能畫成直線） */
function wxMathFmt(om,st){
  const bar=x=>`<m:bar><m:barPr><m:pos m:val="bot"/></m:barPr>${wxE(x)}</m:bar>`;
  const long=om.replace(/<[^>]*>/g,'').length>30;   // 放進橫線或方框的算式 Word 不會換行，太長會超出版面，寧可不畫
  if(st.u&&!long)om=st.u==='double'?bar(bar(om)):bar(om);
  return st.box&&!long?`<m:borderBox>${wxE(om)}</m:borderBox>`:om;
}
/** 外框裡同時有文字和數學式：整段放進一個數學式方框，框才不會斷開。太長、或有圖和空格時傳回 null，改成各框各的 */
function wxFrameMath(box,st,ctx){
  if(box.textContent.replace(WX_MATH_RE,'').length>30)return null;
  let hasMath=false;
  const walk=(n,s)=>{
    if(n.nodeType!==3){
      if(n.nodeType!==1||!/^(b|i|u|span)$/i.test(n.tagName)||!n.firstChild||n.classList.contains('slm'))throw 0;
      const t=wxStyleFor(n,s);return [...n.childNodes].map(x=>walk(x,t)).join('');
    }
    const v=n.nodeValue.replace(/\u200b/g,'');let out='',last=0,m;WX_MATH_RE.lastIndex=0;
    const text=t=>{if(t)out+=wxMathFmt(wxMR(t,{nor:1},s),s);};
    while((m=WX_MATH_RE.exec(v))){
      const doc=ctx.mml.get('I'+m[1]);if(m[1]==null||!doc||ctx.mathPics.get('I'+m[1]))throw 0;
      text(v.slice(last,m.index));out+=wxMathFmt(wxMmlToOmml(doc,s),s);hasMath=true;last=m.index+m[0].length;
    }
    text(v.slice(last));return out;
  };
  try{
    const s=Object.assign(wxStyleFor(box,st),{box:false}),om=[...box.childNodes].map(n=>walk(n,s)).join('');
    return hasMath?`<m:oMath>${wxMathFmt(om,{box:true})}</m:oMath>`:null;
  }catch(e){if(e)throw e;return null;}
}
const WX_MATH_RE=/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;

function wxText(s,st,P,ctx){
  s=String(s);let last=0,m;WX_MATH_RE.lastIndex=0;
  const plain=t=>{if(!t)return;t=t.replace(/​/g,'').replace(/ /g,' ');if(t)P.runs+=wxRun(t,st);};
  while((m=WX_MATH_RE.exec(s))){
    plain(s.slice(last,m.index));
    const disp=m[1]==null,tex=disp?m[2]:m[1];
    const key=(disp?'D':'I')+tex,doc=ctx.mml.get(key),pic=ctx.mathPics.get(key);
    if(pic&&disp){wxFlush(P,ctx);P.out.push(wxP(wxMathPicRun(pic,st,P.width,ctx),{before:60,after:60,left:P.left,line:ctx.line,jc:'center'},ctx));P.first=false;}
    else if(pic)P.runs+=wxMathPicRun(pic,st,P.width,ctx);
    else if(doc){
      const om=wxMathFmt(wxMmlToOmml(doc,{color:st.color,sz:st.sz,b:st.b}),st);
      if(disp){wxFlush(P,ctx);P.out.push(wxP(`<m:oMathPara><m:oMath>${om}</m:oMath></m:oMathPara>`,{before:60,after:60,left:P.left,line:ctx.line,jc:'center'},ctx));P.first=false;}
      else P.runs+=`<m:oMath>${om}</m:oMath>`;
    }else plain(tex);
    last=m.index+m[0].length;
  }
  plain(s.slice(last));
}

function wxCollectMath(root){
  const set=new Map();const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while((n=w.nextNode())){const s=n.nodeValue;WX_MATH_RE.lastIndex=0;let m;while((m=WX_MATH_RE.exec(s))){const disp=m[1]==null,tex=disp?m[2]:m[1];set.set((disp?'D':'I')+tex,[tex,disp]);}}
  return set;
}