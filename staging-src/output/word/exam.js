/* ============================================================
 * 輸出｜Word（考卷結構）
 * ------------------------------------------------------------
 * 版頭、試卷提醒、大題、題目（選項、圖、解答、計算題）與答案卡的列／格，每個函式對應預覽裡的一種區塊。
 * Word 匯出的整體流程：預覽的 HTML → wxBuildDocx（package.js）→ wxBlocks／wxHeader…（flow.js、exam.js）→ 文字、圖、數學式（text.js、image.js、math.js）。
 * ============================================================ */

function wxNotice(el,st,ctx,opt){
  const out=[];
  const kids=[...el.querySelectorAll('.pvn-in,.pvn-figs')].filter(k=>!k.matches('.free>.pvn-in'));   // 拖動過的段落由圖那一塊連文字一起輸出
  const src=kids.length?kids:[el];
  src.forEach(k=>{
    if(k.classList.contains('free')){out.push(...wxNoteFree(k.parentElement,st,ctx,opt));return;}
    if(k.classList.contains('pvn-figs')){out.push(...wxNoteFigs(k,st,ctx,opt));return;}
    out.push(...wxNoteText(k,st,ctx,opt));
  });
  return out;
}
// 一段提醒的文字；right＝右邊留白
function wxNoteText(k,st,ctx,opt,right){
  const al=wxStyleAttr(k,'text-align')||wxStyleAttr(k.parentElement,'text-align');
  [...k.children].forEach(d=>{if(d.tagName==='DIV')d.style.textAlign=al;});   // 每一行自成一段，對齊要寫在行上
  const pp={jc:al==='center'?'center':al==='right'?'right':null,before:40,after:40,line:ctx.line};
  if(right)pp.right=right;
  return wxFlow(k,wxStyleFor(k,st),ctx,{left:opt.left,width:opt.width},pp,null);
}
// 提醒裡的圖和表格（header/notefig.js）：一列圖是一段，圖和圖之間空一格；表格自己一列
function wxNoteFigs(el,st,ctx,opt){
  const al=wxStyleAttr(el.closest('.pvn'),'text-align'),jc=al==='center'||al==='right'?al:'left';
  return [...el.children].flatMap(row=>{
    const tb=row.querySelector('table');
    if(tb)return wxHtmlTable(tb,st,ctx,{left:0,width:opt.width}).map((x,i)=>i?x:x.replace(/<w:tblInd [^>]*\/>/,'').replace(/(<w:tblW [^>]*\/>)/,`$1<w:jc w:val="${jc}"/>`));
    const runs=[...row.querySelectorAll('img')].filter(im=>ctx.imgs.get(im)).map(im=>wxImgRun(im,ctx,false,opt.width)).join(wxRun(' ',st));
    return runs?[wxP(runs,{before:60,after:60,jc:jc==='left'?null:jc,left:opt.left||0},ctx)]:[];
  });
}
// 拖動過位置的提醒（header/notemove.js）：圖和表格浮在這一段上面，最後一段的段後距離補到最低的圖底
function wxNoteFree(base,st,ctx,opt){
  const W=opt.width,pct=(e,p)=>wxNum(wxStyleAttr(e,p))/100*W||0,tx=base.querySelector('.pvn-in');
  const l=tx?pct(tx,'margin-left'):0,r=tx?pct(tx,'margin-right'):0;
  const text=tx?wxNoteText(tx,st,ctx,{left:(opt.left||0)+l,width:W-l-r},r):[];
  let bottom=0,runs='',tables='';
  base.querySelectorAll('.figit').forEach(it=>{
    const x=Math.round((opt.left||0)+pct(it,'margin-left')),y=Math.round(wxNum(wxStyleAttr(it,'margin-top'))*WX_EM),tb=it.querySelector('table'),im=it.querySelector('img');
    if(tb){
      const own=wxHtmlTable(tb,st,ctx,{left:0,width:Math.min(W,(parseFloat(it.dataset.tw)||1)*W*1.3)})[0]||'';
      tables+=own.replace('<w:tblPr>',`<w:tblPr><w:tblpPr w:leftFromText="60" w:rightFromText="60" w:vertAnchor="text" w:horzAnchor="margin" w:tblpX="${Math.max(1,x)}" w:tblpY="${Math.max(1,y)}"/>`).replace(/<w:tblInd [^>]*\/>/,'');
      bottom=Math.max(bottom,y+(tb.rows.length*2.3+.6)*WX_EM);
    }else if(im&&ctx.imgs.get(im)){
      const info=ctx.imgs.get(im),[cx,cy]=wxImgSize(im,info,ctx,pct(it,'width')||W);
      runs+=wxFloatAt(wxDrawing(info,cx,cy,true,ctx),wxEmu(x),wxEmu(y));bottom=Math.max(bottom,y+cy/635);
    }
  });
  if(!text.length)return [tables+wxP(runs,{before:0,after:bottom,line:20,rule:'exact'},ctx)];
  const k=wxNum(wxStyleAttr(tx,'font-size'),1)||1,line=Math.max(ctx.line/240*1.1667,k*1.3)*WX_EM;
  const used=[...tx.children].reduce((a,d)=>a+Math.max(1,Math.ceil(wxEstW(d)*k*WX_EM/(W-l-r)))*line+80,0);
  text[0]=tables+text[0].replace('</w:pPr>','</w:pPr>'+runs);
  if(bottom>used){const n=text.length-1,i=text[n].lastIndexOf('w:after="');text[n]=text[n].slice(0,i)+text[n].slice(i).replace(/w:after="\d+"/,`w:after="${Math.round(bottom-used+40)}"`);}
  return text;
}
// 靠右文繞圖的圖改成指定位置、浮在文字上（EMU，從版面左邊和這一段頂端算起）
function wxFloatAt(run,x,y){
  return run.replace('<wp:align>right</wp:align>',`<wp:posOffset>${x}</wp:posOffset>`).replace('<wp:positionV relativeFrom="paragraph"><wp:posOffset>0<',`<wp:positionV relativeFrom="paragraph"><wp:posOffset>${y}<`).replace('<wp:wrapSquare wrapText="left"/>','<wp:wrapNone/>').replace('allowOverlap="0"','allowOverlap="1"');
}

