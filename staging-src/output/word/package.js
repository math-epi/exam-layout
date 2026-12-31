/* ============================================================
 * 輸出｜Word（Word 檔案封裝）
 * ------------------------------------------------------------
 * 樣式表、設定、頁首頁尾，以及把所有部分組成 .docx（zip）的 wxBuildDocx。
 * Word 匯出的整體流程：預覽的 HTML → wxBuildDocx（package.js）→ wxBlocks／wxHeader…（flow.js、exam.js）→ 文字、圖、數學式（text.js、image.js、math.js）。
 * ============================================================ */

const WX_STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="${WX_FONT_EA}" w:cs="Times New Roman"/><w:sz w:val="${WX_SZ}"/><w:szCs w:val="${WX_SZ}"/><w:lang w:val="en-US" w:eastAsia="zh-TW" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
const WX_SETTINGS=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:zoom w:percent="100"/><w:defaultTabStop w:val="480"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:doNotExpandShiftReturn/><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><m:mathPr><m:mathFont m:val="Cambria Math"/><m:brkBin m:val="before"/><m:brkBinSub m:val="--"/><m:smallFrac m:val="0"/><m:dispDef/><m:lMargin m:val="0"/><m:rMargin m:val="0"/><m:defJc m:val="centerGroup"/><m:wrapIndent m:val="1440"/><m:intLim m:val="subSup"/><m:naryLim m:val="undOvr"/></m:mathPr></w:settings>`;
const WX_NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';

function wxHF(F,keys,W){
  const slot=k=>String(F[k]||'').trim()?noBox(F[k]):'';
  const t=keys.map(slot);if(!t.some(Boolean))return null;
  const runs=x=>x.split(/(【頁碼】|【總頁數】)/).map(p=>p==='【頁碼】'?wxField('PAGE','1',{sz:18}):p==='【總頁數】'?wxField('NUMPAGES','1',{sz:18}):wxRun(p,{sz:18})).join('');
  const body=runs(t[0])+WX_TAB+runs(t[1])+WX_TAB+runs(t[2]);
  return wxP(body,{tabs:`<w:tab w:val="center" w:pos="${Math.round(W/2)}"/><w:tab w:val="right" w:pos="${W}"/>`,line:240},null);
}

// © math.epi
async function wxBuildDocx(ver){
  WX_K=bodyK();WX_SZ=Math.round(22*WX_K);WX_EM=220*WX_K;WX_FIXED=false;
  try{return await wxBuildDocx0(ver);}finally{WX_K=1;WX_SZ=22;WX_EM=220;WX_FIXED=false;}
}
// 把目前預覽轉成一份 .docx：預覽 HTML → 版面資料 → 轉換內容 → 組出各個 XML 部件 → 打包成 zip
async function wxBuildDocx0(ver){
  const root=wxPreviewRoot(ver);
  const pg=wxPageGeometry(S.cfg);
  const ctx=wxDocContext(S.cfg,pg);
  await wxPrepareContent(root,ctx);
  ctx.hasSheet=!!root.querySelector('.pv-pb.as-start');
  const body=wxBlocks(root,{},ctx).join('');
  const F=getHF(S.cfg),hdrP=wxHF(F,['hl','hc','hr'],ctx.W),ftrP=wxHF(F,['fl','fc','fr'],ctx.W);
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${WX_NS}><w:body>${body}${wxSectPr(hdrP,ftrP,pg)}</w:body></w:document>`;
  const blob=makeZip(wxPackageFiles(doc,ctx,hdrP,ftrP));
  return new Blob([blob],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
// 用指定版本（學生版／解答版）建立預覽 DOM，建完立刻還原目前版本
function wxPreviewRoot(ver){
  const cur=verOf();setVer(ver);
  try{return buildPreview();}finally{setVer(cur);}
}
// 紙張大小與邊界（單位 twip：1 mm ≈ 56.693）
function wxPageGeometry(C){
  const mm=(typeof PAPER_MM!=='undefined'&&PAPER_MM[C.paper])||[210,297];
  return {pgW:Math.round(mm[0]*56.693),pgH:Math.round(mm[1]*56.693),mL:Math.round(13*56.693),mT:Math.round(12*56.693)};
}
// 轉換過程共用的狀態：可用寬度、數學式與圖片的暫存、行距
function wxDocContext(C,pg){
  const ctx={W:pg.pgW-2*pg.mL,H:pg.pgH-2*pg.mT,mml:new Map(),mathPics:new Map(),imgs:new Map(),media:[],nextId:1,pendingFig:null,openFig:null,pbNext:false,line:Math.max(240,Math.round(240*(wxNum(C.lineSpacing,1.5)||1.5)))};
  ctx.line=Math.min(ctx.line,420);
  return ctx;
}
// 轉換前的準備（需要非同步）：全部數學式轉成 MathML、全部圖片轉成 PNG，並估算答案欄縮排
async function wxPrepareContent(root,ctx){
  const maths=wxCollectMath(root);
  await Promise.all([...maths.entries()].map(async([k,[tex,disp]])=>{ctx.mml.set(k,await wxTexToMml(tex,disp));}));
  for(const [k,[tex,disp]] of maths){const doc=ctx.mml.get(k);if(doc&&wxNeedsPicture(doc))await wxPrepMathPic(k,tex,disp,ctx);}

  for(const im of [...root.querySelectorAll('img')])await wxPrepImage(im,ctx);
  ctx.hangA=Math.max(560,Math.max(0,...[...root.querySelectorAll('.pvq>.a')].map(a=>a.textContent.trim().length))*150+560);
}
// 頁面設定：紙張、邊界、頁首頁尾的參照
function wxSectPr(hdrP,ftrP,pg){
  const {pgW,pgH,mL,mT}=pg;
  return `<w:sectPr>${hdrP?'<w:headerReference w:type="default" r:id="rIdHd"/>':''}${ftrP?'<w:footerReference w:type="default" r:id="rIdFt"/>':''}<w:pgSz w:w="${pgW}" w:h="${pgH}"/><w:pgMar w:top="${mT}" w:right="${mL}" w:bottom="${mT}" w:left="${mL}" w:header="480" w:footer="480" w:gutter="0"/></w:sectPr>`;
}
// [Content_Types].xml：各部件的類型
function wxContentTypes(ctx,hdrP,ftrP){
  const imgExts=[...new Set(ctx.media.map(x=>x.ext))];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${imgExts.map(e=>`<Default Extension="${e}" ContentType="image/${e}"/>`).join('')}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>${hdrP?'<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>':''}${ftrP?'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>':''}</Types>`;
}
// 根目錄的關聯檔 _rels/.rels
const WX_ROOT_RELS=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
// word/_rels/document.xml.rels：樣式、設定、頁首頁尾、圖片的關聯
function wxDocRels(ctx,hdrP,ftrP){
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSe" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>${hdrP?'<Relationship Id="rIdHd" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>':''}${ftrP?'<Relationship Id="rIdFt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>':''}${ctx.media.map((m,i)=>`<Relationship Id="rIdImg${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join('')}</Relationships>`;
}
// zip 裡的所有檔案；沒有頁首／頁尾就不放對應的檔
function wxPackageFiles(doc,ctx,hdrP,ftrP){
  const enc=new TextEncoder();
  const ct=wxContentTypes(ctx,hdrP,ftrP),drels=wxDocRels(ctx,hdrP,ftrP),rels=WX_ROOT_RELS;
  return [{name:'[Content_Types].xml',data:enc.encode(ct)},{name:'_rels/.rels',data:enc.encode(rels)},{name:'word/document.xml',data:enc.encode(doc)},{name:'word/_rels/document.xml.rels',data:enc.encode(drels)},{name:'word/styles.xml',data:enc.encode(WX_K===1?WX_STYLES:WX_STYLES.replace('<w:sz w:val="22"/><w:szCs w:val="22"/>',`<w:sz w:val="${WX_SZ}"/><w:szCs w:val="${WX_SZ}"/>`))},{name:'word/settings.xml',data:enc.encode(WX_SETTINGS)},...(hdrP?[{name:'word/header1.xml',data:enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${WX_NS}>${hdrP}</w:hdr>`)}]:[]),...(ftrP?[{name:'word/footer1.xml',data:enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${WX_NS}>${ftrP}</w:ftr>`)}]:[]),...ctx.media.map(m=>({name:'word/media/'+m.name,data:m.data}))];
}
