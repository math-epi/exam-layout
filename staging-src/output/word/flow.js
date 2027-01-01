/* ============================================================
 * 輸出｜Word（版面流程：行內內容、拖曳圖、表格與區塊）
 * ------------------------------------------------------------
 * wxInline 走訪行內節點，wxFlow／wxFlush 組段落，wxTable／wxHtmlTable 輸出表格，wxBlock／wxBlocks 處理區塊元素與換頁。
 * Word 匯出的整體流程：預覽的 HTML → wxBuildDocx（package.js）→ wxBlocks／wxHeader…（flow.js、exam.js）→ 文字、圖、數學式（text.js、image.js、math.js）。
 * ============================================================ */

// 行內節點：依節點種類各自處理（文字、換行、圖、核取方塊、空格、填空線、區塊…），其餘遞迴處理子節點
function wxInline(node,st,P,ctx){
  if(node.nodeType===3){wxText(node.nodeValue,st,P,ctx);return;}
  if(node.nodeType!==1)return;
  const tag=node.tagName.toLowerCase(),c=node.classList;
  if(tag==='script'||tag==='style'||c.contains('lastm')||c.contains('figres')||c.contains('pv-pb'))return;
  if(c.contains('dgwrap')){wxDragWrap(node,st,P,ctx);return;}
  if(c.contains('dgfig')){wxFlush(P,ctx);P.out.push(...wxDragFig(node,st,ctx,(P.left||0)+Math.round(Math.max(0,parseFloat(node.style.left)||0)/100*(P.width||ctx.W)),P.width||ctx.W));if(!node.parentElement.querySelector('.psol'))wxKeepTogether(P.out);return;}
  if(tag==='br'){P.runs+='<w:r><w:br/></w:r>';return;}
  if(tag==='img'){P.runs+=wxImgRun(node,ctx,false,P.imgW);return;}
  if(c.contains('pgn')){P.runs+=wxPageTotal(node.textContent,st,ctx);return;}
  if(c.contains('cb')){P.runs+=wxRun(c.contains('on')?'■':'□',st);return;}
  if(tag==='span'&&!node.firstChild&&(c.contains('qz-u')||/(^|;)\s*(width|margin-left)\s*:/.test(node.getAttribute('style')||''))){wxInlineGap(node,st,P);return;}
  if(c.contains('sp-pt')){P.space=(P.space||0)+wxNum(wxStyleAttr(node,'height'))*WX_EM;return;}
  if(wxIsBlock(node)){wxFlush(P,ctx);P.out.push(...wxBlock(node,st,ctx,{left:P.left,width:P.width}));return;}
  if(c.contains('fb')){const om=wxFrameMath(node,st,ctx);if(om){P.runs+=om;return;}}
  const s2=wxStyleFor(node,st);
  if(c.contains('qz-bl')){wxInlineBlank(node,s2,P,ctx);return;}
  if(c.contains('as-u')){const s3=Object.assign({},s2,{u:'single'});P.runs+=wxRun('  ',s3);[...node.childNodes].forEach(ch=>wxInline(ch,s3,P,ctx));P.runs+=wxRun('  ',s3);return;}
  [...node.childNodes].forEach(ch=>wxInline(ch,s2,P,ctx));
}
// 空的 span 當作空格：小考的底線（qz-u）用有底線的空白，其他用全形空白，數量依 width／margin-left 估
function wxInlineGap(node,st,P){
  const c=node.classList;
  const w=wxNum(wxStyleAttr(node,'width'))||wxNum(wxStyleAttr(node,'margin-left'));
  if(c.contains('qz-u'))P.runs+=wxRun('\u00a0'.repeat(Math.max(2,Math.round(w*4))),Object.assign({},st,{u:'single'}));
  else if(w>0)P.runs+=wxRun('\u2003'.repeat(Math.max(1,Math.round(w))),st);
}
// 小考的填空格（qz-bl）：裡面的文字加底線；裡面沒有字就用一段有底線的空白撐出寬度
function wxInlineBlank(node,s2,P,ctx){
  const c=node.classList;
  const mw=wxNum(wxStyleAttr(node,'min-width'),c.contains('line')?14:6);
  const inner=new DocumentFragment();const tmp={runs:'',out:[],imgW:P.imgW};
  [...node.childNodes].forEach(ch=>wxInline(ch,Object.assign({},s2,{u:'single'}),tmp,ctx));
  const hasTxt=(node.textContent||'').replace(/[​\s]/g,'').length>0;
  P.runs+=tmp.runs;
  if(!hasTxt)P.runs+=wxRun(' '.repeat(Math.round(mw*4)),Object.assign({},s2,{u:'single'}));
}

