/* ============================================================
 * 匯入 Word｜舊版 .doc → 和 .docx 一樣的零件
 * ------------------------------------------------------------
 * docParts(bytes) 讀二進位的 .doc，回傳和 docxUnzip 相同的東西：{'word/document.xml':bytes, …}，後面就能共用
 * docxLines、docxParse。只取讀題目要用的：文字、上下標、底線、紅字、自動編號、表格、MathType、圖片。
 * 版面、頁首頁尾、註腳不讀。欄位位置依微軟公開的 [MS-DOC]、[MS-ODRAW] 規格。
 * Word 圖框（Word.Picture.8）本身也是一份小 .doc，docxLines 用同一支程式把裡面的文字和算式讀出來。
 * ============================================================ */

/** 複合檔（OLE）→ {root:{名稱:項目}, kids(項目), get(項目)→bytes} */
function cfbOpen(u8){
  const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),u32=p=>p+4<=u8.length?dv.getUint32(p,true):0xFFFFFFFE;
  if(u8.length<512||dv.getUint32(0,true)!==0xE011CFD0)return null;
  const ss=1<<dv.getUint16(30,true),mss=1<<dv.getUint16(32,true),off=n=>(n+1)*ss,END=0xFFFFFFFA;
  const fs=[];for(let i=0;i<109;i++){const s=u32(76+i*4);if(s<END)fs.push(s);}
  for(let d=u32(68),g=0;d<END&&g<5000;g++){for(let i=0;i<ss/4-1;i++){const s=u32(off(d)+i*4);if(s<END)fs.push(s);}d=u32(off(d)+ss-4);}
  const table=secs=>{const t=[];secs.forEach(s=>{for(let i=0;i<ss/4;i++)t.push(u32(off(s)+i*4));});return t;};
  const chain=(s,t)=>{const r=[];for(;s<END&&r.length<=t.length;s=t[s])r.push(s);return r;};
  const join=(a,n)=>{const o=new Uint8Array(n);let p=0;for(const x of a){if(p>=n)break;o.set(x.subarray(0,Math.min(x.length,n-p)),p);p+=x.length;}return o;};
  const fat=table(fs),read=(s,n)=>join(chain(s,fat).map(k=>u8.subarray(off(k),off(k)+ss)),n),dirs=[];
  for(const s of chain(u32(48),fat))for(let p=off(s);p<off(s)+ss&&p+128<=u8.length;p+=128){
    const n=dv.getUint16(p+64,true);let name='';for(let i=0;i<n/2-1;i++)name+=String.fromCharCode(dv.getUint16(p+i*2,true));
    dirs.push({name,type:u8[p+66],l:u32(p+68),r:u32(p+72),c:u32(p+76),start:u32(p+116),size:u32(p+120)});
  }
  if(!dirs.length)return null;
  const mini=read(dirs[0].start,Math.min(dirs[0].size,u8.length)),mfat=table(chain(u32(60),fat));
  const kids=e=>{const o={},st=[e.c],seen=new Set();while(st.length){const i=st.pop();if(i>=dirs.length||seen.has(i))continue;seen.add(i);o[dirs[i].name]=dirs[i];st.push(dirs[i].l,dirs[i].r);}return o;};
  const get=e=>{const n=Math.min(e.size,u8.length);return n>=u32(56)?read(e.start,n):join(chain(e.start,mfat).map(s=>mini.subarray(s*mss,(s+1)*mss)),n);};
  return {root:kids(dirs[0]),kids,get};
}