// © math.epi
// 版頭有兩種：有分欄列的（.r／.cr）畫成表格；其他依序輸出每個子元素。
function wxHeader(el,st,ctx,opt){
  const rowsEl=[...el.children].filter(x=>x.classList.contains('r')||x.classList.contains('cr'));
  if(rowsEl.length&&!el.classList.contains('solo'))return wxHeaderGrid(el,rowsEl,st,ctx,opt);
  return wxHeaderStack(el,st,ctx,opt);
}
const WX_HD_TIGHT={before:20,after:20,line:260};
// 格狀版頭：每一列一排儲存格，後面留一小段空白
function wxHeaderGrid(el,rowsEl,st,ctx,opt){
  const W=opt.width;
  const rows=rowsEl.map(r=>wxHeaderRow(r,st,ctx,W));
  const solo=el.classList.contains('cust');
  return [wxTable(rows,{width:W,left:opt.left||0,borders:!solo,sz:8,color:WX_LINE,padV:40,padH:100}),wxP('',{before:0,after:60,line:100,rule:'exact'},ctx)];
}
// 一列：先算每格寬度（比例），再逐格轉成段落
function wxHeaderRow(r,st,ctx,W){
  const cells=[...r.children].filter(x=>x.nodeType===1);
  const fixed=cells.map(wxHeaderCellFraction);
  const used=fixed.reduce((a,v)=>a+(v||0),0),free=fixed.filter(v=>v==null).length;
  let x=0;
  return {cells:cells.map((cl,i)=>{
    const w=fixed[i]!=null?fixed[i]:Math.max(0.05,(1-used)/Math.max(1,free));
    const x0=x;x=Math.min(1,x+w);if(i===cells.length-1)x=1;
    const isT=cl.classList.contains('t');
    const s2=isT?Object.assign({},st,{b:true,sz:Math.round(WX_SZ*1.41)}):Object.assign({},st,{sz:Math.round(WX_SZ*1.04)});
    const pp=Object.assign({},WX_HD_TIGHT,{jc:isT?'center':(cl.classList.contains('pgc')?'center':null)});
    return {x0,x1:x,vAlign:'center',paras:wxFlow(cl,s2,ctx,{left:0,width:w*W},pp,pp)};
  })};
}
// 儲存格指定的寬度比例（flex 或 width 百分比）；沒指定回傳 null
function wxHeaderCellFraction(cl){
  const m=/flex\s*:\s*0\s+0\s+([\d.]+)%/.exec(cl.getAttribute('style')||'');
  const w=/width\s*:\s*([\d.]+)%/.exec(cl.getAttribute('style')||'');
  return m?parseFloat(m[1])/100:w?parseFloat(w[1])/100:null;
}
// 堆疊版頭：依序處理每個子節點；全部都沒輸出時整段當一般段落
function wxHeaderStack(el,st,ctx,opt){
  const out=[];
  [...el.childNodes].forEach(ch=>out.push(...wxHeaderChild(ch,st,ctx,opt)));
  if(!out.length)out.push(...wxFlow(el,st,ctx,opt,{before:0,after:0,line:ctx.line},null));
  return out;
}
// 版頭的一個子節點：文字、標題、「標題＋姓名同列」、姓名列，或其他區塊
function wxHeaderChild(ch,st,ctx,opt){
  if(ch.nodeType===3){return ch.nodeValue.trim()?wxFlow({childNodes:[ch]},st,ctx,opt,{before:0,after:0,line:ctx.line},null):[];}
  if(ch.nodeType!==1)return [];
  const cc=ch.classList;
  if(cc.contains('t')||cc.contains('qz-t')||cc.contains('ex2-t'))return wxFlow(ch,Object.assign({},st,{b:true,sz:Math.round(WX_SZ*(cc.contains('t')?1.41:1.3))}),ctx,opt,{jc:'center',before:60,after:60,line:ctx.line},null);
  if(cc.contains('idsame')){const r=wxHeaderIdSame(ch,st,ctx,opt);if(r)return r;}
  if(cc.contains('nm')||cc.contains('qz-n')){const al=wxStyleAttr(ch,'text-align');return wxFlow(ch,st,ctx,opt,{jc:al==='center'?'center':al==='left'?'left':'right',before:60,after:60,line:ctx.line},null);}
  return wxBlock(ch,st,ctx,opt);
}
// 標題與姓名同一列：左邊標題置中，右邊姓名靠右，姓名欄寬依字數估算；缺標題或姓名時回傳 null
function wxHeaderIdSame(ch,st,ctx,opt){
  const t=ch.querySelector('.t,.qz-t,.ex2-t'),n=ch.querySelector('.nm,.qz-n');
  if(!(t&&n))return null;
  const em=(n.textContent||'').length+[...n.querySelectorAll('.qz-u')].reduce((a,u)=>a+wxNum(wxStyleAttr(u,'width')),0)+(n.querySelectorAll('.qz-u').length?2:0);
  const f=Math.min(.5,Math.max(.2,(em+1)*WX_EM/Math.max(1,opt.width||ctx.W)));
  const ts=Object.assign({},st,{b:true,sz:Math.round(WX_SZ*(t.classList.contains('t')?1.41:1.3))});
  const w1=(1-f)*(opt.width||ctx.W),w2=f*(opt.width||ctx.W);
  return [wxTable([{cells:[
    {x0:0,x1:1-f,vAlign:'center',paras:wxFlow(t,ts,ctx,{left:0,width:w1},Object.assign({jc:'center'},WX_HD_TIGHT),Object.assign({jc:'center'},WX_HD_TIGHT))},
    {x0:1-f,x1:1,vAlign:'center',paras:wxFlow(n,st,ctx,{left:0,width:w2},Object.assign({jc:'right'},WX_HD_TIGHT),Object.assign({jc:'right'},WX_HD_TIGHT))}]}],
    {width:opt.width||ctx.W,left:opt.left||0,borders:false,sz:8,color:WX_LINE,padV:20,padH:40}),wxP('',{before:0,after:40,line:100,rule:'exact'},ctx)];
}

