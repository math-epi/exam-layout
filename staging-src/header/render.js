/* ============================================================
 * 版頭｜繪製與 LaTeX 輸出
 * ------------------------------------------------------------
 * 自訂版頭畫在預覽上（customHdEl）、拖曳欄線（dragBoundary）、輸出成 LaTeX（customTex）、套框線（applyFrame）、預覽上直接編輯（drawHdEdit）。
 * ============================================================ */

function customHdEl(editable,onToggle){
  const U=getCust(),segs=hdSegments(U),R=U.rows.length;
  const hd=h('div',{class:'hd cust'});
  const rows=U.rows.map((row,ri)=>{
    const sp=rowSpans(row);
    const el=h('div',{class:'cr'},row.cells.map((c,j)=>h('div',{class:`cc s${c.size}${c.bold?' bd':''}${c.type==='pages'?' pgc':''}`,'data-ri':ri,'data-cj':j,style:`width:${(sp[j][1]-sp[j][0])*100}%;text-align:${c.align==='c'?'center':c.align==='r'?'right':'left'}`},...cellNodes(c,ri,j))));
    hd.append(el);return el;
  });
  const dbl=U.style==='double',w=dbl?(U.width==='thick'?2:1):(LINE_PX[U.width]||2),tw=dbl?w*3:w,col=LINE_HEX[U.color]||'#000';
  segs.forEach(g=>{
    const r=g.dir==='v'?g.r:Math.min(g.k,R-1),row=rows[r];
    const bottom=g.dir==='h'&&g.k===R;
    const line=(t,color,style,z)=>{
      const st=g.dir==='h'
        ?`left:calc(${g.x1*100}% - ${t/2}px);width:calc(${(g.x2-g.x1)*100}% + ${t}px);top:calc(${bottom?100:0}% - ${t/2}px);border-top:${t}px ${style} ${color}`
        :`left:calc(${g.x*100}% - ${t/2}px);top:-${t/2}px;height:calc(100% + ${t}px);border-left:${t}px ${style} ${color}`;
      row.append(h('i',{class:'ln',style:st+`;z-index:${z}`}));
    };
    if(g.on){line(tw,col,U.style==='dashed'?'dashed':'solid',1);if(dbl)line(w,'#fff','solid',2);}
    else if(editable)line(1,'#B4BCCB','dotted',1);
    if(editable){
      const st=g.dir==='h'
        ?`left:calc(${(g.x1+g.x2)*50}% - max(4px,${(g.x2-g.x1)*50}% - 5px));width:max(8px,${(g.x2-g.x1)*100}% - 10px);top:calc(${bottom?100:0}% - 6px);height:12px`
        :`left:calc(${g.x*100}% - 6px);width:12px;top:5px;height:calc(100% - 10px)`;
      const name=(g.dir==='h'?`第 ${g.k+1} 條橫線`:`第 ${g.r+1} 列的直線`)+(g.on?'（目前有線，點一下取消）':'（目前沒有線，點一下加上）');
      const j=g.dir==='v'?U.rows[g.r].cells.findIndex((c,i)=>i>0&&String(U.rows[g.r].cells[i-1].id)===g.key.split(':')[2])  :-1;
      const drag=j>0;
      const b=h('button',{type:'button',class:'hit'+(drag?' drag':''),style:st,'data-seg':g.key,title:name+(drag?'；按住左右拖拉可調整欄寬':''),'aria-label':name+(drag?'；左右方向鍵可調整欄寬':''),'aria-pressed':String(g.on)});
      b.addEventListener('click',()=>{if(b.dataset.dragged){delete b.dataset.dragged;return;}onToggle(g);});
      if(drag){b.addEventListener('pointerdown',e=>dragBoundary(e,b,g.r,j,row));b.addEventListener('keydown',e=>{
        if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();
        moveBoundary(U.rows[g.r],j,rowSpans(U.rows[g.r])[j][0]+(e.key==='ArrowLeft'?-0.005:0.005));rebuildHead();
        const nb=document.querySelector(`#hdStage [data-seg="${g.key}"]`);if(nb)nb.focus({preventScroll:true});});}
      row.append(b);
    }
  });
  if(editable){
    rows.forEach((row,ri)=>{
      const sp=rowSpans(U.rows[ri]),n=U.rows[ri].cells.length;
      const af=(cls,st,tip,fn)=>{const b=h('button',{type:'button',class:'hdx '+cls,style:st,title:tip,'aria-label':tip},'+');b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',e=>{e.stopPropagation();fn();});row.append(b);};
      if(n<MAX_COLS)for(let j=1;j<=n;j++)af('hdx-c',`left:${(j<n?sp[j][0]:1)*100}%;top:0`,'在這裡加一欄',()=>custAddCol(ri,j-1));
      if(R<MAX_ROWS)af('hdx-r','left:0;top:100%','在下面加一列',()=>custAddRow(ri));
    });
  }
  return hd;
}

function hdBubble(x,top,sp,j,snapped){
  let b=document.getElementById('hdBub');
  if(x==null){if(b)b.remove();return;}
  if(!b){b=h('div',{id:'hdBub'});document.body.append(b);}
  const l=sp[j-1],r2=sp[j];
  b.textContent=`${Math.round((l[1]-l[0])*100)}%  ｜  ${Math.round((r2[1]-r2[0])*100)}%`+(snapped?'　✓ 對齊':'');
  b.classList.toggle('snap',!!snapped);
  b.style.left=x+'px';b.style.top=Math.max(8,top-34)+'px';
}
function dragBoundary(e,btn,r,j,rowEl){
  if(e.button!==0)return;
  const U=getCust(),rect=rowEl.getBoundingClientRect(),x0=e.clientX,start=rowSpans(U.rows[r])[j][0];
  let moved=false;
  const move=ev=>{
    if(!moved&&Math.abs(ev.clientX-x0)<4)return;
    moved=true;ev.preventDefault();btn.dataset.dragged='1';
    const raw=start+(ev.clientX-x0)/rect.width,sx=snapX(U,r,j,raw);
    moveBoundary(U.rows[r],j,sx);
    drawHdEdit();redrawCustPv(true);
    hdBubble(ev.clientX,rect.top,rowSpans(U.rows[r]),j,Math.abs(sx-raw)>1e-9);
  };
  const up=()=>{
    removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
    hdBubble();
    if(moved)rebuildHead();
  };
  addEventListener('pointermove',move,{passive:false});addEventListener('pointerup',up);addEventListener('pointercancel',up);
}

function customTex(){
  const U=getCust(),L=[],f=x=>String(Math.round(x*100000)/100000);
  const body=c=>{
    switch(c.type){
      case 'title':return '\\ExamHdTitle';
      case 'free':return freeTex(c.text);
      case 'scope':return '\\ExamHdScope';case 'name':return c.align==='r'?'\\ExamHdName\\hspace*{6em}':'\\ExamHdName';
      case 'pages':return '\\ExamHdPages';case 'note':return '\\ExamHdNote';
    }
    return '';
  };
  U.rows.forEach(row=>{
    const sp=rowSpans(row);
    L.push('    \\ExamHdRow{'+row.cells.map((c,j)=>`\\ExamHdCell{${f(sp[j][0])}}{${f(sp[j][1]-sp[j][0])}}{${c.align}}{${c.size}}{${c.bold?1:0}}{${body(c)}}`).join('')+'}%');
  });

  const segs=hdSegments(U).filter(g=>g.on),hs=[];
  segs.filter(g=>g.dir==='h').forEach(g=>{const p=hs[hs.length-1];if(p&&p.k===g.k&&Math.abs(p.x2-g.x1)<0.003)p.x2=g.x2;else hs.push({k:g.k,x1:g.x1,x2:g.x2});});
  hs.forEach(g=>L.push(`    \\ExamHdH{${g.k}}{${f(g.x1)}}{${f(g.x2)}}%`));
  segs.filter(g=>g.dir==='v').forEach(g=>L.push(`    \\ExamHdV{${g.r}}{${f(g.x)}}%`));
  return '%\n'+L.join('\n')+'\n  ';
}

function applyFrame(el,unit){
  const C=S.cfg;applyBoxVars();if(!C.frameOn)return;
  const st=pickOf(LINE_STYLES,C.frameStyle,'solid'),w={thin:1,mid:1.6,thick:2.6}[C.frameW]||1.6;
  el.classList.add('framed');
  el.style.setProperty('--frl',`${st==='double'?w*3:w}px ${st} ${LINE_HEX[C.frameColor]||'#000'}`);
  Object.entries(unit).forEach(([k,v])=>el.style.setProperty(k,v));
}

function drawHdEdit(){
  const st=$('#hdStage');if(!st||!LAY(S.cfg).custom)return;
  const keep=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.seg:null;
  const el=customHdEl(true,g=>{getCust().over[g.key]=!g.on;changed();});
  st.replaceChildren(el);
  if(keep){const b=st.querySelector(`[data-seg="${keep}"]`);if(b)b.focus({preventScroll:true});}
  try{typeset(el);}catch(e){}
}