function wxDragFig(box,st,ctx,left,W,inCell){
  if(box.classList.contains('dggrp')){
    const gw=(parseFloat(box.style.width)||26)/100*W,out=[],va={'center':'center','flex-end':'bottom'};
    [...box.querySelectorAll('.dgrow')].forEach(row=>{
      const cells=[];let x=0;
      const add=(w,paras)=>{const x1=Math.min(1,x+w);cells.push({x0:x,x1,vAlign:va[row.style.alignItems]||'top',paras:paras.length?paras:[wxP('',{before:0,after:0},ctx)]});x=x1;};
      [...row.children].forEach(m=>{const gap=(parseFloat(m.style.marginLeft)||0)/100,mw=(parseFloat(m.style.width)||26)/100;if(gap>0.005)add(gap,[]);add(mw,wxDragFig(m,st,ctx,0,gw,true));});
      if(x<0.995)add(1-x,[]);
      out.push(wxTable([{cells}],{width:Math.round(gw),left:Math.max(0,Math.round(left)),borders:false}),wxP('',{before:0,after:0,line:60,rule:'exact'},ctx));
    });
    return out;
  }
  const w=Math.round((parseFloat(box.style.width)||26)/100*W)-(inCell?200:0),out=[],tb=box.querySelector('table'),im=box.querySelector('img'),cap=box.querySelector('.figcap');
  const x=Math.max(0,Math.round(left));
  if(tb){const t=wxHtmlTable(tb,st,ctx,{left:x,width:w});out.push(...(inCell?t.map(s=>s.replace(/<w:tblInd w:w="-?\d+" w:type="dxa"\/>/,'<w:jc w:val="center"/>')):t));}
  else if(im&&ctx.imgs.get(im))out.push(wxP(wxImgRun(im,ctx,false,w),{before:40,after:20,left:x},ctx));
  if(cap)out.push(wxP(wxRun(cap.textContent,st),inCell?{before:0,after:40,jc:'center'}:{before:0,after:40,jc:'center',left:x,right:Math.max(0,ctx.W-x-w)},ctx));
  if(!out.length||/<\/w:tbl>$/.test(out[out.length-1]))out.push(wxP('',{before:0,after:0,line:40,rule:'exact'},ctx));
  return out;
}
// 拖曳擺放的題目：文字行照一般段落，圖和圖旁的文字用無框表格；整塊同頁（和 PDF 一樣）
function wxDragWrap(wrap,st,P,ctx){
  wxDragRows(wrap,st,P,ctx);
  wxKeepRows(P.out);
}
// 每一列都和下一列同頁。最後一列不用設：表格列本來就不可拆開，設了只會在 Word 裡多出格式記號（小黑點）
function wxKeepRows(out){
  let last=out.length-1;
  while(last>0&&!/<w:tbl>|<w:r>|<m:oMath/.test(out[last]))last--;   // 後面固定高度的空段落不算
  out.splice(0,last,...out.slice(0,last).map(wxKeepNextAll));
}
// 第一列就是圖（或圖旁的文字）時，題號放進同一個表格：自成一段會單獨留在前一頁。
// 傳回題號的內容和縮排；換頁、文繞圖的圖要掛在表格外面的段落
function wxDragLead(P,ctx){
  const lead={runs:P.runs,hang:P.ppr.hanging||0};
  P.runs='';P.first=false;
  if(ctx.pbNext||ctx.pendingFig)P.out.push(wxP('',{before:0,after:0,line:20,rule:'exact'},ctx));
  return lead.runs?lead:null;
}
// 圖旁的文字欄；lead＝排在第一行前面的題號，後面幾行對齊題號後的文字
function wxDragCol(col,st,ctx,width,lead){
  const hang=lead?lead.hang:0,base={before:0,after:0,line:ctx.line,left:hang};
  return [...col.children].flatMap((l,i)=>{
    if(!lead)return wxFlow(l,st,ctx,{left:0,width},{before:0,after:0,line:ctx.line},null);
    const P=wxNewP(i?base:Object.assign({hanging:hang,tabs:`<w:tab w:val="left" w:pos="${hang}"/>`},base),base,hang,width);
    P.imgW=width;if(!i)P.runs=lead.runs;
    [...l.childNodes].forEach(n=>wxInline(n,st,P,ctx));
    wxFlush(P,ctx,!i);return P.out;
  });
}
// 一列的無框表格；有題號時表格往左延伸到題號的位置（儲存格左邊留白 80 也算進去），題號併入第一格或自成一格
function wxDragTable(cells,lead,inText,W,left,ctx){
  if(!lead)return wxTable([{cells}],{width:W,left,borders:false});
  const ext=lead.hang+80,tot=W+ext,f=x=>(ext+x*W)/tot;
  const cs=cells.map(c=>Object.assign({},c,{x0:f(c.x0),x1:f(c.x1)}));
  if(inText)cs[0].x0=0;
  else cs.unshift({x0:0,x1:f(0),vAlign:'top',paras:[wxP(lead.runs,{before:0,after:0,line:ctx.line},ctx)]});
  return wxTable([{cells:cs}],{width:tot,left:left-ext,borders:false});
}
function wxDragRows(wrap,st,P,ctx){
  const W=P.width||ctx.W,left=P.left||0,pct=e=>(parseFloat(e.style.width)||26)/100;
  [...wrap.children].forEach(ch=>{
    if(ch.classList.contains('dgl')){[...ch.childNodes].forEach(n=>wxInline(n,st,P,ctx));wxFlush(P,ctx);return;}
    const lead=P.first?wxDragLead(P,ctx):(wxFlush(P,ctx),null);let inText=false;
    const cells=[];let x=0;
    const add=(w,paras)=>{const x1=Math.min(1,x+w);cells.push({x0:x,x1,vAlign:'top',paras:paras.length?paras:[wxP('',{before:0,after:0},ctx)]});x=x1;};
    if(ch.classList.contains('dgblock')){
      const figs=[...ch.children];
      if(figs.length===1&&!lead){P.out.push(...wxDragFig(figs[0],st,ctx,left+(parseFloat(figs[0].style.marginLeft)||0)/100*W,W));return;}
      figs.forEach(f=>{const gap=Math.max(0,(parseFloat(f.style.marginLeft)||0)/100);if(gap>0.005)add(gap,[]);add(pct(f),wxDragFig(f,st,ctx,0,W,true));});
    }else{
      const kids=[...ch.children],used=kids.filter(k=>k.classList.contains('dgfig')).reduce((a,f)=>a+pct(f)+0.02,0);
      kids.forEach(k=>{
        if(k.classList.contains('dgfig'))add(pct(k)+0.02,wxDragFig(k,st,ctx,0,W,true));
        else{const w=Math.max(0.1,1-used);if(!cells.length)inText=true;add(w,wxDragCol(k,st,ctx,w*W-160,inText&&lead));}
      });
    }
    if(x<0.995)add(1-x,[]);
    P.out.push(wxDragTable(cells,lead,inText,W,left,ctx),wxP('',{before:0,after:0,line:60,rule:'exact'},ctx));
  });
}