function wxSec(el,st,ctx,opt){
  const mt=wxNum(wxStyleAttr(el,'margin-top'),0.75)*WX_EM,mb=wxNum(wxStyleAttr(el,'margin-bottom'),0.55)*WX_EM;
  const P=wxNewP({before:mt,after:mb,line:ctx.line,keepNext:true,left:(opt.left||0)+420,hanging:420,tabs:`<w:tab w:val="left" w:pos="${(opt.left||0)+420}"/>`},{left:(opt.left||0)+420,line:ctx.line},(opt.left||0)+420,opt.width);
  const kids=[...el.childNodes],n=el.querySelector(':scope>.n');
  if(n){wxInline(n,st,P,ctx);P.runs+=WX_TAB;}
  const box=el.querySelector(':scope>.sdbox');
  kids.forEach(ch=>{if(ch!==n&&ch!==box)wxInline(ch,st,P,ctx);});
  wxFlush(P,ctx,true);

  if(box){
    const side=k=>`<w:${k} w:val="single" w:sz="6" w:space="4" w:color="000000"/>`;
    const rows=[...box.children],allItems=rows.every(r=>r.querySelector(':scope>.lb')),hang=allItems?360:0;
    // Word 的段落框線畫在文字外面 4pt：靠左時文字對齊大題編號、外框自然凸出；縮排時要扣掉凸出的部分
    const flush=box.classList.contains('flush'),x=(opt.left||0)+(flush?0:520),r0=flush?0:100;
    rows.forEach((r,i)=>{
      const B=wxNewP({before:0,after:i===rows.length-1?mb:0,line:ctx.line,keepNext:true,left:x+hang,hanging:hang,tabs:hang?`<w:tab w:val="left" w:pos="${x+hang}"/>`:'',right:r0,border:['top','left','bottom','right'].map(side).join('')},null,x,opt.width-(flush?0:620));
      const lb=r.querySelector(':scope>.lb');
      if(lb){wxInline(lb,st,B,ctx);B.runs+=hang?WX_TAB:wxRun(' ',st);}
      wxInline(r.querySelector(':scope>.tx'),st,B,ctx);
      wxFlush(B,ctx,true);P.out.push(...B.out);
    });
  }
  return P.out;
}