/** 圖片記錄（OfficeArtBlip）→ {ext, data, z:要解壓縮}；不是圖片回傳 null。 */
function docBlip(d,p){
  if(p+8>d.length)return null;
  const dv=new DataView(d.buffer,d.byteOffset,d.byteLength),inst=dv.getUint16(p,true)>>4,type=dv.getUint16(p+2,true),len=dv.getUint32(p+4,true);
  const ext={0xF01A:'emf',0xF01B:'wmf',0xF01C:'pict',0xF01D:'jpeg',0xF02A:'jpeg',0xF01E:'png',0xF01F:'dib'}[type];if(!ext)return null;
  const two=[0x217,0x3D5,0x46B,0x543,0x6E1,0x6E3,0x6E5,0x7A9].includes(inst),meta=type<=0xF01C;let s=p+8+(two?32:16);
  const z=meta&&d[s+32]===0;s+=meta?34:1;
  return {ext,data:d.subarray(s,Math.min(d.length,p+8+len)),z};
}
/** 走訪 OfficeArt 記錄；fn 回傳 true 表示不用再往裡面找。 */
function docArt(d,p,end,fn){
  const dv=new DataView(d.buffer,d.byteOffset,d.byteLength);end=Math.min(end,d.length);
  while(p+8<=end){const v=dv.getUint16(p,true),t=dv.getUint16(p+2,true),n=dv.getUint32(p+4,true);if(t<0xF000)return;if(!fn(t,v>>4,p+8,n,p)&&(v&15)===15)docArt(d,p+8,p+8+n,fn);p+=8+n;}
}

async function docParts(u8){
  const jobs=[],C=cfbOpen(u8),ent=C&&C.root.WordDocument?docEnt(C,C.root,jobs):null;
  if(!ent)throw new Error('這個 .doc 讀不出內文，請在 Word 用「另存新檔」存成 .docx 再匯入');
  await Promise.all(jobs);return ent;
}
/** .docx 裡的 Word 圖框（Word.Picture.8）先拆成零件，docxLines 才能一次讀完裡面所有算式。 */
async function docFrames(ent){
  const jobs=[];
  for(const k of Object.keys(ent))if(/^word\/embeddings\/.*\.(?:bin|doc)$/i.test(k)){let C=null;try{C=cfbOpen(ent[k]);if(C&&C.root.WordDocument)ent[k]={doc:docEnt(C,C.root,jobs)};}catch(e){}}
  await Promise.all(jobs);return ent;
}