function wxNewP(ppr,ppr2,left,width){return {runs:'',out:[],ppr:ppr||{},ppr2:ppr2||ppr||{},first:true,left:left||0,width:width,imgW:null};}

function wxFlush(P,ctx,force){
  if(!P.runs&&!P.space&&!force)return;
  const o=Object.assign({},P.first?P.ppr:P.ppr2);
  if(P.runs||!P.space)P.out.push(wxP(P.runs,o,ctx));
  if(P.space)P.out.push(wxP('',{before:0,after:0,left:o.left,line:Math.min(31680,Math.max(P.space,20)),rule:'exact'},ctx));   // 作答留白自成一段：行高只管空白，不可套在文字上（留白小時文字會疊在一起）
  P.runs='';P.space=0;P.first=false;
}

function wxFlow(el,st,ctx,opt,ppr,ppr2){
  const P=wxNewP(ppr,ppr2,opt&&opt.left,opt&&opt.width);P.imgW=opt&&opt.width;
  [...el.childNodes].forEach(ch=>wxInline(ch,st,P,ctx));
  wxFlush(P,ctx);return P.out;
}

function wxBorders(sz,color,sides){
  const all=['top','left','bottom','right'];sides=sides||all;
  return all.map(k=>sides.includes(k)?`<w:${k} w:val="single" w:sz="${sz}" w:space="0" w:color="${color}"/>`:`<w:${k} w:val="nil"/>`).join('');
}

