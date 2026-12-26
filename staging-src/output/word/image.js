/* ============================================================
 * 輸出｜Word（圖片）
 * ------------------------------------------------------------
 * 把預覽裡的圖（SVG、點陣圖）轉成 PNG，算大小，產生 Word 的 drawing（行內或浮動）。
 * Word 匯出的整體流程：預覽的 HTML → wxBuildDocx（package.js）→ wxBlocks／wxHeader…（flow.js、exam.js）→ 文字、圖、數學式（text.js、image.js、math.js）。
 * ============================================================ */

// © math.epi
function wxEmu(tw){return Math.round(tw*635);}

async function wxLoadImg(url){return await new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=url;});}

async function wxCanvasPng(im,w,h){
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w));cv.height=Math.max(1,Math.round(h));
  const c=cv.getContext('2d');c.drawImage(im,0,0,cv.width,cv.height);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

// 把一張圖轉成 Word 能放的 PNG／JPEG 並登記到 ctx；轉不了就略過（該圖在 Word 裡不出現）
async function wxPrepImage(img,ctx){
  let pic=null;
  try{pic=await wxImageBytes(img,ctx);}catch(e){pic=null;}
  if(!pic||!pic.bytes||!pic.nw||!pic.nh)return;
  const {bytes,ext,nw,nh}=pic;
  const n=ctx.media.length+1;
  ctx.media.push({name:`image${n}.${ext}`,data:bytes,ext});
  ctx.imgs.set(img,{rid:'rIdImg'+n,nw,nh});
}
// 取得圖片的位元組與原始大小：向量圖（SVG）轉成 PNG；本來就是 PNG／JPEG 的直接用；其他回傳 null
async function wxImageBytes(img,ctx){
  const svgText=await wxImgSvgText(img,ctx);
  if(svgText)return wxSvgToPng(svgText);
  const src=img.getAttribute('src')||'';
  if(/^data:image\/(png|jpe?g)/i.test(src)){
    const im=await wxLoadImg(src);
    return {bytes:dataUrlBytes(src),ext:/jpe?g/i.test(src.slice(0,20))?'jpeg':'png',nw:im.naturalWidth,nh:im.naturalHeight};
  }
  return null;
}
// 這張圖若是向量圖，取得它的 SVG 文字：圖庫的圖（data-figsvg）重新依寬度繪製，否則讀 src 裡的 SVG；不是向量圖回傳 null
async function wxImgSvgText(img,ctx){
  let svgText=null;
  const id=img.getAttribute('data-figsvg');
  if(id){const f=findFig(id);const sv=f?figSvg(f):'';if(sv){
    let frac=1,dg=false;for(let n=img;n;n=n.parentElement)if(n.classList.contains('dgm')||n.classList.contains('dgfig')){frac*=(parseFloat(n.style.width)||100)/100;dg=true;}
    const cell=!dg&&img.closest('.figit');
    const fit=wxFitW(img,ctx);
    const r=await figDraw(f,fit?fit/WX_EM:dg?frac*ctx.W*0.95/WX_EM:0,cell&&cell.dataset.w?parseFloat(cell.dataset.w)/100*ctx.W*0.9/WX_EM:0);
    if(r&&!dg&&!fit&&/em$/.test(img.style.width))img.style.width=dgR(r.wem)+'em';
    svgText=r?new XMLSerializer().serializeToString(r.el):sv;
  }}
  const src=img.getAttribute('src')||'';
  if(!svgText&&/^data:image\/svg\+xml/.test(src))svgText=decodeURIComponent(src.replace(/^data:image\/svg\+xml[^,]*,/,''));
  return svgText;
}
// SVG 文字 → PNG：依 viewBox 得到原始大小，放大到寬約 2400 px（最多 4 倍）再畫到 canvas
async function wxSvgToPng(svgText){
  const vb=/viewBox="[\d.\-]+[\s,]+[\d.\-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/.exec(svgText);
  const nw=vb?parseFloat(vb[1]):300,nh=vb?parseFloat(vb[2]):150;
  const scale=Math.min(4,2400/Math.max(nw,1));
  let t=svgText.replace(/<svg\b([^>]*)>/,(m,a)=>'<svg'+a.replace(/\s(width|height)="[^"]*"/g,'')+` width="${nw*scale}" height="${nh*scale}"`+(/xmlns=/.test(a)?'':' xmlns="http://www.w3.org/2000/svg"')+'>');
  const im=await wxLoadImg(URL.createObjectURL(new Blob([t],{type:'image/svg+xml'})));
  return {bytes:await wxCanvasPng(im,nw*scale,nh*scale),ext:'png',nw,nh};
}

// 縮放過的圖（core/figsize.js）在 Word 裡的寬度（twip）；沒縮放過回傳 0。計算證明題的圖寬是占方格的寬度
function wxFitW(img,ctx){
  const w=parseFloat(img.dataset.fitw)||0,grid=w&&img.closest('.pv-calc');
  return w*ctx.W/(grid&&grid.classList.contains('c2')?2:1);
}
function wxImgSize(img,info,ctx,boxW){
  let wtw;const st=wxStyleAttr(img,'width');
  if(wxFitW(img,ctx))wtw=wxFitW(img,ctx);
  else if(/em$/.test(st))wtw=wxNum(st)*WX_EM;
  else if(/%$/.test(st))wtw=wxNum(st)/100*(boxW||ctx.W);
  else wtw=info.nw*15*0.75;
  const cap=boxW||ctx.W;if(wtw>cap)wtw=cap;
  const cx=wxEmu(wtw),cy=Math.round(cx*info.nh/info.nw);
  return [cx,cy];
}

function wxDrawing(info,cx,cy,anchor,ctx){
  const id=ctx.nextId++;
  const gr=`<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="圖${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${info.rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
  if(anchor)return `<w:r><w:drawing><wp:anchor distT="0" distB="45720" distL="144000" distR="0" simplePos="0" relativeHeight="${251650000+id}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="0"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="margin"><wp:align>right</wp:align></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapSquare wrapText="left"/><wp:docPr id="${id}" name="圖${id}"/><wp:cNvGraphicFramePr/>${gr}</wp:anchor></w:drawing></w:r>`;
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="圖${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>${gr}</wp:inline></w:drawing></w:r>`;
}

// © math.epi
function wxImgRun(img,ctx,anchor,boxW){
  const info=ctx.imgs.get(img);if(!info)return '';
  const [cx,cy]=wxImgSize(img,info,ctx,boxW);
  return wxDrawing(info,cx,cy,anchor,ctx);
}