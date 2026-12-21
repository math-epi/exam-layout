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

async function wxPrepImage(img,ctx){
  let bytes=null,ext='png',nw=0,nh=0;
  try{
    const id=img.getAttribute('data-figsvg');
    let svgText=null;
    if(id){const f=findFig(id);const sv=f?figSvg(f):'';if(sv){
      let frac=1,dg=false;for(let n=img;n;n=n.parentElement)if(n.classList.contains('dgm')||n.classList.contains('dgfig')){frac*=(parseFloat(n.style.width)||100)/100;dg=true;}
      const cell=!dg&&img.closest('.figit');
      const r=await figDraw(f,dg?frac*ctx.W*0.95/WX_EM:0,cell&&cell.dataset.w?parseFloat(cell.dataset.w)/100*ctx.W*0.9/WX_EM:0);
      if(r&&!dg&&/em$/.test(img.style.width))img.style.width=dgR(r.wem)+'em';
      svgText=r?new XMLSerializer().serializeToString(r.el):sv;
    }}
    const src=img.getAttribute('src')||'';
    if(!svgText&&/^data:image\/svg\+xml/.test(src))svgText=decodeURIComponent(src.replace(/^data:image\/svg\+xml[^,]*,/,''));
    if(svgText){
      const vb=/viewBox="[\d.\-]+[\s,]+[\d.\-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/.exec(svgText);
      nw=vb?parseFloat(vb[1]):300;nh=vb?parseFloat(vb[2]):150;
      const scale=Math.min(4,2400/Math.max(nw,1));
      let t=svgText.replace(/<svg\b([^>]*)>/,(m,a)=>'<svg'+a.replace(/\s(width|height)="[^"]*"/g,'')+` width="${nw*scale}" height="${nh*scale}"`+(/xmlns=/.test(a)?'':' xmlns="http://www.w3.org/2000/svg"')+'>');
      const im=await wxLoadImg(URL.createObjectURL(new Blob([t],{type:'image/svg+xml'})));
      bytes=await wxCanvasPng(im,nw*scale,nh*scale);
    }else if(/^data:image\/(png|jpe?g)/i.test(src)){
      bytes=dataUrlBytes(src);ext=/jpe?g/i.test(src.slice(0,20))?'jpeg':'png';
      const im=await wxLoadImg(src);nw=im.naturalWidth;nh=im.naturalHeight;
    }
  }catch(e){bytes=null;}
  if(!bytes||!nw||!nh)return;
  const n=ctx.media.length+1;
  ctx.media.push({name:`image${n}.${ext}`,data:bytes,ext});
  ctx.imgs.set(img,{rid:'rIdImg'+n,nw,nh});
}

function wxImgSize(img,info,ctx,boxW){
  let wtw;const st=wxStyleAttr(img,'width');
  if(/em$/.test(st))wtw=wxNum(st)*WX_EM;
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