/** 讀一份 .doc（C 複合檔、R 這份文件所在的資料夾）。jobs 收還在解壓縮的圖片。 */
function docEnt(C,R,jobs){
  const W=C.get(R.WordDocument),w=new DataView(W.buffer),flags=w.getUint16(10,true);
  if(w.getUint16(0,true)!==0xA5EC||w.getUint16(2,true)<0xC1)throw new Error('這是 Word 97 以前的檔案，請在 Word 另存成 .docx 再匯入');
  if(flags&0x100)throw new Error('這個 Word 檔有設密碼，請先在 Word 取消密碼再匯入');
  const T=C.get(R[(flags&0x200)?'1Table':'0Table']),t=new DataView(T.buffer);
  const dat=R.Data?C.get(R.Data):new Uint8Array(0),pool=R.ObjectPool?C.kids(R.ObjectPool):{};
  const lc=i=>{const p=0x9A+i*8;return p+8<=0x9A+w.getUint16(0x98,true)*8?{p:w.getUint32(p,true),n:w.getUint32(p+4,true)}:{p:0,n:0};};

  // 文字片段：字的位置 → 檔案位置
  const pcs=[];{const clx=lc(33);let p=clx.p;while(T[p]===1)p+=3+t.getUint16(p+1,true);
    const len=t.getUint32(p+1,true),q=p+5,n=(len-4)/12;
    for(let i=0;i<n;i++){let fc=t.getUint32(q+(n+1)*4+i*8+2,true);const c=!!(fc&0x40000000);fc&=0x3FFFFFFF;pcs.push({a:t.getUint32(q+i*4,true),b:t.getUint32(q+i*4+4,true),fc:c?fc/2:fc,c});}}

  // 屬性：{sprm 代號:值}
  const sprm=g=>{const o={};let i=0;while(i+2<=g.length){const op=g[i]|g[i+1]<<8;i+=2;const s=op>>13;let z=[1,1,2,4,2,2,0,3][s];
    if(s===6)z=op===0xD608?(g[i]|g[i+1]<<8)+1:op===0xC615&&g[i]===255?1+1+g[i+1]*4+1+g[i+2+g[i+1]*4]*3:g[i]+1;
    let v=0;for(let k=Math.min(z,4)-1;k>=0;k--)v=v*256+(g[i+k]||0);i+=z;
    // 屬性太長時另外放在 Data
    if((op===0x6646||op===0x6645)&&v+2<dat.length)Object.assign(o,sprm(dat.subarray(v+2,v+2+(dat[v]|dat[v+1]<<8))));else o[op]=v;}
    return o;};
  const runs=(i,pap)=>{const {p:f,n:l}=lc(i),k=(l-4)/8,R=[];
    for(let a=0;a<k;a++){const pg=(t.getUint32(f+(k+1)*4+a*4,true)&0x3FFFFF)*512,cr=W[pg+511];
      for(let j=0;j<cr;j++){const o=W[pg+(cr+1)*4+j*(pap?13:1)]*2;let g=new Uint8Array(0),istd=0;
        if(o){let s=pg+o;if(pap){let L=W[s++];L=L?L*2-1:W[s++]*2;istd=W[s]|W[s+1]<<8;g=W.subarray(s+2,s+L);}else g=W.subarray(s+1,s+1+W[s]);}
        R.push({a:w.getUint32(pg+j*4,true),b:w.getUint32(pg+j*4+4,true),g:sprm(g),istd});}}
    return R;};
  const CH=runs(12),PA=runs(13,true),none={g:{},istd:0};
  const find=(R,fc)=>{let a=0,b=R.length-1;while(a<=b){const m=(a+b)>>1;if(fc<R[m].a)b=m-1;else if(fc>=R[m].b)a=m+1;else return R[m];}return none;};

  const fonts=[];{let f=lc(15).p;const c=t.getUint16(f,true);f+=4;for(let i=0;i<c;i++){const cb=T[f];let s='';for(let k=f+40;k<f+1+cb;k+=2){const x=T[k]|T[k+1]<<8;if(!x)break;s+=String.fromCharCode(x);}fonts.push(s);f+=cb+1;}}

  // 段落樣式裡的編號（有些考卷的題號設在樣式裡）
  const styles=[];{const {p,n}=lc(1);if(n){const cb=t.getUint16(p,true),cnt=t.getUint16(p+2,true),base=t.getUint16(p+4,true);let q=p+2+cb;
    for(let i=0;i<cnt&&q<p+n;i++){const len=t.getUint16(q,true),s=q+2;q=s+len;if(!len){styles.push(null);continue;}
      const kind=T[s+2]&15,on=t.getUint16(s+2,true)>>4;let u=s+base;u+=2+t.getUint16(u,true)*2+2;if((u-s)&1)u++;
      const x={on,g:{}};if(kind===1){const cu=t.getUint16(u,true);x.g=sprm(T.subarray(u+4,u+2+cu));}styles.push(x);}}}
  const papOf=(r,op)=>{if(r.g[op]!==undefined)return r.g[op];for(let i=r.istd,k=0;k<10&&styles[i];k++,i=styles[i].on)if(styles[i].g[op]!==undefined)return styles[i].g[op];};

  const X=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'');
  const ent={},rel=[],num=docNumbers(T,t,lc(73),lc(74),X);
  let nid=0;
  const media=(b,pt)=>{if(!b)return '';const id='i'+(++nid),nm='image'+nid+'.'+b.ext,path='word/media/'+nm;
    ent[path]=b.data;if(b.z)jobs.push(new Response(new Blob([b.data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(x=>{ent[path]=new Uint8Array(x);},()=>{ent[path]=new Uint8Array(0);}));
    rel.push([id,'media/'+nm]);return '<w:r><w:pict>'+(pt?'<v:shape style="height:'+pt+'pt"/>':'')+'<v:imagedata r:id="'+id+'"/></w:pict></w:r>';};

  // 浮在文字旁的圖：位置（PlcSpa）→ 圖形編號 → 圖片
  const spa=new Map(),shapes=new Map(),store=[];
  {const {p,n}=lc(40),k=(n-4)/30;for(let i=0;i<k;i++)spa.set(t.getUint32(p+i*4,true),t.getUint32(p+(k+1)*4+i*26,true));
    const dg=lc(50);if(dg.n&&spa.size){const end=dg.p+dg.n;let q=dg.p;
      docArt(T,q,q+8+t.getUint32(q+4,true),(ty,inst,s,len)=>{if(ty!==0xF007)return false;
        const at=t.getUint32(s+28,true),name=T[s+33];store.push((len>36+name&&docBlip(T,s+36+name))||(at!==0xFFFFFFFF&&at<W.length?docBlip(W,at):null));return true;});
      q+=8+t.getUint32(q+4,true);
      const shape=(a,len)=>{const sp={id:0,pics:[],text:0,drawn:0};let kind=0;
        docArt(T,a,a+len,(y,k,b)=>{
          if(y===0xF00A){sp.id=t.getUint32(b,true);kind=k;}
          else if(y===0xF00B)for(let i=0;i<k;i++){const op=t.getUint16(b+i*6,true)&0x3FFF,v=t.getUint32(b+i*6+2,true);if(op===0x104&&v)sp.pics.push(v);if(op===0x80&&v)sp.text=1;}
          return true;});
        if(kind&&!sp.pics.length&&!sp.text)sp.drawn=1;return sp;};
      // 每一層群組的第一個圖形代表群組本身；最外層只是整頁的容器，裡面每一個才是一張圖
      const group=(s,e,own,depth)=>{let first=true;docArt(T,s,e,(ty,inst,a,len)=>{
        if(ty===0xF003){group(a,a+len,own,depth+1);first=false;return true;}
        if(ty!==0xF004)return false;
        const sp=shape(a,len);
        if(first&&depth>0&&!own){own=sp;sp.drawn=0;shapes.set(sp.id,sp);}
        else if(own){own.pics.push(...sp.pics);own.drawn+=sp.drawn;own.text+=sp.text;}
        else if(!first)shapes.set(sp.id,sp);
        first=false;return true;});};
      while(q+9<end){q++;const len=t.getUint32(q+4,true);docArt(T,q+8,q+8+len,(ty,inst,a,l)=>{if(ty===0xF003)group(a,a+l,null,0);return true;});q+=8+len;}
    }}
  const floating=cp=>{const s=shapes.get(spa.get(cp));if(!s)return '';
    const pics=s.pics.map(i=>store[i-1]).filter(Boolean);
    return pics.map(b=>media(b)).join('')+(s.drawn&&!pics.length?'<w:r><w:pict><v:imagedata r:id="?"/></w:pict></w:r>':'')+(s.text?'<w:r><w:pict><w:txbxContent>'+X(boxText(spa.get(cp)))+'</w:txbxContent></w:pict></w:r>':'');};
  const ccp=i=>w.getUint32(0x4C+i*4,true),w1252=new TextDecoder('windows-1252');
  const charAt=(pc,cp)=>{const fc=pc.fc+(cp-pc.a)*(pc.c?1:2);return pc.c?w1252.decode(W.subarray(fc,fc+1)):String.fromCharCode(w.getUint16(fc,true));};
  // 文字方塊裡的字另外放在檔案後面
  const boxText=lid=>{const {p,n}=lc(56),k=(n-4)/26,base=ccp(0)+ccp(1)+ccp(2)+ccp(3)+ccp(4)+ccp(5);
    for(let i=0;i<k;i++)if(t.getUint32(p+(k+1)*4+i*22+14,true)===lid){let s='';const a=base+t.getUint32(p+i*4,true),b=base+t.getUint32(p+i*4+4,true);
      for(const pc of pcs)for(let cp=Math.max(a,pc.a);cp<Math.min(b,pc.b)&&s.length<300;cp++)s+=charAt(pc,cp);return s.replace(/[\u0000-\u001f]+/g,' ');}
    return '';};

  let body='',para='',cur='',ck='',fld=[],tbl=false,row='',cell='';
  const flush=()=>{if(cur)para+='<w:r><w:rPr>'+ck+'</w:rPr><w:t xml:space="preserve">'+X(cur)+'</w:t></w:r>';cur='';};
  const field=(i,s)=>'<w:r><w:fldChar w:fldCharType="'+i+'"/></w:r>'+(s?'<w:r><w:instrText>'+X(s)+'</w:instrText></w:r>':'');
  const endPara=(mark,pr)=>{
    flush();const inTbl=!!pr.g[0x2416]||mark===7,ilfo=papOf(pr,0x460B),lvl=papOf(pr,0x260A)||0;
    const p='<w:p><w:pPr>'+(ilfo&&ilfo<0x7FF?'<w:numPr><w:ilvl w:val="'+lvl+'"/><w:numId w:val="'+ilfo+'"/></w:numPr>':'')+'</w:pPr>'+para+'</w:p>',empty=!para;para='';
    if(!inTbl){if(tbl!==false){body+='<w:tbl>'+tbl+(row?'<w:tr>'+row+'</w:tr>':'')+'</w:tbl>';tbl=false;row=cell='';}body+=p;return;}
    if(tbl===false)tbl='';
    if(mark===7&&pr.g[0x2417]){tbl+='<w:tr>'+row+'</w:tr>';row=cell='';return;}
    if(!(mark===7&&empty&&cell))cell+=p;
    if(mark===7){row+='<w:tc>'+cell+'</w:tc>';cell='';}
  };
  let ole=0;const end=ccp(0);
  for(const pc of pcs)for(let cp=pc.a;cp<Math.min(pc.b,end);cp++){
    const fc=pc.fc+(cp-pc.a)*(pc.c?1:2);let c=charAt(pc,cp);const g=find(CH,fc).g,k=c.charCodeAt(0),spec=g[0x855],F=fld[fld.length-1];
    if(k===0x13&&spec){flush();fld.push({i:'',s:0});continue;}
    if(k===0x14&&spec){flush();if(F){F.s=1;
      if(/^\s*(?:EMBED|LINK)/i.test(F.i)){const st=pool['_'+g[0x6A03]];
        if(st){const o=C.kids(st),nm='embeddings/o'+(++ole)+'.bin';let hit=null;
          if(o['Equation Native'])hit={eq:C.get(o['Equation Native'])};
          else if(o.WordDocument){try{hit={doc:docEnt(C,o,jobs)};}catch(e){}}
          if(hit){F.skip=para.length;F.ole='<w:r><w:object><o:OLEObject ProgID="'+(hit.eq?'Equation':'Word.Picture')+'" r:id="o'+ole+'"/>';ent['word/'+nm]=hit;rel.push(['o'+ole,nm]);}}}}
      continue;}
    if(k===0x15&&spec){flush();const f=fld.pop();
      if(f&&f.ole){const pic=/<v:imagedata[^>]*>/.exec(para.slice(f.skip));para=para.slice(0,f.skip)+f.ole+(pic?pic[0]:'')+'</w:object></w:r>';}   // 後面那張是物件印出來的樣子
      if(f&&/^\s*eq\b/i.test(f.i))para+=field('begin',f.i)+field('end');continue;}
    if(F&&!F.s){F.i+=c;continue;}
    if(g[0x6A09]!==undefined&&(spec||k===0x28)){flush();para+='<w:r><w:sym w:font="'+X(fonts[g[0x6A09]&0xFFFF]||'')+'" w:char="'+(g[0x6A09]>>>16).toString(16)+'"/></w:r>';continue;}
    if(k===1&&spec){flush();const at=g[0x6A03];if(at!==undefined&&!g[0x80A]&&at+6<dat.length){const dv=new DataView(dat.buffer),len=dv.getInt32(at,true);let hit=null;
      docArt(dat,at+dv.getUint16(at+4,true),at+len,(ty,inst,a,l,p0)=>{if(ty===0xF007){const m=dat[a+33];hit=hit||docBlip(dat,a+36+m);return true;}if(ty>=0xF01A&&ty<=0xF02A){hit=hit||docBlip(dat,p0);return true;}return false;});
      para+=hit?media(hit,Math.round(dv.getInt16(at+30,true)*dv.getUint16(at+34,true)/2000)/10):'<w:r><w:pict><v:imagedata r:id="?"/></w:pict></w:r>';}continue;}
    if(k===8&&spec){flush();para+=floating(cp);continue;}
    if(k===13||k===7||k===12){endPara(k,find(PA,fc));continue;}
    if(k===11||k===14){flush();para+='<w:r><w:br/></w:r>';continue;}
    if(k===30){c='-';}else if(k<32&&k!==9)continue;
    if(k===9)c='\u3000';
    const f=fonts[g[0x4A4F]]||'';
    if(k>=0xF020&&k<=0xF0FF){flush();para+='<w:r><w:sym w:font="'+X(fonts[g[0x4A51]]||f)+'" w:char="'+k.toString(16)+'"/></w:r>';continue;}
    if(g[0x83C])continue;   // 隱藏文字
    const va=g[0x2A48],co=g[0x6870],red=(co!==undefined&&(co&0xFFFFFF)===0xFF)||g[0x2A42]===6;
    const nk=(red?'<w:color w:val="FF0000"/>':'')+(g[0x2A3E]?'<w:u w:val="single"/>':'')+(va===1?'<w:vertAlign w:val="superscript"/>':va===2?'<w:vertAlign w:val="subscript"/>':'');
    if(nk!==ck){flush();ck=nk;}cur+=c;
  }
  if(cur||para)endPara(13,none);
  if(tbl!==false)body+='<w:tbl>'+tbl+(row?'<w:tr>'+row+'</w:tr>':'')+'</w:tbl>';
  const te=new TextEncoder(),ns=' xmlns:w="w" xmlns:r="r" xmlns:o="o" xmlns:v="v"';
  ent['word/document.xml']=te.encode('<w:document'+ns+'><w:body>'+body+'</w:body></w:document>');
  ent['word/numbering.xml']=te.encode('<w:numbering'+ns+'>'+num+'</w:numbering>');
  ent['word/_rels/document.xml.rels']=te.encode('<Relationships>'+rel.map(r=>'<Relationship Id="'+r[0]+'" Target="'+r[1]+'"/>').join('')+'</Relationships>');
  return ent;
}

/** 自動編號：.doc 的清單 → numbering.xml 的內容（清單編號就是段落屬性裡的 ilfo）。 */
function docNumbers(T,t,lst,lfo,X){
  if(!lst.n||!lfo.n)return '';
  const NFC={0:'decimal',1:'upperRoman',2:'lowerRoman',3:'upperLetter',4:'lowerLetter',18:'decimalEnclosedCircle',23:'bullet',255:'none'};
  const fmt=n=>NFC[n]||((n>=33&&n<=39)||n===10?'taiwaneseCounting':'decimal');let o='';
  const level=(q,i)=>{const start=t.getInt32(q,true),nfc=T[q+4],cc=T[q+24],cp=T[q+25];let p=q+28+cc+cp;const n=t.getUint16(p,true);p+=2;let s='';
    for(let k=0;k<n&&k<60;k++){const c=t.getUint16(p+k*2,true);s+=c<9?'%'+(c+1):String.fromCharCode(c);}
    return {end:p+n*2,xml:'<w:lvl w:ilvl="'+i+'"><w:start w:val="'+start+'"/><w:numFmt w:val="'+fmt(nfc)+'"/><w:lvlText w:val="'+X(s)+'"/></w:lvl>'};};
  const c=t.getUint16(lst.p,true),ls=[];for(let i=0;i<c;i++){const q=lst.p+2+i*28;ls.push({id:t.getUint32(q,true),one:T[q+26]&1});}
  let q=lst.p+lst.n;
  for(const l of ls){let x='';for(let i=0;i<(l.one?1:9)&&q+30<T.length;i++){const v=level(q,i);x+=v.xml;q=v.end;}o+='<w:abstractNum w:abstractNumId="'+l.id+'">'+x+'</w:abstractNum>';}
  const m=t.getUint32(lfo.p,true);q=lfo.p+4+m*16;
  for(let i=0;i<m;i++){const b=lfo.p+4+i*16,id=t.getUint32(b,true),k=T[b+12];let ov='';q+=4;
    for(let j=0;j<k&&q+8<=T.length;j++){const st=t.getInt32(q,true),f=t.getUint32(q+4,true);q+=8;if(f&32)q=level(q,0).end;else if(f&16)ov+='<w:lvlOverride w:ilvl="'+(f&15)+'"><w:startOverride w:val="'+st+'"/></w:lvlOverride>';}
    o+='<w:num w:numId="'+(i+1)+'"><w:abstractNumId w:val="'+id+'"/>'+ov+'</w:num>';}
  return o;
}