// 每題的換頁意圖轉成 Word 的「段落不分頁／與下段同頁」：keep＝整題不拆頁，withNext＝最後一段也和下一題連著
function qById(id){for(const s of S.sections){const q=s.qs.find(x=>String(x.id)===String(id));if(q)return q;}return null;}
function wxKeepMarks(out,q){
  if(!q||(q.keep!=='yes'&&!q.withNext))return out;
  const j=out.join('\u0001'),n=(j.match(/<w:p><w:pPr>/g)||[]).length;let c=0;
  const r=j.replace(/<w:p><w:pPr>(<w:keepNext\/>)?(<w:keepLines\/>)?/g,(m,kn,kl)=>{
    c++;const last=c===n,wantNext=q.keep==='yes'?(!last||!!q.withNext):(last&&!!q.withNext);
    return '<w:p><w:pPr>'+((kn||wantNext)?'<w:keepNext/>':'')+((kl||q.keep==='yes')?'<w:keepLines/>':'');
  });
  return r.split('\u0001');
}
// 題前／題後空白：Word 用固定高度的空段落表示（只支援加大；負值在 Word 忽略）
function wxGapMarks(out,q,ctx){
  if(!gapOK(q))return out;
  const gb=gapOf(q,'gapB'),ga=gapOf(q,'gapA'),rl=q.rule==='solid'||q.rule==='dashed';if(gb<=0&&ga<=0&&!rl)return out;
  const sp=pt=>wxP('',{before:0,after:0,line:Math.round(pt*20),rule:'exact'},ctx);
  const ln=rl?[wxP('',{before:0,after:0,line:80,rule:'exact',border:`<w:bottom w:val="${q.rule==='dashed'?'dashed':'single'}" w:sz="4" w:space="1" w:color="333333"/>`},ctx),sp(6)]:[];
  return [...(gb>0?[sp(gb)]:[]),...out,...(ga>0?[sp(ga)]:[]),...ln];
}
function wxQuestion(el,st,ctx,opt){
  const l=parseFloat(el.dataset&&el.dataset.ls);
  const pqid=el.dataset&&el.dataset.pq,q=pqid?qById(pqid):null;
  const fin=o=>wxGapMarks(wxKeepMarks(o,q),q,ctx);
  if(!(l>0))return fin(wxQuestion0(el,st,ctx,opt));
  const old=ctx.line;ctx.line=Math.max(240,Math.round(240*l));
  try{return fin(wxQuestion0(el,st,ctx,opt));}finally{ctx.line=old;}
}
// 圖放在題目旁（靠右或靠左、非絕對定位）：題目與圖併成「左右兩欄」的無框表格，Word 內才不會把圖掉到選項下面
// 一題：有「圖在題旁」就左右分欄（文字一欄、圖一欄），否則直接輸出段落
function wxQuestion0(el,st,ctx,opt){
  const fb=!ctx.skipFig&&el.querySelector(':scope>.figbox:not(.figl)');
  if(fb&&(fb.querySelector('img')||fb.querySelector('table')||fb.querySelector('.figgrp'))&&!(opt.left>0&&opt.left>=ctx.W*0.4))return wxQuestionBesideFig(el,fb,st,ctx,opt);
  return wxQuestionPlain(el,st,ctx,opt);
}
// 圖在題旁：兩欄表格。欄寬依圖寬估（佔整行 20%～50%）；圖在題幹前就放左邊。
function wxQuestionBesideFig(el,fb,st,ctx,opt){
  const W=Math.round(opt.width||ctx.W),bw=fb.querySelector('.figgrp')?[...fb.querySelector('.figgrp').children].reduce((a,it)=>a+wxNum(it.dataset.w,26)/100*ctx.W,0):wxNum(wxStyleAttr(fb,'width'),26)/100*ctx.W;
  const fw=Math.round(Math.min(Math.max(bw+240,W*0.2),W*0.5)),lw=W-fw;
  const b0=el.querySelector(':scope>.b'),figFirst=b0&&(fb.compareDocumentPosition(b0)&Node.DOCUMENT_POSITION_FOLLOWING);
  ctx.skipFig=fb;let left,right;
  try{left=wxQuestion0(el,st,ctx,{left:0,width:lw-160});}finally{ctx.skipFig=null;}
  right=wxFig(fb,st,ctx,{left:0,width:fw-160});
  const cell=(x0,x1,paras)=>({x0,x1,vAlign:'top',paras});
  const cells=figFirst?[cell(0,fw/W,right),cell(fw/W,1,left)]:[cell(0,lw/W,left),cell(lw/W,1,right)];
  return [wxTable([{cells}],{width:W,left:opt.left||0,borders:false}),wxP('',{before:0,after:0,line:120,rule:'exact'},ctx)];
}
// 一般題目：答案（讀卡填空時的紅字）＋題號＋題幹，接著補上其他位置的圖，最後把題後空白加在最後一段
function wxQuestionPlain(el,st,ctx,opt){
  const n=el.querySelector(':scope>.n'),a=el.querySelector(':scope>.a'),par=el.querySelector(':scope>.qz-par'),b=el.querySelector(':scope>.b');
  const g=el.classList.contains('g');
  const ans=a?a.textContent.trim():'';
  const hang=g?0:(a?ctx.hangA:560);
  const left=(opt.left||0)+hang;
  const mb=wxNum(wxStyleAttr(el,'margin-bottom'),0.35)*WX_EM;
  const tabs=`<w:tab w:val="left" w:pos="${left}"/>`;
  const jc=b?(b.classList.contains('al-j')?'both':b.classList.contains('al-r')?'right':null):null;
  const first={before:0,after:0,line:ctx.line,left,hanging:hang,tabs,jc};
  const rest={before:0,after:0,line:ctx.line,left,jc};
  const P=wxNewP(first,rest,left,opt.width-hang);
  P.imgW=opt.width-hang;
  if(a)P.runs+=wxRun(ans+' ',Object.assign({},st,{color:wxColorOf(wxStyleAttr(a,'color'))||'B01E2E'}));
  if(n){wxInline(n,st,P,ctx);P.runs+=WX_TAB;}
  const lead=P.runs;
  if(par)wxInline(par,st,P,ctx);
  const q=el.dataset&&el.dataset.pq?qById(el.dataset.pq):null;
  if(b)[...b.childNodes].forEach(ch=>{wxInline(ch,st,P,ctx);if(ch.nodeType===1&&(!q||q.keep!=='no')&&(ch.matches('.opts,.figbox')||ch.querySelector('.opts')||(ch.querySelector('.figbox')&&!ch.matches('.psol,.dgwrap,.dgfig')&&!ch.querySelector('.psol'))))wxKeepTogether(P.out);});
  else[...el.childNodes].forEach(ch=>{if(ch!==n&&ch!==a&&ch!==par&&!(ch.nodeType===1&&ch.classList.contains('figbox')))wxInline(ch,st,P,ctx);});
  wxFlush(P,ctx,true);

  [...el.children].forEach(ch=>{if(ch.classList.contains('figbox')&&ch!==ctx.skipFig){P.out.push(...wxFig(ch,st,ctx,{left,width:opt.width-hang}));if(!el.querySelector('.psol')&&(!q||q.keep!=='no'))wxKeepTogether(P.out);}});

  wxKeepLead(P.out,lead);
  wxAddBottomGap(P.out,mb,ctx);
  return P.out;
}
// 題幹一開始就是表格或圖時，題號自成一段：一定要和下一段同頁
function wxKeepLead(out,lead){
  if(lead&&out.length>1&&out[0].endsWith(lead+'</w:p>')&&!/^<w:p><w:pPr><w:keepNext/.test(out[0]))out[0]=out[0].replace('<w:p><w:pPr>','<w:p><w:pPr><w:keepNext/>');
}
// 題幹和選項、圖同頁（和 PDF 一樣，單選、多選不拆頁）：目前為止的段落，除了最後一段都設「與下段同頁」
const WX_KEEP_RE=/<w:p><w:pPr>(?:<w:keepNext\/>)?(?:<w:keepLines\/>)?/g,WX_KEEP='<w:p><w:pPr><w:keepNext/><w:keepLines/>';
const wxKeepNextAll=s=>s.replace(WX_KEEP_RE,WX_KEEP);
function wxKeepTogether(out){
  const s=out.join('\u0001'),last=s.lastIndexOf('<w:p><w:pPr>');
  const r=s.replace(WX_KEEP_RE,(m,at)=>at===last?m:WX_KEEP);
  out.splice(0,out.length,...r.split('\u0001'));
}
// 題後空白：最後一段本來 after=0 就改成 mb；最後不是一般段落（如表格）就補一個固定高度的空段
function wxAddBottomGap(out,mb,ctx){
  if(!out.length)return;
  const li=out.length-1,last=out[li];
  if(/^<w:p>/.test(last)&&last.includes('w:after="0"'))out[li]=last.replace('w:after="0"',`w:after="${Math.round(mb)}"`);
  else out.push(wxP('',{before:0,after:0,line:Math.max(20,Math.round(mb)),rule:'exact'},ctx));
}