// © math.epi
function wxTable(rows,opt){
  const W=opt.width,left=opt.left||0;
  const cuts=new Set([0,1]);rows.forEach(r=>r.cells.forEach(c=>{cuts.add(Math.round(c.x0*1000)/1000);cuts.add(Math.round(c.x1*1000)/1000);}));
  const g=[...cuts].sort((a,b)=>a-b);
  const grid=g.slice(1).map((v,i)=>Math.max(60,Math.round((v-g[i])*W)));
  const idx=v=>g.findIndex(x=>Math.abs(x-v)<0.0015);
  const col=opt.color||WX_LINE,bz=opt.sz||8;
  const tbb=opt.borders===false?['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="nil"/>`).join(''):['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="${bz}" w:space="0" w:color="${col}"/>`).join('');
  let x=`<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblInd w:w="${left}" w:type="dxa"/><w:tblBorders>${tbb}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="${opt.padV==null?40:opt.padV}" w:type="dxa"/><w:left w:w="${opt.padH==null?80:opt.padH}" w:type="dxa"/><w:bottom w:w="${opt.padV==null?40:opt.padV}" w:type="dxa"/><w:right w:w="${opt.padH==null?80:opt.padH}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
  rows.forEach(r=>{
    x+=`<w:tr><w:trPr>${opt.split||r.split?'':'<w:cantSplit/>'}${r.h?`<w:trHeight w:val="${Math.round(r.h)}" w:hRule="atLeast"/>`:''}</w:trPr>`;
    r.cells.forEach(c=>{
      const a=idx(Math.round(c.x0*1000)/1000),b=idx(Math.round(c.x1*1000)/1000);
      const span=Math.max(1,b-a);let w=0;for(let i=a;i<a+span;i++)w+=grid[i]||0;
      x+=`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span>1?`<w:gridSpan w:val="${span}"/>`:''}${c.borders?`<w:tcBorders>${c.borders}</w:tcBorders>`:''}${c.shd?`<w:shd w:val="clear" w:color="auto" w:fill="${c.shd}"/>`:''}${c.vAlign?`<w:vAlign w:val="${c.vAlign}"/>`:''}</w:tcPr>${c.paras.length?c.paras.join(''):'<w:p/>'}</w:tc>`;
    });
    x+='</w:tr>';
  });
  return x+'</w:tbl>';
}

function wxHtmlTable(el,st,ctx,opt){
  const rows=[...el.querySelectorAll('tr')];if(!rows.length)return [];
  const nc=Math.max(1,...rows.map(r=>r.children.length));
  const noB=el.classList.contains('nb'),leftAl=el.classList.contains('l');
  const cw=Array.from({length:nc},(_,j)=>Math.max(2.2,...rows.map(r=>r.children[j]?wxEstW(r.children[j])*1.1+1.4:0)));
  let tot=cw.reduce((a,v)=>a+v,0)*WX_EM;const cap=Math.min(opt.width||ctx.W,ctx.W);
  const k=tot>cap?cap/tot:1;tot=Math.round(tot*k);
  const sp={before:0,after:0,line:260,jc:leftAl?'left':'center'};
  let x=0;
  const trs=rows.map(r=>{x=0;return {cells:[...r.children].map((td,j)=>{const w=cw[j]*WX_EM*k/tot;const c={x0:x,x1:x+w,vAlign:'center',paras:wxFlow(td,td.tagName==='TH'?Object.assign({},st,{b:true}):st,ctx,{left:0,width:cw[j]*WX_EM*k},sp)};x+=w;return c;})};});
  trs.forEach(r=>{const l=r.cells[r.cells.length-1];if(l)l.x1=1;});
  const tb=wxTable(trs,{width:tot,left:opt.left||0,borders:!noB,sz:6,color:'000000'});
  return [tb,wxP('',{before:0,after:60,line:120,rule:'exact'},ctx)];
}

function wxPageBreak(ctx){ctx.pbNext=true;return [];}

function wxBlock(el,st,ctx,opt){
  if(WX_K!==1&&!WX_FIXED&&el.classList&&(el.classList.contains('hd')||el.classList.contains('pv-notice'))){
    const a=[WX_SZ,WX_EM];WX_SZ=22;WX_EM=220;WX_FIXED=true;
    try{return wxBlock(el,Object.assign({},st,{sz:22}),ctx,opt);}finally{WX_SZ=a[0];WX_EM=a[1];WX_FIXED=false;}
  }
  opt=opt||{left:0,width:ctx.W};
  const c=el.classList,tag=el.tagName.toLowerCase();
  if(tag==='script'||tag==='style')return [];
  if(c.contains('pv-pb'))return wxPageBreak(ctx);
  if(tag==='table')return wxHtmlTable(el,st,ctx,opt);
  if(c.contains('hd'))return wxHeader(el,st,ctx,opt);
  if(c.contains('pv-sec'))return wxSec(el,st,ctx,opt);
  if(c.contains('pvq'))return wxQuestion(el,st,ctx,opt);
  if(c.contains('opts'))return wxOpts(el,st,ctx,opt);
  if(c.contains('psol'))return wxSol(el,st,ctx,opt);
  if(c.contains('sli'))return wxSli(el,st,ctx,opt);
  if(c.contains('pv-calc'))return wxCalc(el,st,ctx,opt);
  if(c.contains('as-row'))return wxAsRow(el,st,ctx,opt);
  if(c.contains('as-box')||c.contains('as-pair'))return wxAsBox(el,st,ctx,opt);
  if(c.contains('figside'))return wxFigSide(el,st,ctx,opt);
  if(c.contains('figbox'))return wxFig(el,st,ctx,opt);
  if(c.contains('cspace')){const h=wxNum(wxStyleAttr(el,'height'));return [wxP('',{before:0,after:0,line:Math.max(60,ctx.calcH||1800),rule:'exact'},ctx)];}
  if(c.contains('pv-notice')||c.contains('pvn')||c.contains('pvn-in'))return wxNotice(el,st,ctx,opt);
  const al=wxStyleAttr(el,'text-align');
  const jc=al==='center'?'center':al==='right'?'right':null;
  const s2=wxStyleFor(el,st);
  const pp={left:opt.left,jc,before:0,after:0,line:ctx.line};
  return wxFlow(el,s2,ctx,opt,pp,pp);
}

// 靠右的表格／圖組（預覽中文字繞排在左邊）：與後面排得進圖旁邊的題目併成「左文字、右圖表」的無框表格，Word 內才會跟預覽一樣在旁邊
function wxPairFloat(fig,qs,st,ctx){
  const W=ctx.W,lw=wxPairTextW(fig,ctx),fw=W-lw;
  const cell=(x0,x1,paras)=>({x0,x1,vAlign:'top',paras});
  const brk=ctx.pbNext?[wxP('',{before:0,after:0,line:20,rule:'exact'},ctx)]:[];   // 換頁要放在表格外面
  const left=qs.flatMap(q=>wxBlock(q,st,ctx,{left:0,width:lw-160}));
  const right=wxFig(fig,st,ctx,{left:0,width:fw-160});
  return [...brk,wxTable([{cells:[cell(0,lw/W,left),cell(lw/W,1,right)]}],{width:W,left:0,borders:false,split:wxPairMaySplit(qs,lw-160,ctx)}),wxP('',{before:0,after:0,line:120,rule:'exact'},ctx)];
}
// 圖旁邊有好幾題時可以跨頁；有選項而且整塊不高（不超過版面的三成五）就不拆，免得題幹和選項分在兩頁
function wxPairMaySplit(qs,w,ctx){
  if(qs.length<2)return false;
  return !qs.some(q=>q.querySelector('.opts'))||qs.reduce((a,q)=>a+wxQuestionHeight(q,w,ctx),0)>ctx.H*0.35;
}
// 圖組左邊那一欄的寬度（twip）；直排的圖組只占最寬那張的寬度
function wxPairTextW(fig,ctx){
  const W=ctx.W,grp=fig.querySelector('.figgrp');
  const ws=grp?[...grp.children].map(it=>wxNum(it.dataset.w,26)/100*W):[wxNum(wxStyleAttr(fig,'width'),50)/100*W];
  const need=grp&&grp.classList.contains('col')?Math.max(...ws):ws.reduce((a,v)=>a+v,0);
  return W-Math.round(Math.min(Math.max(need+160,W*0.2),W*0.55));
}
// 從 q 開始，依序收集排得進圖旁邊的題目：前面的題目估計還沒到圖底，下一題就繼續放在旁邊
function wxPairQuestions(fig,q,ctx){
  const figH=wxFigHeight(fig,ctx),w=wxPairTextW(fig,ctx)-160,qs=[q];
  let used=wxQuestionHeight(q,w,ctx);
  for(let nx=q.nextElementSibling;nx&&used<figH-0.5*WX_EM&&wxCanPair(nx);nx=nx.nextElementSibling){qs.push(nx);used+=wxQuestionHeight(nx,w,ctx);}
  return qs;
}
// 靠右的單張圖：旁邊的題目如果有多欄選項（Word 用表格排，表格不會繞圖，會掉到圖下面），傳回要和圖併成兩欄的題目；沒有就傳回 null，照原本的文繞圖
function wxPairForOptions(fig,ctx){
  const nx=fig.nextElementSibling;
  if(!nx||!wxCanPair(nx))return null;
  const qs=wxPairQuestions(fig,nx,ctx);
  return qs.some(q=>wxHasOptionGrid(q,ctx))?qs:null;
}
function wxHasOptionGrid(q,ctx){
  const op=q.querySelector('.opts'),os=op?[...op.children].filter(x=>x.classList.contains('o')):[];
  return os.length>0&&wxOptColumns(op,os,ctx.W-560)>1;
}
// 自己有圖、有表格，或圖另外擺放的題目，不放進別題的圖旁邊
function wxCanPair(el){return el.classList.contains('pvq')&&!el.classList.contains('clr')&&!el.querySelector('.figbox,.dgwrap,.dgfig,table');}
// 圖組的高度（twip）：並排取最高的，直排加總
function wxFigHeight(fig,ctx){
  const grp=fig.querySelector('.figgrp');
  if(!grp)return wxFigItemHeight(fig,ctx,wxNum(wxStyleAttr(fig,'width'),50));
  const hs=[...grp.children].map(it=>wxFigItemHeight(it,ctx,wxNum(it.dataset.w,26)));
  return grp.classList.contains('col')?hs.reduce((a,v)=>a+v,0):Math.max(...hs);
}
// 一張圖或一個表格的高度（twip），含圖說；pct＝寬度占版面的百分比
function wxFigItemHeight(it,ctx,pct){
  const im=it.querySelector('img'),info=im&&ctx.imgs.get(im);
  const h=info?wxImgSize(im,info,ctx,pct/100*ctx.W)[1]/635+80:it.querySelectorAll('tr').length*(1.3*WX_EM+80);
  return h+(it.querySelector('.figcap')?1.2*WX_EM*1.5:0);
}
// 一題的高度估計（twip）：文字行數、選項列數、作答留白、題後空白
function wxQuestionHeight(q,w,ctx){
  const b=q.querySelector(':scope>.b')||q,op=q.querySelector('.opts'),sp=q.querySelector('.sp-pt');
  const os=op?[...op.children].filter(x=>x.classList.contains('o')):[];
  const textW=(wxEstW(b)-(op?wxEstW(op):0))*WX_EM,lines=Math.max(1,Math.ceil(textW/Math.max(WX_EM,w-560)));
  const pf=op&&op.querySelector(':scope>.opfx');
  const rows=os.length?Math.ceil(os.length/(pf?wxPrefixLayout(op,os,pf,ctx,w-560).k:wxOptColumns(op,os,w-560))):0;
  return wxRowsHeight(lines+rows,ctx)+(sp?wxNum(wxStyleAttr(sp,'height'))*WX_EM:0)+wxNum(wxStyleAttr(q,'margin-bottom'),0.35)*WX_EM;
}
// 靠右文繞圖的圖比旁邊的文字高時，補一段空白到圖底，讓後面的題目從圖下面開始（文字的高度是估計的，多留一點）。
// 圖旁只有一題時，題目和這段空白同頁：頁尾放不下就整題換頁，圖才不會被擠到別的地方
function wxClearFig(out,ctx){
  const f=ctx.openFig;ctx.openFig=null;
  const need=f?Math.round(f.h+240):0;
  if(!f||need<-720)return;   // 文字明顯比圖長，不用補；差不多高時只放一行 1pt 的分隔，下一張圖才不會被往左擠
  if(f.n===1&&need>60&&need<ctx.H*0.5)out.push(...out.splice(f.at).map(wxKeepNextAll));
  out.push(wxP('',{before:0,after:0,line:Math.min(31680,Math.max(20,need)),rule:'exact'},ctx));
}
function wxBlocks(el,st,ctx,opt){
  const out=[];let held=null;const skip=new Set();
  [...el.childNodes].forEach(ch=>{
    if(skip.has(ch))return;
    if(ch.nodeType===1){
      if(ch.classList.contains('as-start'))wxMarkQuestionEnd(out);
      if(ch.matches('.figclr,.pvq.clr,.pv-sec,.pv-calc'))wxClearFig(out,ctx);
      if(ch.classList.contains('figclr'))return;
      if(ctx.openFig&&ch.classList.contains('pvq')){ctx.openFig.n++;ctx.openFig.h-=wxQuestionHeight(ch,ctx.openFig.w,ctx);}
      if(ch.classList.contains('figbox')&&ch.classList.contains('figwrap')&&(ch.querySelector('.figgrp')||ch.querySelector('table'))){
        const nx=ch.nextElementSibling;
        if(nx&&nx.classList.contains('pvq')&&!nx.querySelector('.figbox')){
          if(held){out.push(...wxBlock(held,st,ctx,{left:0,width:ctx.W}));held=null;}
          const qs=wxPairQuestions(ch,nx,ctx);
          qs.forEach(q=>skip.add(q));out.push(...wxPairFloat(ch,qs,st,ctx));return;
        }
      }
      if(ch.classList.contains('figbox')&&ch.classList.contains('figwrap')&&!ch.querySelector('.figgrp')){
        const im=ch.querySelector('img');
        const qs=im&&ctx.imgs.get(im)&&wxPairForOptions(ch,ctx);
        if(qs){if(held){out.push(...wxBlock(held,st,ctx,{left:0,width:ctx.W}));held=null;}qs.forEach(q=>skip.add(q));out.push(...wxPairFloat(ch,qs,st,ctx));return;}
        if(im&&ctx.imgs.get(im)){const bw=wxNum(wxStyleAttr(ch,'width'),26)/100*ctx.W;ctx.pendingFig=wxImgRun(im,ctx,true,bw);ctx.openFig={h:wxFigHeight(ch,ctx),w:ctx.W-bw,n:0,at:out.length};return;}
      }

      if(ch.classList.contains('figwrap')&&ch.querySelector('.figgrp')){if(held)out.push(...wxBlock(held,st,ctx,{left:0,width:ctx.W}));held=ch;return;}
      out.push(...wxBlock(ch,st,ctx,{left:0,width:ctx.W}));
      if(held&&ch.classList.contains('pvq')){out.push(...wxBlock(held,st,ctx,{left:0,width:ctx.W}));held=null;}
    }
  });
  if(held)out.push(...wxBlock(held,st,ctx,{left:0,width:ctx.W}));
  return out;
}