function wxEstW(el){
  const t=(el.textContent||'').replace(/[​]/g,'');let w=0;
  for(const ch of t)w+=/[⺀-鿿＀-￯　-〿]/.test(ch)?1:0.5;
  return w;
}

// 選項區：先決定幾欄（版面指定的，或依最長選項自動挑 5～1 欄），一欄用縮排段落，多欄用無框表格
function wxOpts(el,st,ctx,opt){
  const os=[...el.children].filter(x=>x.classList.contains('o')),pf=el.querySelector(':scope>.opfx');
  const out=[];
  const left=opt.left||0,W=opt.width;
  if(!os.length)return out;
  if(pf)return wxOptsAfterPrefix(el,os,pf,st,ctx,left,W);
  const k=wxOptColumns(el,os,W);
  if(k===1)return wxOptsOneColumn(os,out,st,ctx,left,W);
  return wxOptsGrid(os,out,k,st,ctx,left,W);
}
// 欄數：版面有指定（repeat(N…)）就用；否則從 5 欄往下找第一個放得下最長選項的
function wxOptColumns(el,os,W){
  const gm=/repeat\((\d+)/.exec(el.getAttribute('style')||'');
  const availEm=W/WX_EM;
  const maxw=Math.max(...os.map(o=>wxEstW(o)))+0.5;
  let k;
  if(gm)k=Math.max(1,parseInt(gm[1],10));
  else{k=1;for(const t of [5,4,3,2]){if(t<=os.length&&maxw*t<=availEm){k=t;break;}}}
  return Math.min(k,os.length);
}
// 一個選項：標籤（(1)、(A)…）後跟 tab，縮排 lw；附在選項上的圖也放進同一段
function wxOptPara(o,lw,k,st,ctx,W,before){
  const lab=o.querySelector(':scope>.ol'),tx=o.querySelector(':scope>.ot');
  const P=wxNewP({before,after:0,line:ctx.line,left:lw,hanging:lw,tabs:`<w:tab w:val="left" w:pos="${lw}"/>`},{before:0,after:0,line:ctx.line,left:lw},lw,W/k);
  P.imgW=W/k;
  if(lab){P.runs+=wxRun(lab.textContent,st);P.runs+=WX_TAB;}
  if(tx)[...tx.childNodes].forEach(ch=>wxInline(ch,st,P,ctx));
  [...o.children].forEach(ch=>{if(ch.classList.contains('ofig'))wxInline(ch,st,P,ctx);});
  wxFlush(P,ctx,true);return P.out;
}
// 第 i 列選項上方多留的距離（twip）：第一列不加
const wxOptBefore=i=>i?Math.round(optGapY(S.cfg)*20):0;
// 選項前面有答案卡格號（.opfx，例如「㉘：」）：選項直接接在格號後面。
// 一行放得下就全部排在同一行；放不下時照 PDF 的規則分兩欄或一欄，每一行都對齊第一個選項，不對齊格號
function wxOptsAfterPrefix(el,os,pf,st,ctx,left,W){
  const lay=wxPrefixLayout(el,os,pf,ctx,W);
  if(lay.inline)return wxOptsInline(os,pf,lay.pw,st,ctx,left,W);
  const cells=i=>Array.from({length:lay.k},(_,j)=>{const o=os[i+j],x=j2=>(lay.pw+(W-lay.pw)*j2/lay.k)/W;
    return {x0:x(j),x1:x(j+1),paras:o?wxOptPara(o,lay.k>=4?480:560,lay.k,st,ctx,W-lay.pw,wxOptBefore(i)):[wxP('',{before:0,after:0},ctx)]};});
  const rows=[];
  for(let i=0;i<os.length;i+=lay.k)rows.push({cells:[{x0:0,x1:lay.pw/W,paras:i?[wxP('',{before:0,after:0},ctx)]:wxOptPrefix(pf,st,ctx,lay.pw)},...cells(i)]});
  return [wxTable(rows,{width:W,left,borders:false,padV:0,padH:0}),wxP('',{before:0,after:0,line:20,rule:'exact'},ctx)];
}
function wxOptPrefix(pf,st,ctx,W){
  const P=wxNewP({before:0,after:0,line:ctx.line},null,0,W);
  [...pf.childNodes].forEach(ch=>wxInline(ch,st,P,ctx));
  wxFlush(P,ctx,true);return P.out;
}
// 格號和所有選項排成一段；萬一 Word 量出來比估計寬而換行，下一行也對齊第一個選項
function wxOptsInline(os,pf,pw,st,ctx,left,W){
  const P=wxNewP({before:0,after:0,line:ctx.line,left:left+pw,hanging:pw,tabs:`<w:tab w:val="left" w:pos="${left+pw}"/>`},null,left+pw,W-pw);
  [...pf.childNodes].forEach(ch=>wxInline(ch,st,P,ctx));
  P.runs+=WX_TAB;
  os.forEach((o,i)=>{
    const lab=o.querySelector(':scope>.ol'),tx=o.querySelector(':scope>.ot');
    if(i)P.runs+=wxRun('\u2003'.repeat(wxOptGapEm()),st);
    if(lab)P.runs+=wxRun(lab.textContent+'\u00a0',st);
    if(tx)[...tx.childNodes].forEach(ch=>wxInline(ch,st,P,ctx));
  });
  wxFlush(P,ctx,true);return P.out;
}
// 同一行兩個選項之間空幾個字
const wxOptGapEm=()=>optGapSet(S.cfg.optGapX)?Math.max(1,Math.round(num(S.cfg.optGapX)*20/WX_EM)):2;
// 格號後面的選項怎麼排：pw＝格號占的寬度（twip）、inline＝排成一行、k＝分幾欄
function wxPrefixLayout(el,os,pf,ctx,W){
  const pw=Math.round((wxNaturalW(pf,ctx)+0.4)*WX_EM),avail=(W-pw)/WX_EM,k0=/repeat\((\d+)/.exec(el.getAttribute('style')||'');
  if(k0)return {pw,k:Math.min(os.length,Math.max(1,parseInt(k0[1],10)))};
  if(os.some(o=>o.querySelector('.ofig,img')))return {pw,k:wxOptColumns(el,os,W-pw)};
  const ws=os.map(o=>wxNaturalW(o,ctx)+0.25);
  if((ws.reduce((a,w)=>a+w,0)+wxOptGapEm()*(os.length-1))*1.03<=avail)return {pw,inline:true,k:os.length};
  return {pw,k:2*(Math.max(...ws)+1.5)<=avail?2:1};
}
// 一段內容印出來大約多寬（em）：數學式照轉換後的符號估，不是算 LaTeX 原始碼的字數
function wxNaturalW(el,ctx){
  let w=0;WX_MATH_RE.lastIndex=0;
  const t=(el.textContent||'').replace(WX_MATH_RE,(m,a,b)=>{const doc=ctx.mml.get((a==null?'D':'I')+(a==null?b:a));w+=doc?wxMmlW(doc.documentElement):wxCharsW(a==null?b:a);return '';});
  return w+wxCharsW(t);
}
const wxCharsW=t=>[...t.replace(/\u200b/g,'')].reduce((a,ch)=>a+(/[\u2460-\u24ff\u2e80-\u9fff\u3251-\u32bf\uff00-\uffef]/.test(ch)?1:/[(),.;:'|\[\] ]/.test(ch)?0.33:0.55),0);
function wxMmlW(n){
  const nm=wxName(n),k=wxKids(n),sum=()=>k.reduce((a,c)=>a+wxMmlW(c),0);
  if(nm==='mfrac')return Math.max(...k.map(wxMmlW))+0.2;
  if(nm==='msqrt'||nm==='mroot')return sum()+0.7;
  if(/^(msup|msub|msubsup)$/.test(nm))return wxMmlW(k[0])+0.7*Math.max(...k.slice(1).map(wxMmlW));
  if(/^(mover|munder|munderover)$/.test(nm))return Math.max(...k.map(wxMmlW));
  if(nm==='mtable')return Math.max(0,...k.map(r=>wxKids(r).reduce((a,c)=>a+wxMmlW(c)+1,0)));
  if(nm==='mspace')return Math.max(0,parseFloat(n.getAttribute('width'))||0);
  if(k.length)return sum();
  const t=wxNodeText(n).trim();
  return nm==='mo'&&wxIsRel(n)&&n.previousElementSibling?1.1:wxCharsW(t);
}
// 單欄：每個選項一段；段落的左縮排再加上整區的 left
function wxOptsOneColumn(os,out,st,ctx,left,W){
  os.forEach((o,i)=>out.push(...wxOptPara(o,560,1,st,ctx,W,wxOptBefore(i))));
  return out.map(p=>/^<w:p>/.test(p)?p.replace(/<w:ind w:left="(\d+)"/,(m,l)=>`<w:ind w:left="${parseInt(l,10)+left}"`):p);
}
// 多欄：k 欄的無框表格，最後一列不足的格子補空段
function wxOptsGrid(os,out,k,st,ctx,left,W){
  const rows=[];
  for(let i=0;i<os.length;i+=k){
    const cells=[];
    for(let j=0;j<k;j++){const o=os[i+j];cells.push({x0:j/k,x1:(j+1)/k,paras:o?wxOptPara(o,k>=4?480:560,k,st,ctx,W,wxOptBefore(i)):[wxP('',{before:0,after:0},ctx)]});}
    rows.push({cells});
  }
  out.push(wxTable(rows,{width:W,left,borders:false,padV:0,padH:0}));
  out.push(wxP('',{before:0,after:0,line:20,rule:'exact'},ctx));
  return out;
}

function wxSli(el,st,ctx,opt){
  const pl=wxNum(wxStyleAttr(el,'padding-left'))*WX_EM,hang=Math.abs(wxNum(wxStyleAttr(el,'text-indent')))*WX_EM;
  const mark=el.querySelector(':scope>.slm');
  const left=(opt.left||0)+pl;
  const P=wxNewP({before:0,after:0,line:ctx.line,left,hanging:hang,tabs:`<w:tab w:val="left" w:pos="${left}"/>`},{before:0,after:0,line:ctx.line,left},left,opt.width-pl);
  P.imgW=opt.width-pl;
  if(mark){P.runs+=wxRun(mark.textContent,st);P.runs+=WX_TAB;}
  [...el.childNodes].forEach(ch=>{if(ch!==mark)wxInline(ch,st,P,ctx);});
  wxFlush(P,ctx,true);return P.out;
}

// © math.epi
function wxSol(el,st,ctx,opt){
  const left=(opt.left||0);
  const alE=el.closest('.al-j,.al-r'),jc=alE?(alE.classList.contains('al-r')?'right':'both'):null;
  const P=wxNewP({before:60,after:0,line:ctx.line,left,jc},{before:0,after:0,line:ctx.line,left,jc},left,opt.width);P.imgW=opt.width;
  [...el.childNodes].forEach(ch=>{
    if(ch.nodeType===1&&ch.classList.contains('pslb')){P.runs+=wxRun(ch.textContent,Object.assign({},st,{b:true}));return;}
    if(ch.nodeType===1&&ch.classList.contains('solfig')){wxFlush(P,ctx);P.out.push(...wxFig(ch,st,ctx,{left,width:opt.width}));return;}
    if(ch.nodeType===1&&ch.tagName==='DIV'&&!ch.classList.contains('sli')&&/height/.test(ch.getAttribute('style')||'')&&!(ch.textContent||'').trim()){wxFlush(P,ctx);P.out.push(wxP('',{before:0,after:0,line:100,rule:'exact'},ctx));return;}
    wxInline(ch,st,P,ctx);
  });
  wxFlush(P,ctx);
  return P.out;
}

function wxFigSide(el,st,ctx,opt){
  const text=el.querySelector(':scope>.figside-t'),fig=el.querySelector(':scope>.figbox');
  const W=Math.round(opt.width||ctx.W),fw=Math.min(Math.round(W*0.65),Math.round(wxNum(fig.dataset.wp,26)/100*ctx.W)+160),lw=W-fw;
  const cell=(x0,x1,paras)=>({x0,x1,vAlign:'top',paras});
  const alE=el.closest('.al-j,.al-r'),jc=alE?(alE.classList.contains('al-r')?'right':'both'):null;
  const left=wxFlow(text,st,ctx,{left:0,width:lw-160},{before:0,after:0,line:ctx.line,jc},null);
  const right=wxFig(fig,st,ctx,{left:0,width:fw-160});
  return [wxTable([{cells:[cell(0,lw/W,left),cell(lw/W,1,right)]}],{width:W,left:opt.left||0,borders:false}),wxP('',{before:0,after:0,line:120,rule:'exact'},ctx)];
}
function wxFig(el,st,ctx,opt){
  const grp=el.querySelector('.figgrp');
  if(grp){

    const items=[...grp.children],left=opt.left||0,avail=opt.width||ctx.W;
    const col=grp.classList.contains('col');
    let ws=items.map(it=>wxNum(it.dataset.w,26)/100*ctx.W);
    const sum=ws.reduce((a,v)=>a+v,0);if(!col&&sum>avail)ws=ws.map(v=>v*avail/sum);
    const one=(it,w,l)=>{
      const out=[],tb=it.querySelector('table'),im=it.querySelector('img'),cap=it.querySelector('.figcap');
      if(tb)out.push(...wxHtmlTable(tb,st,ctx,{left:0,width:w}).map((x,k)=>k?x:x.replace(/<w:tblInd [^>]*\/>/,'').replace(/<w:jc w:val="[a-z]+"\/>(?=(?:(?!<\/w:tblPr>).)*<\/w:tblPr>)/,'').replace(/(<w:tblW [^>]*\/>)/,'$1<w:jc w:val="center"/>')));
      else if(im&&ctx.imgs.get(im))out.push(wxP(wxImgRun(im,ctx,false,w*0.96),{before:60,after:20,jc:'center',left:l},ctx));
      if(cap)out.push(wxP(wxRun(cap.textContent,st),{before:0,after:40,jc:'center',left:l},ctx));
      if(!out.length)out.push(wxP('',{before:0,after:0},ctx));
      return out;
    };
    if(col)return items.flatMap((it,i)=>one(it,ws[i],left));
    const tot=Math.round(ws.reduce((a,v)=>a+v,0));let x=0;
    const cells=items.map((it,i)=>{const c={x0:x/tot,x1:(x+ws[i])/tot,vAlign:'bottom',paras:one(it,ws[i],0)};x+=ws[i];return c;});
    cells[cells.length-1].x1=1;
    return [wxTable([{cells}],{width:tot,left:left+Math.max(0,Math.round((avail-tot)/2)),borders:false}),wxP('',{before:0,after:40,line:120,rule:'exact'},ctx)];
  }
  const tb=el.querySelector('table');
  if(tb)return wxHtmlTable(tb,st,ctx,{left:opt.left,width:Math.min(opt.width||ctx.W,Math.round(wxNum(wxStyleAttr(el,'width'),50)/100*ctx.W))});
  const im=el.querySelector('img');if(!im||!ctx.imgs.get(im))return [];
  const bw=wxNum(wxStyleAttr(el,'width'),26)/100*ctx.W;
  return [wxP(wxImgRun(im,ctx,false,bw),{before:60,after:60,jc:'center',left:opt.left||0},ctx)];
}

// 計算題區：每題一個框，一列放 1 或 2 題（c2 是兩欄）；框外後面留一點空白
function wxCalc(el,st,ctx,opt){
  const cc=el.classList.contains('c2')?2:1,W=opt.width;
  const boxes=[...el.children].filter(x=>x.classList.contains('pvcalc'));
  const rows=[];
  for(let i=0;i<boxes.length;i+=cc){
    const cells=[];
    for(let j=0;j<cc;j++)cells.push({x0:j/cc,x1:(j+1)/cc,borders:wxCalcBorders(boxes,i+j,i),paras:wxCalcCell(boxes[i+j],st,ctx,W,cc)});
    rows.push({cells,split:boxes.slice(i,i+cc).some(b=>wxSolHeight(b,ctx)>ctx.H*0.75)});
  }
  return [wxTable(rows,{width:W,left:opt.left||0,sz:8,color:'000000',padV:60,padH:100}),wxP('',{before:0,after:80,line:100,rule:'exact'},ctx)];
}
// 估計一格裡的詳解多高（twip）：Word 的「不可跨頁」表格列比一頁還高時，超出的部分會看不到，所以快到一頁高的就允許跨頁
function wxSolHeight(b,ctx){
  const d=b.querySelector(':scope>.psol');if(!d)return 0;
  const lines=d.querySelectorAll('br,div').length+1+(d.textContent.match(/\\\\/g)||[]).length,fr=(d.innerHTML.split(/<br>|<div|\\\\/).filter(x=>/\\[dc]?frac/.test(x))).length;
  return wxRowsHeight(lines+fr*.6,ctx);
}
// 最後一列只有一題時，右邊那格不畫框（和預覽、PDF 一致），免得看起來像少了一題；k＝第幾格，row0＝這一列的第一格
function wxCalcBorders(boxes,k,row0){
  const nil=s=>`<w:${s} w:val="nil"/>`,line=s=>`<w:${s} w:val="single" w:sz="8" w:space="0" w:color="000000"/>`;
  if(!boxes[k])return (row0?line('top'):nil('top'))+line('left')+nil('bottom')+nil('right');
  return k===row0&&k===boxes.length-1?line('right'):'';
}
// 一格計算題：題號＋題幹（含圖），再依序放留白（cspace，高度依列數）或其他區塊；這格沒有題目就放空段
function wxCalcCell(b,st,ctx,W,cc){
  if(!b)return [wxP('',{},ctx)];
  const paras=[];
  const top=b.querySelector(':scope>.ct');
  if(top)paras.push(...wxCalcTop(top,st,ctx,W,cc));
  [...b.children].filter(x=>x!==top&&!x.classList.contains('qgrip')).forEach(r=>{   // qgrip＝預覽上拖曳用的把手，不是考卷內容
    if(r.classList.contains('cspace')){const h=/calc\(\s*(\d+)/.exec(wxStyleAttr(r,'height'));const rowsN=h?parseInt(h[1],10):6;paras.push(wxP('',{before:0,after:0,line:wxRowsHeight(rowsN,ctx),rule:'exact'},ctx));}
    else paras.push(...wxBlock(r,st,ctx,{left:480,width:W/cc-640}));
  });
  return paras;
}
// n 列文字的高度（twip）：單行行高約 1.2 個字高，ctx.line 是行距（240＝一倍）；Word 的行高上限是 31680
const wxRowsHeight=(n,ctx)=>Math.min(31680,Math.round(n*1.2*WX_EM*ctx.line/240));
// 計算題的題號與題幹（縮排 480，題號後跟 tab），題目附的圖接在下面
function wxCalcTop(top,st,ctx,W,cc){
  const n=top.querySelector(':scope>.n'),bb=top.querySelector(':scope>.b');
  const P=wxNewP({before:0,after:0,line:ctx.line,left:480,hanging:480,tabs:'<w:tab w:val="left" w:pos="480"/>'},{before:0,after:0,line:ctx.line,left:480},480,W/cc-160);P.imgW=W/cc-640;
  if(n){P.runs+=wxRun(n.textContent,st);P.runs+=WX_TAB;}
  if(bb)[...bb.childNodes].forEach(ch=>wxInline(ch,st,P,ctx));
  wxFlush(P,ctx,true);
  const paras=[...P.out];
  const f=top.querySelector(':scope>.figbox');if(f)paras.push(...wxFig(f,st,ctx,{left:480,width:W/cc-640}));
  return paras;
}

function wxAsRow(el,st,ctx,opt){
  const cs=[...el.children],nc=cs.length;
  const cells=cs.map((c,j)=>{
    const l=c.querySelector('.as-l'),a=c.querySelector('.as-a');
    const paras=[];
    if(l)paras.push(...wxFlow(l,Object.assign({},st,{}),ctx,{left:0,width:opt.width/nc},{before:0,after:0,line:240},null));
    const mh=wxNum(wxStyleAttr(a,'min-height'))*WX_EM;
    if(a)paras.push(...wxFlow(a,st,ctx,{left:0,width:opt.width/nc},{before:0,after:0,line:ctx.line,jc:'center'},null));
    return {x0:j/nc,x1:(j+1)/nc,paras,vAlign:'center',h:Math.max(500,mh+360)};
  });
  const gh=Math.max(...cells.map(c=>c.h));
  return [wxTable([{cells,h:gh}],{width:opt.width,left:opt.left||0,sz:6,color:'000000'})];
}

function wxAsBox(el,st,ctx,opt){
  const boxes=el.classList.contains('as-pair')?[...el.children]:[el];
  const nb=boxes.length;
  const cells=boxes.map((b,j)=>{
    const mh=wxNum(wxStyleAttr(b,'min-height'))*WX_EM;
    return {x0:j/nb,x1:(j+1)/nb,paras:wxFlow(b,st,ctx,{left:0,width:opt.width/nb},{before:0,after:0,line:ctx.line},null),h:mh?mh+160:700};
  });
  return [wxTable([{cells,h:Math.max(...cells.map(c=>c.h))}],{width:opt.width,left:opt.left||0,sz:6,color:'000000'}),wxP('',{before:0,after:60,line:100,rule:'exact'},ctx)];
}