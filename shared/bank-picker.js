/*! 掛載題庫（考卷、講義共用） v2.8.24　© math.epi
   這是建置產物，不要直接改。原始檔在 math-epi/exam-layout 的 staging-src/bank/，改完執行 node tools/build-bank.js。 */
window.BankPicker=function(BANK_HOST){
const {h,GD_ON,GD_API,GD_API_KEY,gdLoad,gdToken,gdFetch,gdErrText,gdPick}=BANK_HOST,DEMO='';
document.head.append(h('style',{id:'bankCss'},"#bankDlg,#lockDlg,#cloudDlg,#seenDlg{--b-ebf4f3:#ebf4f3;--b-ecf2f9:#ecf2f9;--b-eef0f4:#eef0f4;--b-f0eff7:#f0eff7;--b-f6f2ea:#f6f2ea;--b-f7eef0:#f7eef0;--b-f7f0ea:#f7f0ea;--b-fff4e0:#fff4e0;--b-ffffff:#ffffff;--t-1f2430:#1f2430}\nhtml.bkdark #bankDlg,html.bkdark #lockDlg,html.bkdark #cloudDlg,html.bkdark #seenDlg{--b-ebf4f3:var(--soft);--b-ecf2f9:var(--soft);--b-eef0f4:var(--soft);--b-f0eff7:var(--soft);--b-f6f2ea:var(--soft);--b-f7eef0:var(--soft);--b-f7f0ea:var(--soft);--b-fff4e0:var(--soft);--b-ffffff:var(--panel);--t-1f2430:var(--ink)}\n/* 掛載題庫的視窗。深色標題列與底部列固定用自己的顏色；中間跟著工作台的淺色／深色。 */\n#bankDlg,#mkDlg,#anDlg{--bk-deep:#0D1A33;--bk-deep2:#14284D;--bk-glow:#5CC8F2;--bk-on:#EAF2FF;--bk-dim:#9FB4D6;--bk-sel:#1F6FEB;--bk-tint:#EEF5FF;--bk-pane:#F3F6FB;--bk-card:#fff;\n  --bk-easy:#0B7F73;--bk-mid:#2160C4;--bk-hard:#B4400F;--bk-none:#667085}\nhtml.bkdark #bankDlg,html.bkdark #mkDlg,html.bkdark #anDlg{--bk-sel:#6AA8FF;--bk-tint:#17294A;--bk-pane:#111927;--bk-card:#182234;--bk-easy:#4FD1BF;--bk-mid:#86B4FF;--bk-hard:#FFA06B;--bk-none:#A3AEC2}\n#bankDlg>div{display:flex;flex-direction:column;overflow:hidden!important;padding:0!important;height:100%;border-radius:14px!important;background:var(--bk-card)!important;color:var(--ink)!important;line-height:1.6!important;font-variant-numeric:tabular-nums}\n#bankDlg :focus-visible{outline:2px solid var(--bk-sel);outline-offset:2px}\n#bankDlg .bkhead :focus-visible,#bankDlg .bkfoot :focus-visible{outline-color:var(--bk-glow)}\n\n.bkhead,.bkfoot{flex:none;background:var(--bk-deep);color:var(--bk-on)}\n.bkhead{display:flex;align-items:center;gap:14px 28px;flex-wrap:wrap;padding:14px 20px;border-bottom:2px solid var(--bk-glow);\n  background:linear-gradient(90deg,var(--bk-deep) 30%,transparent),repeating-linear-gradient(0deg,rgba(159,180,214,.13) 0 1px,transparent 1px 14px),repeating-linear-gradient(90deg,rgba(159,180,214,.13) 0 1px,transparent 1px 14px),var(--bk-deep2)}\n.bkhead h2{margin:0;font-size:20px;line-height:1.2;font-weight:700;letter-spacing:.02em}\n.bkhead .bksafe{display:block;margin-top:3px;font-size:12.5px;font-weight:400;letter-spacing:0;color:var(--bk-dim)}\n.bkstats{display:flex;gap:24px;margin:0 auto 0 0}.bkstats div{display:flex;align-items:baseline;gap:7px}\n.bkstats dt{font-size:12.5px;color:var(--bk-dim)}.bkstats dd{margin:0;font-size:22px;line-height:1;font-weight:600}.bkstats .on dd{color:var(--bk-glow)}\n.bkhead .addrow{margin-left:auto}\n#bankDlg .bkghost{background:rgba(255,255,255,.07);border-color:rgba(159,180,214,.45);color:var(--bk-on)}#bankDlg .bkghost:hover{background:rgba(255,255,255,.16);border-color:var(--bk-glow)}\n#bankDlg .bkgo{background:var(--bk-glow);border-color:var(--bk-glow);color:#07162E;font-weight:700}#bankDlg .bkgo:hover{background:#86D8F7;border-color:#86D8F7}\n#bankDlg .btn:disabled{opacity:.42;cursor:default}\n#bankMsg{flex:none;padding:7px 20px;font-size:13px;background:var(--bk-tint);border-bottom:1px solid var(--line)}#bankMsg:empty{display:none}#bankMsg.bad{color:var(--danger);font-weight:500}\n\n.bkpanes{flex:1;min-height:0;display:grid;grid-template-columns:392px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}\n.bkpane{overflow:auto;min-width:0}.bkside{background:var(--bk-pane);border-right:1px solid var(--line);padding:16px 18px 20px}.bkmain{padding:0 20px 20px}\n.bkpanes.empty{grid-template-columns:minmax(0,1fr)}.bkpanes.empty .bkside{border:0;display:grid;place-items:center}\n#bankMounts{width:100%}.bkpanes.empty #bankMounts{width:min(520px,100%)}\n.bkdrop{width:min(520px,100%);padding:44px 28px;border:1.5px dashed var(--bk-sel);border-radius:14px;background:var(--bk-card);text-align:center}\n.bkdrop b{display:block;font-size:19px;margin-bottom:6px}.bkdrop p{margin:0 0 18px;color:var(--muted)}\n#bankDlg.over .bkpanes{box-shadow:inset 0 0 0 3px var(--bk-sel)}\n\n.bkh{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:22px 0 8px;font-size:15px;font-weight:700}\n.bkmount{display:flex;gap:10px;align-items:center;padding:8px 10px 8px 12px;margin-bottom:6px;border:1px solid var(--line);border-radius:9px;background:var(--bk-card);font-size:13.5px;line-height:1.45}\n.bkmount>span:first-child{flex:1;min-width:0}.bkmount small{display:block;color:var(--muted);font-size:12.5px}\n#bankMounts:has(.bknetp){width:min(820px,100%)!important}\n.bknetp table{width:100%;border-collapse:separate;border-spacing:5px;table-layout:fixed}.bknetp th{font-size:14px;font-weight:600;padding:2px 4px}.bknetp th:first-child{width:128px;text-align:left}\n.bknetp th button{border:0;background:none;padding:6px 4px;border-radius:6px;font:inherit;color:inherit;text-align:left;cursor:pointer}.bknetp th button:hover{background:var(--bk-tint);color:var(--bk-sel)}.bknetp td{padding:0;vertical-align:top}.bknetp tbody th{vertical-align:top;padding-top:4px}\n.bknetc{display:flex;gap:8px;align-items:center;min-height:38px;padding:5px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bk-card);font-size:13.5px;line-height:1.35;cursor:pointer}.bknetc+.bknetc{margin-top:4px}\n.bknetc:hover{border-color:var(--bk-sel)}.bknetc:has(input:checked){border-color:var(--bk-sel);background:var(--bk-tint);box-shadow:inset 0 0 0 1px var(--bk-sel)}.bknetc input{width:16px;height:16px;flex:none;margin:0;accent-color:var(--bk-sel)}.bknetc small{display:block;font-size:12.5px;color:var(--muted)}\n.bknetgo{position:sticky;bottom:0;display:flex;justify-content:flex-end;gap:8px;margin-top:8px;padding:12px 0 14px;background:var(--bk-pane);box-shadow:0 20px 0 var(--bk-pane)}\n@media(max-width:640px){.bknetp th:first-child{width:84px}.bknetc{padding:5px 6px;gap:5px}}\n.bktree{max-height:380px;overflow:auto;border:1px solid var(--line);border-radius:9px;background:var(--bk-card);padding:4px 0}\n.bkunit label{display:flex;align-items:center;gap:9px;padding:6px 12px;cursor:pointer}.bkunit label:hover{background:var(--bk-tint)}\n.bkunit input,.bkcard .bkpick{accent-color:var(--bk-sel)}.bkunit input{width:16px;height:16px;flex:none;margin:0}\n.bkunits label{position:relative;padding-left:36px;font-size:14px}.bkunits span{flex:1;min-width:0}.bkunits em{font-style:normal;font-size:12.5px;color:var(--muted)}\n#bankPresets:not(:empty){margin:0 0 20px;padding:12px;border:1px solid var(--line);border-radius:9px;background:var(--bk-card)}#bankPresets .bkh{margin:0 0 8px}#bankPresets .hint{font-weight:400}\n.bkpre{display:grid;gap:6px;max-height:236px;overflow:auto;margin-bottom:10px}.bkpre button{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px;border:1px solid var(--line);border-radius:8px;background:var(--bk-card);padding:7px 12px;text-align:left;font-size:14px;color:var(--ink)}.bkpre b{font-weight:600}.bkpre small{font-size:12.5px;color:var(--muted)}.bkpre button:hover{border-color:var(--bk-sel)}.bkpre button[aria-pressed=true]{border-color:var(--bk-sel);background:var(--bk-tint);box-shadow:inset 0 0 0 1px var(--bk-sel)}.bkpre button[aria-pressed=true] b{color:var(--bk-sel)}\n#bankPreGo{display:flex;width:100%;justify-content:center;margin-top:10px;padding:8px}.bkpref{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.bkpref input{flex:1 1 100%;min-width:0;padding:6px 9px;font-size:14px}\n#bankScope .bkstep{margin-top:0}.bkstep .hint{font-weight:400}.bkstep>span:first-child{display:inline-flex;align-items:center;gap:8px;font-size:16px}.bkstep i{display:grid;place-items:center;width:23px;height:23px;border-radius:50%;background:var(--bk-sel);color:var(--bk-card);font-style:normal;font-size:13.5px}\n#bankMode2{margin-bottom:8px}.bkwhole{display:flex;align-items:center;gap:9px;padding:7px 12px;font-size:14px;cursor:pointer}.bkwhole input{width:16px;height:16px;margin:0;accent-color:var(--bk-sel)}\n.bkbook{border-top:1px solid var(--line)}.bkbook>summary{padding:8px 12px;cursor:pointer;font-size:15px}.bkbook>summary:hover{background:var(--bk-tint)}.bkbook>summary em{float:right;font-style:normal;font-size:12.5px;font-weight:600;color:var(--bk-sel)}.bkbook[open]>summary{background:var(--bk-pane)}\n.bksrc>summary{display:flex;align-items:center;gap:9px}.bksrc>summary::after{content:'';flex:none;width:7px;height:7px;margin:0 3px;border:solid var(--muted);border-width:0 1.5px 1.5px 0;transform:rotate(-45deg)}.bksrc[open]>summary::after{transform:rotate(45deg)}\n.bksrc summary b{flex:1;font-weight:600}.bksrc input{width:16px;height:16px;flex:none;margin:0;accent-color:var(--bk-sel)}#bankSrc .bksrc em{float:none;font-style:normal;font-size:12.5px;font-weight:400;color:var(--muted)}\n.bksrcp{padding:4px 0 6px}.bksrcp+.bksrcp{border-top:1px dashed var(--line)}.bksrcp>b{display:block;padding:4px 12px 0 37px;font-size:13px;color:var(--bk-sel)}.bksrcp label{display:flex;align-items:center;gap:9px;padding:5px 12px 5px 37px;font-size:14px;cursor:pointer}.bksrcp label:hover{background:var(--bk-tint)}.bksrcp label>span{flex:1;min-width:0}.bksrcp .zero{opacity:.55}\n#bankSrc .bktree{max-height:470px}#bankSrcSum{display:block;margin:-2px 0 8px}#bankSrc p{margin:8px 0 0}\n.bkmount label{display:flex;align-items:center;gap:10px;flex:1;min-width:0}.bkmount label:has(input){cursor:pointer}.bkmount label>span{min-width:0}.bkmount label input{width:17px;height:17px;flex:none;margin:0;accent-color:var(--bk-sel)}.bkmount strong{color:var(--bk-sel)}.bkmount.on{border-color:var(--bk-sel);background:var(--bk-tint)}\n.bkavoid{margin:0 0 12px;padding:9px 12px;border:1px solid var(--line);border-radius:9px;background:var(--bk-card);font-size:14px}.bkavoid label{display:flex;align-items:center;gap:9px;padding:3px 0;cursor:pointer}.bkavoid label+label{padding-left:25px;font-size:13.5px}.bkavoid label:has(:disabled){opacity:.5;cursor:default}.bkavoid span{flex:1}.bkavoid em{font-style:normal;font-size:12.5px;color:var(--muted)}.bkavoid input{width:16px;height:16px;margin:0;accent-color:var(--bk-sel)}.bkavoid .btn{margin-top:6px}.bkavoid p{margin:0}\n.bkseen{border:1px solid currentColor;border-radius:4px;padding:0 6px;color:var(--bk-hard);font-weight:600}.bkseen.kin{color:var(--muted);font-weight:400}.bkseenl .bkseenw{display:block}.bkseenl .btn{flex:none}.bkseenl{max-height:46vh;overflow:auto}\n.bkout{margin:8px 0;font-size:13.5px}.bkout summary{padding:4px 2px;cursor:pointer;color:var(--muted)}.bkout .bkmount{opacity:.75}\n.bkask{margin:12vh auto 0;max-width:420px;text-align:center}.bkask b{font-size:19px}.bkask p{color:var(--muted)}\n.bkseg{display:inline-flex;flex-wrap:wrap;border:1px solid var(--line);border-radius:8px;background:var(--bk-card);padding:2px;gap:2px}\n.bkseg button{border:0;background:none;border-radius:6px;padding:4px 11px;font-size:13px;color:var(--muted)}.bkseg button:hover{background:var(--bk-tint);color:var(--ink)}\n.bkseg button[aria-pressed=true],.bkseg button[aria-checked=true]{background:var(--accent);color:var(--accent-ink);font-weight:600}\n#bankVariant{display:flex;margin-top:10px}#bankVariant button{flex:1;white-space:nowrap}\n\n.bktab{width:100%;border-collapse:separate;border-spacing:4px;margin:0 -4px;width:calc(100% + 8px)}.bktab th{font-size:13px;font-weight:600;padding:2px;text-align:center;white-space:nowrap}.bktab tr>th:first-child{text-align:left}\n.bktab td{padding:0;text-align:center}.bkcell{display:flex;align-items:center;border:1px solid var(--line);border-radius:8px;background:var(--bk-card);overflow:hidden}\n.bkcell input{flex:1;width:100%;min-width:0;border:0;background:none;padding:6px 2px 6px 8px;text-align:right;font-size:16px;font-weight:600;-moz-appearance:textfield}.bkcell input::-webkit-inner-spin-button{display:none}\n.bkcell input::placeholder{color:var(--muted);opacity:.55;font-weight:400}.bkcell span{padding-right:8px;font-size:12.5px;color:var(--muted);white-space:nowrap}\n.bktab td{vertical-align:top}.bktab .lv0{color:var(--bk-easy)}.bktab .lv1{color:var(--bk-mid)}.bktab .lv2{color:var(--bk-hard)}.bktab .sum{vertical-align:middle;padding:2px;font-size:14px;font-weight:700}.bktab td>small{display:block;font-size:12.5px;font-weight:700;color:var(--bk-hard)}\n.bktab .bkcell.none{padding:0}.bktab .bkcell input{padding-left:4px}.bktab .bkcell span{padding-right:5px}.bkcell.lack{border-color:var(--bk-hard);box-shadow:inset 0 0 0 1px var(--bk-hard)}.bklack{color:var(--bk-hard)}.bklack:empty{display:none}\n.bkcell.on{border-color:var(--bk-sel);background:var(--bk-tint);box-shadow:inset 0 0 0 1px var(--bk-sel)}.bkcell.none{justify-content:center;padding:6px;color:var(--muted);background:none;border-style:dashed}\n.bkacts{display:grid;gap:8px;margin-top:12px}.bkacts .btn{justify-content:center;padding:9px 12px}\n\n.bkfull{display:flex}.bkfull button{flex:1;white-space:nowrap}\n.bksub{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:16px 0 7px;font-size:13.5px;font-weight:600}.bksub .hint{font-weight:400}\n.bkrows{display:grid;gap:5px}.bkrows label{display:flex;align-items:center;gap:10px;font-size:14px}.bkrows label>span{flex:1;min-width:0}.bkrows .bkcell{flex:none;width:118px}\n.bkname{display:flex;gap:8px;align-items:baseline}.bkname b{flex:none;min-width:28px;color:var(--bk-sel)}.bkname>span{min-width:0}\n.bkspread{margin-top:8px;max-height:236px;overflow:auto;border:1px solid var(--line);border-radius:9px;background:var(--bk-card);padding:7px 12px}.bkspread .bkcell{width:58px}.bkspread em{flex:none;min-width:42px;text-align:right;font-style:normal;font-weight:600}.bkspread em.zero{font-weight:400;color:var(--muted)}\n.bkbars{display:flex;gap:2px;height:6px;margin:9px 0}.bkbars i{border-radius:2px;min-width:0;transition:flex .15s}\n.bkratio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.bkratio label{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:2px 7px}.bkratio b{color:var(--c)}.bkratio small{grid-column:2;min-height:1.5em;text-align:right;font-size:12.5px;color:var(--muted)}\n#bankRatioSum{margin:4px 0 0;color:var(--bk-hard);font-weight:500}#bankRatioSum:empty{display:none}\n.bkdist{margin-top:12px;padding:10px 14px;border:1px solid var(--line);border-radius:11px;background:var(--bk-pane);font-size:13.5px}.bkdist summary{font-weight:700;cursor:pointer}\n.bkdist table{width:100%;max-width:640px;margin-top:6px;border-collapse:collapse}.bkdist th,.bkdist td{padding:4px 8px;border-top:1px solid var(--line);text-align:right;font-weight:400}.bkdist th:first-child{text-align:left}.bkdist tr:first-child>*{border-top:0;font-weight:600}.bkdist td:last-child,.bkdist .sum>*{font-weight:700}.bkdist .pct>*{color:var(--muted);font-weight:400}.bkdist th[colspan]{padding-top:12px;font-weight:600}.bkdist p{margin:8px 0 0}\n\n#bankFilters{position:sticky;top:0;z-index:2;background:var(--bk-card);padding:14px 0 10px;border-bottom:1px solid var(--line)}\n.bkbar{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}.bkbar+.bkbar{margin-top:10px}.bkbar>span{display:inline-flex;align-items:center;gap:8px}.bklab{font-size:13px;color:var(--muted)}\n#bankText{flex:1;min-width:200px;border:1px solid var(--line);border-radius:8px;background:var(--bk-pane);padding:7px 12px;font-size:14.5px}\n.bksw{display:inline-flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer}\n.bksw input{appearance:none;width:34px;height:20px;margin:0;border-radius:10px;background:var(--bk-none);position:relative;cursor:pointer;transition:background .15s}.bksw input::after{content:'';position:absolute;left:3px;top:3px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .15s}\n.bksw input:checked{background:var(--bk-sel)}.bksw input:checked::after{transform:translateX(14px)}\n.bkcount{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:46px}\n\n.bkcard{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 14px;border:1px solid var(--line);border-radius:11px;background:var(--bk-card);padding:13px 16px 15px;margin-bottom:10px;cursor:pointer;transition:border-color .12s,box-shadow .12s}\n.bkcard:hover{border-color:var(--bk-sel)}.bkcard:has(.bkpick:checked){border-color:var(--bk-sel);background:var(--bk-tint);box-shadow:0 0 0 1px var(--bk-sel)}\n.bkcard.used{cursor:default;border-style:dashed;border-color:var(--line)}.bkcard.used .bkbody{opacity:.55}\n.bkcard .bkpick{width:20px;height:20px;margin:2px 0 0}\n.bkmeta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-bottom:8px;font-size:13px;color:var(--muted)}.bkmeta .btn{margin-left:auto}\n.bktype{padding:1px 9px;border-radius:5px;background:var(--tt);color:var(--tc);font-weight:600}html.bkdark .bktype{color:var(--tl)}\n.bklv{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--c)}.bklv i{display:inline-flex;gap:2px}.bklv i b{width:5px;height:12px;border-radius:1px;background:currentColor;opacity:.22}.bklv i b.f{opacity:1}\n.bkstat{border:1px solid var(--line);border-radius:4px;padding:0 6px}.bkstat b{display:inline-block;font-weight:600;color:var(--ink)}\n.bkin{color:var(--ok);font-weight:600}.bktwin{border:1px solid var(--line);border-radius:4px;padding:0 6px}\n.bkbody{overflow-wrap:anywhere;overflow-x:auto;padding-bottom:7px;font-size:15.5px;line-height:1.75}\n.bkfig{text-align:center;margin:8px 0}html.bkdark .bkfig{background:#fff;color:#111;border-radius:8px;padding:8px}.bkfig .pvtbl mjx-container svg{max-width:none!important}\n.bkopts{display:flex;flex-wrap:wrap;gap:6px 28px;margin-top:6px}.bkopt{display:flex;gap:6px;align-items:baseline}.bkopt>span:first-child{color:var(--muted)}\n.bksol{margin-top:12px;padding:10px 14px;border-radius:8px;background:var(--bk-pane);font-size:14.5px}.bkans{display:inline-flex;gap:8px;font-weight:700;color:var(--danger)}\n.bkblank{display:inline-block;width:5em;border-bottom:1px solid currentColor}\n\n.bkfoot{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 20px}\n#bankMix{flex:1;min-width:220px;font-size:13px;color:var(--bk-dim)}#bankMix .bkmix{display:flex;gap:2px;height:6px;margin-bottom:6px;max-width:560px}#bankMix .bkmix i{border-radius:2px;background:var(--c)}\n#bankMix .bkkey{display:flex;flex-wrap:wrap;gap:2px 16px}#bankMix .bkkey span{display:inline-flex;align-items:center;gap:6px;color:var(--bk-on)}#bankMix .bkkey span::before{content:'';width:8px;height:8px;border-radius:2px;background:var(--c)}\n.bkfoot .btn{padding:9px 18px}\n@media(max-width:900px){.bkpanes,.bkpanes.empty{display:block;overflow:auto}.bkpane{overflow:visible}.bkside{border-right:0;border-bottom:1px solid var(--line)}#bankFilters{position:static}.bkstats{order:3;width:100%}.bkhead h2{flex:1}}\n@media(prefers-reduced-motion:reduce){.bkcard,.bksw input,.bksw input::after,.bkbars i{transition:none}}\n/* 出補考卷（makeup.js，只有考卷工作台） */\n#mkDlg>div,#anDlg>div{display:flex;flex-direction:column;overflow:hidden!important;height:100%;padding:0!important}#mkDlg p,#anDlg p{margin:0}\n.mkhd,.mkft{flex:none;display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;padding:12px 20px}.mkhd b{font-size:18px}.mkhd label,.mkft .hint{margin-right:auto}.mkhd label{margin:0 0 0 auto;font-size:14px;cursor:pointer}.mkft{border-top:1px solid var(--line)}\n#mkSum,#anSum{padding:8px 20px 10px;font-size:13.5px;font-weight:600}.mkl{flex:1;overflow:auto;padding:12px 20px;background:var(--bk-pane);border-top:1px solid var(--line)}\n.mkr{display:grid;grid-template-columns:1fr 1fr;margin-bottom:10px;border:1px solid var(--line);border-radius:10px;background:var(--bk-card);overflow:hidden}.mkr>div{min-width:0;padding:10px 14px}.mkr>div+div{border-left:1px solid var(--line)}.mkr[data-how=keep]>div+div{background:var(--bk-pane)}\n.mkr .bkmeta{align-items:center}.mklv{flex:none;display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;padding:0 20px;min-height:36px;font-size:14px}.mklv input{width:56px;padding:4px 6px;text-align:right}.mklv .bkseg button{white-space:nowrap}.mkact select{width:auto;padding:3px 6px;font-size:13px}.mkact{margin-left:auto;display:flex;gap:6px}\n.mkhow{border-radius:5px;padding:1px 8px;font-weight:600;background:var(--bk-tint);color:var(--bk-sel)}.mkhow.kin{color:var(--bk-easy)}.mkhow.near{color:var(--bk-hard)}.mkhow.keep{color:var(--bk-none)}\n@media(max-width:760px){.mkr{grid-template-columns:1fr}.mkr>div+div{border-left:0;border-top:1px solid var(--line)}}\n/* 命題分析表（analysis.js，只有考卷工作台） */\n#anDlg .bkseg button{white-space:nowrap}.antab{width:100%;border-collapse:collapse;background:var(--bk-card);font-size:15px}.antab th,.antab td{border:1px solid var(--line);padding:7px 12px;text-align:center}.antab tbody th{text-align:left;font-weight:500}.antab thead th{background:var(--bk-tint);white-space:nowrap}\n.antab td b{display:block;font-weight:600}.antab small{color:var(--muted);font-size:12.5px}.antab .lv0{color:var(--bk-easy)}.antab .lv1{color:var(--bk-mid)}.antab .lv2{color:var(--bk-hard)}.antab .sum>*{border-top:2px solid var(--ink)}.antab .sum th,.antab .pct th{font-weight:700}.antab .none th{color:var(--bk-hard)}\n.anq{display:grid;grid-template-columns:130px minmax(0,1fr) 250px 92px 68px;gap:4px 12px;align-items:center;margin-bottom:6px;padding:7px 12px;border:1px solid var(--line);border-radius:8px;background:var(--bk-card);font-size:14px}.anq.none{border-color:var(--bk-hard)}.anstem{max-height:2.1em;line-height:2.1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.anq input,.anq select{width:100%;min-width:0;padding:5px 7px;font-size:13.5px}.anq>span{text-align:right;color:var(--muted)}\n@media(max-width:760px){.anq{grid-template-columns:1fr 1fr}.anstem{grid-column:1/-1}}\n.toast{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:90;background:#1B2230;color:#fff;border-radius:10px;padding:8px 12px;display:flex;gap:10px;align-items:center;font-size:13.5px;max-width:92vw;box-shadow:0 8px 24px rgba(0,0,0,.35)}\n.addrow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}\n"));
function modalBox(id,label,onClose,kids,width){
  const from=document.activeElement;
  const close=()=>{ov.remove();document.removeEventListener('keydown',key,true);if(from&&from.isConnected)from.focus({preventScroll:true});if(onClose)onClose();};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
  const ov=h('div',{id,role:'dialog','aria-modal':'true','aria-label':label,style:'position:fixed;inset:0;background:rgba(24,30,46,.75);z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px 16px calc(var(--stagebar,0px) + 16px)'},
    h('div',{style:`background:var(--b-ffffff);color:var(--t-1f2430);border-radius:12px;max-width:${width||560}px;width:100%;max-height:100%;overflow:auto;padding:18px 22px;line-height:1.7;box-shadow:0 10px 40px rgba(0,0,0,.35)`},...kids(()=>close())));
  document.body.append(ov);document.addEventListener('keydown',key,true);
  return {ov,close};
}
function toast(msg,undo,act){
  document.querySelectorAll('.toast').forEach(n=>n.remove());
  const el=h('div',{class:'toast'},h('span',{},msg));
  if(act)el.append(h('button',{class:'btn small primary',type:'button',onclick:()=>{act.fn();el.remove();}},act.label));
  if(undo)el.append(h('button',{class:'btn small',type:'button',onclick:()=>{undo();el.remove();}},'↶ 復原'));
  el.append(h('button',{class:'btn small',type:'button',onclick:()=>el.remove()},'×'));
  document.body.append(el);setTimeout(()=>el.remove(),15000);
}
function repairCtrlChars(root){
  let n=0;
  const fix=v=>v.replace(/[\x07\x08\x0b\x0c]/g,c=>{n++;return {'\x07':'\\a','\x08':'\\b','\x0b':'\\v','\x0c':'\\f'}[c];})
    .replace(/\t(?=(?:heta|imes|ext|au|riangle|herefore|ilde|an|op|o)(?![a-zA-Z]))/g,()=>{n++;return '\\t';})
    .replace(/\r(?=(?:ightarrow|ight|ho|angle|floor|ceil)(?![a-zA-Z]))/g,()=>{n++;return '\\r';});
  const walk=o=>{if(Array.isArray(o)){for(let i=0;i<o.length;i++){if(typeof o[i]==='string')o[i]=fix(o[i]);else walk(o[i]);}}
    else if(o&&typeof o==='object'){for(const k in o){if(typeof o[k]==='string')o[k]=fix(o[k]);else walk(o[k]);}}};
  walk(root);return n;
}
function anchorDl(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.style.display='none';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},3000);}
const TYPE_COLOR={single:{c:'#2A5A94',t:'var(--b-ecf2f9)',l:'#9CC3F5'},tf:{c:'#8A4B1F',t:'var(--b-f7f0ea)',l:'#EDB88B'},multi:{c:'#46407E',t:'var(--b-f0eff7)',l:'#BCB2FA'},fill:{c:'#1F625E',t:'var(--b-ebf4f3)',l:'#82DCD2'},mixed:{c:'#74582C',t:'var(--b-f6f2ea)',l:'#EAC583'},calc:{c:'#7C3648',t:'var(--b-f7eef0)',l:'#F4A3B7'},custom:{c:'#4B5568',t:'var(--b-eef0f4)',l:'#C0CAE0'}};
const tcStyle=type=>`--tc:${TYPE_COLOR[type].c};--tt:${TYPE_COLOR[type].t};--tl:${TYPE_COLOR[type].l}`;
// © math.epi
// 加密題庫檔（.exambank）：用密碼加密的題庫，掛載時在瀏覽器裡解開，密碼和內容都不會上傳。
// 檔案內容依序是：8 個字元 EXAMBANK、1 位元組版本（1）、4 位元組檔頭長度（big-endian）、檔頭 JSON、密文。
//   檔頭 {title,count,iter,salt,iv}（salt、iv 是 base64）：沒有密碼也看得到題庫名稱和題數，其他內容看不到
//   密文 = AES-256-GCM(gzip(題庫檔 JSON))，金鑰由密碼經 PBKDF2-SHA-256 算出；前面所有位元組一起驗證，改過就解不開
const LOCK_MAGIC='EXAMBANK',LOCK_ITER=600000,LOCK_MIN=8;
const lockB64=u=>btoa(String.fromCharCode(...u)),lockUn64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const lockPipe=(data,stream)=>new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer();
async function lockKey(pass,salt,iter){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
/** 讀加密題庫檔的檔頭；不是加密題庫檔回傳 null。 */
function lockRead(buf){
  const u=new Uint8Array(buf);
  if(u.length<13||String.fromCharCode(...u.subarray(0,8))!==LOCK_MAGIC)return null;
  if(u[8]!==1)throw new Error('加密題庫檔的格式版本是 '+u[8]+'，這一版工作台只能讀版本 1');
  const at=13+new DataView(buf).getUint32(9);
  try{
    const d=JSON.parse(new TextDecoder().decode(u.subarray(13,at)));
    if(!(d.iter>=1&&d.iter<=5e6))throw 0;
    return {title:String(d.title||''),count:+d.count||0,iter:d.iter,salt:lockUn64(d.salt),iv:lockUn64(d.iv),head:u.subarray(0,at),body:u.subarray(at)};
  }catch(e){throw new Error('加密題庫檔不完整');}
}
async function lockMake(text,title,count,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const j=new TextEncoder().encode(JSON.stringify({title,count,iter:LOCK_ITER,salt:lockB64(salt),iv:lockB64(iv)}));
  const head=new Uint8Array(13+j.length);
  head.set(new TextEncoder().encode(LOCK_MAGIC));head[8]=1;new DataView(head.buffer).setUint32(9,j.length);head.set(j,13);
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:head},await lockKey(pass,salt,LOCK_ITER),await lockPipe(text,new CompressionStream('gzip')));
  return new Blob([head,body],{type:'application/octet-stream'});
}
/** 解開加密題庫檔，回傳題庫檔 JSON 文字；密碼不對就丟出錯誤。 */
async function lockOpen(d,key){
  let z;try{z=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.iv,additionalData:d.head},key,d.body);}catch(e){throw new Error('密碼不對，請再試一次');}
  return new TextDecoder().decode(await lockPipe(z,new DecompressionStream('gzip')));
}

/** 密碼視窗。remember＝顯示「在這台電腦記住」（可以傳入自己的說明文字）；forgot＝按「忘記密碼？」時先關掉這個視窗再執行。mail＝要填 email 的登入（線上題庫），值是欄位下面的說明；沒有 email 的帳號空著。
    who＝這是哪一種密碼：放在帳號欄，瀏覽器的密碼管理才能把題庫檔和線上題庫的密碼分開記。游標先停在帳號欄：在 Mac 的 Chrome，游標在密碼欄時叫出自動填入，
    電腦密碼的視窗可能要多點一下才能打字（推測，見 docs/bank-changes.md）。帳號欄不用填，直接打字或貼上都會進密碼欄，密碼不會顯示出來。
    run(密碼, 是否記住, email) 成功就關閉並回傳 true；丟出錯誤就把訊息顯示在視窗裡。按取消回傳 false。 */
function lockAsk({title,note,ok,twice,remember,who,mail,forgot,run}){
  return new Promise(res=>{
    let done=false;
    // 這個視窗疊在「掛載題庫」上面：Esc 只關這一層
    const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dlg.close();}};
    const dlg=modalBox('lockDlg',title,()=>{window.removeEventListener('keydown',esc,true);res(done);},close=>{
      const box='display:block;width:100%;margin-top:10px;padding:9px 12px;font-size:16px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)';
      const pw=(id,label)=>h('input',{type:'password',id,name:id==='lockPw'?'password':'password2','aria-label':label,placeholder:label,autocomplete:twice?'new-password':'current-password',style:box});
      const a=pw('lockPw','密碼'),b=twice?pw('lockPw2','再輸入一次密碼'):null,keep=!remember?null:h('input',{type:'checkbox',id:'lockKeep'});
      const user=who?h('input',{type:'text',id:'lockUser',name:'username',autocomplete:'username',value:who,spellcheck:'false','aria-label':'密碼用途，不用修改','aria-describedby':'lockUserNote',style:box+';color:var(--muted)'}):null;
      const em=mail?h('input',{type:'text',inputmode:'email',id:'lockUser',name:'username',autocomplete:'username',autocapitalize:'none',spellcheck:'false','aria-label':'email，沒有的話空著',placeholder:'email（沒有的話空著）','aria-describedby':'lockUserNote',style:box}):null;
      if(user){
        user.onkeydown=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&([...e.key].length===1||['Backspace','Delete','Process'].includes(e.key)))a.focus();}; // 換到密碼欄，這個字就打在密碼欄
        user.onpaste=e=>{e.preventDefault();a.value=e.clipboardData.getData('text').trim();a.focus();};
        user.ondrop=e=>e.preventDefault();
      }
      const err=h('div',{id:'lockErr',role:'alert',style:'min-height:1.7em;margin-top:6px;color:var(--danger)'}),go=h('button',{type:'submit',class:'btn primary',id:'lockOk'},ok);
      const submit=async e=>{
        e.preventDefault();if(go.disabled)return;err.textContent='';
        if(twice&&a.value.length<LOCK_MIN){err.textContent='密碼至少要 '+LOCK_MIN+' 個字';a.focus();return;}
        if(twice&&a.value!==b.value){err.textContent='兩次輸入的密碼不一樣';b.focus();return;}
        if(!a.value){a.focus();return;}
        const m=em?em.value.trim():'';if(m&&!/^[^\s@]+@[^\s@]+$/.test(m)){err.textContent='email 的格式不對。沒有 email 的帳號，這一格請空著';em.focus();return;}
        if(user)user.value=who;go.disabled=true;go.textContent='處理中…';
        try{await run(a.value,!!(keep&&keep.checked),m);done=true;close();}
        catch(x){err.textContent=x.message;go.disabled=false;go.textContent=ok;a.select();}
      };
      setTimeout(()=>(user||em||a).focus(),0);
      return [h('form',{onsubmit:submit},h('div',{style:'font-weight:700;font-size:17px'},title),h('div',{class:'hint',style:'margin-top:4px'},note),user,user?h('div',{class:'hint',id:'lockUserNote',style:'margin-top:4px'},'上面這格不用改，直接輸入密碼就可以。'):null,em,a,em?h('div',{class:'hint',id:'lockUserNote',style:'margin-top:6px'},mail):null,b,
        keep?h('label',{style:'display:flex;gap:8px;align-items:center;margin-top:10px'},keep,typeof remember==='string'?remember:'在這台電腦記住，下次不用再輸入（公用電腦請不要勾）'):null,err,
        h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:8px'},forgot?h('button',{type:'button',class:'btn',id:'lockForgot',style:'margin-right:auto',onclick:()=>{close();forgot();}},'忘記密碼？'):null,h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消'),go))];
    },460);
    window.addEventListener('keydown',esc,true);
  });
}
// © math.epi
// 掛載題庫：從雲端載入。貼上分享連結，由瀏覽器直接向雲端讀檔（不經過任何中間的伺服器），讀到以後和「選題庫檔…」走同一條路。
// 可以直接讀的：Google 雲端硬碟（官方 API＋本站的金鑰，不用登入）、Dropbox（官方下載網域）、iCloud 雲碟（分享網頁自己用的介面，Apple 沒有公開文件，將來可能失效）。
// 不能直接讀的：OneDrive／SharePoint（要登入微軟帳號，或不允許別的網頁讀取）、其他不允許跨網域讀取的網站：請老師先下載，再從電腦選檔。
const CLOUD_MAX=300*1024*1024;
const CLOUD_BY_HAND='請先把檔案下載到電腦，再按「選題庫檔…」；電腦裝了雲端同步程式的話，也可以直接從同步資料夾選檔。';
const CLOUD_ICLOUD='https://ckdatabasews.icloud.com/database/1/com.apple.cloudkit/production/public/records/resolve';

/** 看懂一個連結：回傳 {kind,…}；用不了的連結丟出錯誤，訊息直接給老師看。 */
function cloudParse(link){
  let u;try{u=new URL(link);}catch(e){throw new Error('這不是完整的連結，請從雲端的「共用」或「複製連結」重新複製');}
  if(u.protocol!=='https:')throw new Error('連結要以 https:// 開頭');
  const host=u.hostname.replace(/^www\./,''),is=d=>host===d||host.endsWith('.'+d),path=u.pathname;let m;
  const folder=()=>{throw new Error('這是資料夾的連結，請改貼題庫檔本身的連結');};
  if(host==='docs.google.com')throw new Error('這是 Google 文件的連結，不是題庫檔');
  if(is('drive.google.com')||is('drive.usercontent.google.com')){
    if(/\/folders\//.test(path))folder();
    const id=(m=/\/file\/(?:u\/\d+\/)?d\/([\w-]+)/.exec(path))?m[1]:u.searchParams.get('id');
    if(!id||!/^[\w-]+$/.test(id))throw new Error('看不出是哪一個檔案，請在 Google 雲端硬碟的檔案上按「共用」→「複製連結」');
    return {kind:'google',id,key:u.searchParams.get('resourcekey')||''};
  }
  if(is('dropbox.com')||is('dropboxusercontent.com')){
    if(/^\/(?:scl\/fo|sh)\//.test(path))folder();
    u.hostname='dl.dropboxusercontent.com';['dl','raw'].forEach(k=>u.searchParams.delete(k));
    return {kind:'dropbox',url:u.href};
  }
  if(is('icloud.com')){
    if(!(m=/\/iclouddrive\/([\w-]+)/.exec(path)))throw new Error('只能讀 iCloud 雲碟的檔案連結（網址裡有 iclouddrive）');
    return {kind:'icloud',id:m[1],name:cloudName(u.hash.slice(1))};
  }
  if(is('1drv.ms')||is('onedrive.live.com')||is('sharepoint.com')||is('onedrive.com'))throw new Error('OneDrive 不允許網頁直接讀取分享連結。'+CLOUD_BY_HAND);
  return {kind:'other',url:u.href,name:cloudName(path.split('/').pop())};
}
function cloudName(s){try{return decodeURIComponent(s);}catch(e){return s;}}

/** 跨網域被擋、斷線都會變成 TypeError，換成看得懂的訊息。 */
async function cloudFetch(url,opt,blocked){
  try{return await fetch(url,{credentials:'omit',...opt});}
  catch(e){if(e.name==='AbortError')throw e;throw new Error(navigator.onLine===false?'目前沒有網路':blocked);}
}
/** 讀完整個檔案。先看開頭：不是題庫檔（例如分享網頁、影片）就不再下載。 */
async function cloudBytes(r,onSize){
  const total=+r.headers.get('content-length')||0,big='檔案超過 300 MB，不像是題庫檔';
  if(total>CLOUD_MAX){r.body.cancel();throw new Error(big);}
  const rd=r.body.getReader(),parts=[];let got=0,head='';
  for(;;){
    const {done,value}=await rd.read();if(done)break;
    parts.push(value);got+=value.length;
    if(head.length<16){
      head+=String.fromCharCode(...value.subarray(0,16));
      const h0=head.replace(/^\u00ef\u00bb\u00bf/,'').trimStart();
      if(h0&&h0[0]!=='{'&&!(LOCK_MAGIC.startsWith(h0.slice(0,8))||h0.startsWith(LOCK_MAGIC))){rd.cancel();throw new Error(h0[0]==='<'?'連結打開的是網頁，不是檔案。請確認檔案已開放給知道連結的人，而且連結是檔案本身的分享連結':'這個檔案不是題庫檔（.json 或 .exambank）');}
    }
    if(got>CLOUD_MAX){rd.cancel();throw new Error(big);}
    onSize(got,total);
  }
  return new Blob(parts);
}
const CLOUD_LOST='連不到雲端，請確認網路，或廣告／內容阻擋器是否擋住了。也可以自己下載：'+CLOUD_BY_HAND;

/** 讀一個分享連結，回傳 File。onSize(已讀, 全部) 用來顯示進度。 */
async function cloudRead(link,signal,onSize){
  const c=cloudParse(link);
  let r,name=c.name||'';
  if(c.kind==='google'){
    const api=q=>cloudFetch(GD_API+'/'+c.id+'?'+q+'&supportsAllDrives=true&key='+GD_API_KEY,{signal,headers:c.key?{'X-Goog-Drive-Resource-Keys':c.id+'/'+c.key}:{}},CLOUD_LOST);
    const m=await api('fields=name,mimeType');
    if(m.status===404)throw new Error('Google 雲端硬碟找不到這個檔案，或檔案沒有開放。請檔案的主人按「共用」，把「一般存取權」改成「知道連結的任何人」；如果檔案是分享到你的帳號，請改按下面的「從我的 Google 雲端硬碟選檔」');
    if(!m.ok)throw new Error('Google 雲端硬碟暫時不能讀取（'+m.status+'）。'+CLOUD_BY_HAND);
    const d=await m.json();name=d.name;
    if(d.mimeType==='application/vnd.google-apps.folder')throw new Error('這是資料夾的連結，請改貼題庫檔本身的連結');
    r=await api('alt=media');
    if(r.status===403)throw new Error('檔案的主人不允許下載，或今天的下載次數太多。'+CLOUD_BY_HAND);
  }else if(c.kind==='dropbox'){
    r=await cloudFetch(c.url,{signal},CLOUD_LOST);
    name=cloudName(new URL(c.url).pathname.split('/').pop());
    if(r.status===404||r.status===410)throw new Error('Dropbox 找不到這個檔案，連結可能已經失效，請重新複製連結');
  }else if(c.kind==='icloud'){
    const q=await cloudFetch(CLOUD_ICLOUD,{signal,method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({shortGUIDs:[{value:c.id}]})},CLOUD_LOST);
    const x=q.ok?((await q.json()).results||[])[0]||{}:{},f=x.rootRecord&&x.rootRecord.fields,at=f&&f.fileContent&&f.fileContent.value&&f.fileContent.value.downloadURL;
    if(!at)throw new Error('iCloud 雲碟讀不到這個檔案。請確認分享的是檔案（不是資料夾），而且設成「知道連結的任何人」；仍然不行時，'+CLOUD_BY_HAND);
    r=await cloudFetch(at.replace('${f}','bank'),{signal},CLOUD_LOST);
  }else r=await cloudFetch(c.url,{signal},'這個網站不允許網頁直接讀取檔案。'+CLOUD_BY_HAND);
  if(!r.ok)throw new Error('讀取失敗（'+r.status+'）。請確認連結還有效、檔案有開放；或者自己下載：'+CLOUD_BY_HAND);
  return new File([await cloudBytes(r,onSize)],name||'雲端題庫');
}

/** 從老師自己的 Google 雲端硬碟選一個題庫檔（要登入；只拿到選的那一個檔的權限）。沒有選就回傳 null。 */
async function cloudDrivePick(dlg,say){
  await gdToken();say('');
  dlg.style.visibility='hidden';
  let it;try{it=await gdPick(false,{title:'選擇題庫檔（.json 或 .exambank）',mime:''});}finally{dlg.style.visibility='';}
  if(!it)return null;
  say('下載中…');
  return new File([await cloudBytes(await gdFetch(GD_API+'/'+encodeURIComponent(it.id)+'?alt=media&supportsAllDrives=true'),(a,b)=>say('下載中… '+cloudSize(a,b)))],it.name);
}
const cloudSize=(a,b)=>(a/1048576).toFixed(1)+(b?' / '+(b/1048576).toFixed(1):'')+' MB';

/** 「從雲端載入」視窗。onFiles(檔案陣列, 是否來自分享連結) 負責掛載（加密檔會在那裡問密碼）。 */
function openBankCloud(onFiles){
  if(document.getElementById('cloudDlg'))return;
  const ac=new AbortController();
  modalBox('cloudDlg','從雲端載入題庫',()=>ac.abort(),close=>{
    const links=h('textarea',{id:'cloudLinks',rows:3,spellcheck:'false','aria-label':'題庫檔的分享連結',placeholder:'https://…（可以貼好幾個，一行一個）',style:'display:block;width:100%;margin-top:6px;padding:9px 12px;font-size:15px;line-height:1.5;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);resize:vertical'});
    const msg=h('div',{id:'cloudMsg',role:'status',style:'min-height:1.7em;margin-top:8px;font-size:14px;white-space:pre-line;overflow-wrap:anywhere'});
    const say=(t,bad)=>{msg.textContent=t;msg.style.color=bad?'var(--danger)':'';};
    const go=h('button',{type:'button',class:'btn primary',id:'cloudGo'},'載入');
    const gd=GD_ON&&!DEMO?h('button',{type:'button',class:'btn',id:'cloudDrive',disabled:true},'從我的 Google 雲端硬碟選檔'):null;
    let busy=false,ready=false;
    const lock=on=>{busy=on;go.disabled=on;if(gd)gd.disabled=on||!ready;};
    go.onclick=async()=>{
      const L=[...new Set(links.value.split(/\s+/).filter(Boolean))];if(busy)return;
      if(!L.length){say('請先貼上連結。',true);links.focus();return;}
      lock(true);const files=[],bad=[],left=[];
      for(const [i,x] of L.entries()){
        const no=L.length>1?'第 '+(i+1)+' 個：':'';say(no+'連接中…');
        try{files.push(await cloudRead(x,ac.signal,(a,b)=>say(no+'下載中… '+cloudSize(a,b))));}
        catch(e){if(ac.signal.aborted)return;bad.push(no+e.message+'。');left.push(x);}
      }
      if(ac.signal.aborted)return;
      if(!bad.length)close();
      else{links.value=left.join('\n');say(bad.join('\n').replace(/。。/g,'。'),true);lock(false);}
      if(files.length)await onFiles(files,true);
    };
    if(gd){
      gd.onclick=async()=>{
        if(busy)return;lock(true);say('等待 Google 授權…');
        try{const f=await cloudDrivePick(document.getElementById('cloudDlg'),say);if(ac.signal.aborted)return;if(f){close();await onFiles([f],false);return;}say('');}
        catch(e){console.error(e);const t=gdErrText(e);say(/雲端硬碟操作失敗/.test(t)?e.message:t,true);}
        lock(false);
      };
      gdLoad().then(()=>{ready=true;gd.disabled=busy;}).catch(()=>{gd.title=gdErrText(new Error('load'));});
    }
    setTimeout(()=>links.focus(),0);
    return [h('div',{style:'font-weight:700;font-size:17px'},'從雲端載入題庫'),
      h('div',{style:'margin-top:6px'},'貼上題庫檔的分享連結。可以用 Google 雲端硬碟、Dropbox、iCloud 雲碟的連結，不用登入。'),links,
      h('div',{id:'cloudWarn',role:'note',style:'margin-top:10px;padding:8px 12px;border-radius:8px;background:var(--b-fff4e0);font-size:13.5px'},h('b',{},'要用連結分享題庫，請用加密檔（.exambank）。'),'拿到連結的人都能下載檔案；加密檔載入時要輸入密碼，密碼請另外告訴對方。'),
      msg,h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:4px'},gd,h('button',{type:'button',class:'btn',id:'cloudNo',onclick:close},'取消'),go),
      h('div',{class:'hint',style:'margin-top:12px;line-height:1.7'},'OneDrive 和其他雲端不能用連結載入：'+CLOUD_BY_HAND)];
  },600);
}
// © math.epi
/* ── 線上題庫：題目放在 mathedu.tw（外掛 server/mathedu-bank），老師登入後，這裡只拿目錄和目前要看的題目。
   題目內容只放在記憶體，不存進瀏覽器；帳號能不能用、能用哪些題庫，每次都由伺服器判斷。 ── */
const NET_OPEN=true; // 改成 false 就收起登入按鈕，只有網址加 ?banktest 才看得到
const NET_ON=NET_OPEN||new URLSearchParams(location.search).has('banktest');
const NET_KEY='exam_bank_net',NET_PICK='exam_bank_net_books',NET_MAX=50; // 一次最多拿幾題，伺服器也有同樣限制
const NET_URL=(location.hostname==='localhost'&&localStorage.getItem('exam_bank_net_url'))||'https://mathedu.tw/wp-json/mathedu-bank/v1/call'; // 本機測試可以改用測試用的 WordPress
const NET_NOTE='為了保護題庫版權，系統會保留使用紀錄，包含帳號、時間、題庫、題數、裝置、瀏覽器和網路位址。';
const NET_WHY={none:'email 或密碼不對，請再確認一次',off:'這個帳號已經停用，請向題庫管理者詢問',many:'這個帳號用過的裝置太多，已經自動暫停，請向題庫管理者詢問',expired:'這個帳號已經過了使用期限，請向題庫管理者詢問',closed:'線上題庫還沒有開放',slow:'試太多次了，請過 15 分鐘再試。忘記密碼的話，可以按「忘記密碼？」重新設定',login:'登入已經失效，請重新登入',book:'有題庫已經停用或更新，請重新選題',email:'email 的格式不對，請再確認一次',error:'線上題庫暫時有問題，請稍後再試',offline:'連不到線上題庫，請確認網路後再試一次'};
let netMe=null,netHits={text:'',set:new Set()}; // netMe＝{name,expires,books:[{id,key,title,count,on,items}]}

const netGet=(s,k)=>{try{return s.getItem(k)||'';}catch(e){return '';}};
const netPut=(s,k,v)=>{try{if(v)s.setItem(k,v);else s.removeItem(k);}catch(e){}};
let netTok=NET_ON?netGet(sessionStorage,NET_KEY)||netGet(localStorage,NET_KEY):'';
function netUA(){
  const u=navigator.userAgent,f=L=>(L.find(x=>x[0].test(u))||[0,'other'])[1];
  return f([[/Edg/,'Edge'],[/OPR/,'Opera'],[/Firefox|FxiOS/,'Firefox'],[/Chrome|CriOS/,'Chrome'],[/Safari/,'Safari']])+'/'+f([[/iPhone|iPad/,'iOS'],[/Android/,'Android'],[/Windows/,'Windows'],[/CrOS/,'ChromeOS'],[/Mac/,'macOS'],[/Linux/,'Linux']]);
}
/** 這個瀏覽器的隨機代號：伺服器用來計算一個帳號在幾台裝置上用過。 */
let netDevId='';
function netDevice(){
  const K='exam_bank_device';
  if(!netDevId){netDevId=netGet(localStorage,K)||[...crypto.getRandomValues(new Uint8Array(4))].map(b=>b.toString(16).padStart(2,'0')).join('');netPut(localStorage,K,netDevId);}
  return netDevId;
}
/** 呼叫伺服器；失敗時丟出的錯誤有 why。帳號不能用了就登出，已經讀進來的題目一起清掉。 */
async function netCall(q){
  const tok=netTok;let d;
  // 用 text/plain 送，不會觸發跨網域的預先詢問
  try{d=await (await fetch(NET_URL,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...q,token:tok,dev:netDevice(),ua:netUA()}),signal:AbortSignal.timeout(30000)})).json();}
  catch(e){d={ok:false,why:'offline'};}
  if(d&&d.ok===true)return d;
  const why=d&&NET_WHY[d.why]?d.why:'error';
  // 在別的分頁重新登入過：這個分頁的登入已經作廢，改用那邊記住的，不要把它清掉
  if(why==='login'){if(netTok===tok)netTok=netGet(localStorage,NET_KEY)||tok;if(netTok&&netTok!==tok)return netCall(q);}
  if(['off','many','expired','closed','login'].includes(why))netForget();
  throw Object.assign(new Error(NET_WHY[why]),{why});
}
/** 忘掉這個分頁的登入；瀏覽器裡存的若是別的分頁剛登入的，就留著。 */
function netForget(){
  if(netMe)netMe.books.forEach(b=>bankForget(b.key));
  for(const s of [sessionStorage,localStorage])if(netGet(s,NET_KEY)===netTok)netPut(s,NET_KEY,'');
  netMe=null;netTok='';netHits={text:'',set:new Set()};
}
/** 清掉瀏覽器裡存的登入，不管是哪個分頁存的。 */
const netWipe=()=>{netPut(sessionStorage,NET_KEY,'');netPut(localStorage,NET_KEY,'');};
/** 忘記密碼：輸入 email，伺服器寄出設定密碼的連結。不管 email 有沒有登記，伺服器的回答都一樣。 */
function netForgot(){
  const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dlg.close();}};
  const dlg=modalBox('lockDlg','忘記密碼',()=>window.removeEventListener('keydown',esc,true),close=>{
    const mail=h('input',{type:'email',id:'netMail',name:'email',autocomplete:'email',required:true,'aria-label':'email',placeholder:'email',style:'display:block;width:100%;margin-top:10px;padding:9px 12px;font-size:16px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)'});
    const st=h('div',{id:'netMailSt',role:'status',style:'min-height:1.7em;margin-top:8px'}),go=h('button',{type:'submit',class:'btn primary',id:'netMailGo'},'寄連結給我'),no=h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消');
    const submit=async e=>{
      e.preventDefault();if(go.disabled)return;go.disabled=true;st.style.color='';st.textContent='處理中…';
      try{await netCall({op:'forgot',email:mail.value.trim()});go.remove();mail.disabled=true;no.textContent='關閉';no.focus();st.textContent='如果這個 email 有登記，幾分鐘內會收到信。打開信裡的連結，就能設定新密碼，連結 30 分鐘內有效。沒收到的話，請看垃圾信件匣，或請題庫管理者幫你換密碼。';}
      catch(x){st.style.color='var(--danger)';st.textContent=x.message;go.disabled=false;}
    };
    setTimeout(()=>mail.focus(),0);
    return [h('form',{onsubmit:submit},h('div',{style:'font-weight:700;font-size:17px'},'忘記密碼'),h('div',{class:'hint',style:'margin-top:4px'},'輸入題庫管理者幫你登記的 email，我們會寄一個連結，讓你重新設定密碼。沒有登記 email 的帳號，請直接請題庫管理者換。'),mail,st,
      h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:8px'},no,go))];
  },460);
  window.addEventListener('keydown',esc,true);
}
/** 問密碼並登入；按取消回傳 false。 */
async function netLogin(){
  let rule='';try{rule=(await netCall({op:'notice'})).text;}catch(e){} // 提醒文字由題庫主人在網站後台設定
  return lockAsk({title:'開啟線上題庫',note:[rule?h('b',{id:'netRule',style:'display:block;margin:4px 0 6px;color:var(--ink)'},rule):null,NET_NOTE],ok:'登入',mail:'自己設過密碼的老師，輸入 email 和密碼。拿到的是像 abcd-efgh-jkmn 這種密碼的老師，email 空著，只輸入密碼。',remember:'在這台電腦記住，到使用期限以前都不用再輸入（公用電腦請不要勾）',forgot:netForgot,run:async(pass,keep,email)=>{
    const d=await netCall({op:'login',email,pass:pass.normalize('NFKC').trim(),keep});
    netForget();netWipe();netTok=d.token;netPut(keep?localStorage:sessionStorage,NET_KEY,d.token);
    await netLoad();
  }});
}
async function netLogout(){try{await netCall({op:'logout'});}catch(e){}netForget();netWipe();}
/** 讀取帳號資料和可用的題庫，並打開上次選的題庫。第一次用時一份都不打開，由老師選；只有一份就直接打開。 */
async function netLoad(){
  const d=await netCall({op:'books'}),old=netMe?netMe.books:[],saved=netGet(localStorage,NET_PICK),pick=saved?saved.split('\n'):null;
  old.forEach(b=>{if(!d.books.some(x=>x.id===b.id))bankForget(b.key);});
  netMe={name:d.name,expires:d.expires,books:d.books.map(b=>old.find(o=>o.id===b.id)||{...b,...netPlace(b.title),key:'n'+b.id,on:false,items:null})};
  await netOpenBooks(netMe.books.filter(b=>pick?pick.includes(b.title):d.books.length===1));
}
/** 用記住的登入讀取帳號和題庫。同一時間只讀一次，讀到一半關掉視窗再打開也接著等。 */
let netWait=null;
const netResume=()=>netWait||(netWait=netLoad().finally(()=>{netWait=null;}));
/** 打開 L 裡的題庫，同時最多下載 4 份目錄。 */
async function netOpenBooks(L){
  const wait=L.filter(b=>!b.on);
  await Promise.all([1,2,3,4].map(async()=>{while(wait.length)await netBook(wait.shift(),true);}));
}
/** 從題庫名稱看出放在選冊表的哪一格，例如「115上 南一 數學(三)A」→ 南一、數學(三)A；extra 是同一格有好幾份時用來區分的字。 */
function netPlace(title){
  const m=/^(?:\d+[上下]?\s+)?(\S+)\s+(.+)$/.exec(title.replace(/（[^（）]*(?:重繪|驗算|\d+ ?題)[^（）]*）/g,'').trim());
  if(!m)return {pub:'其他',vol:title,extra:''};
  const v=/^(選修數學[甲乙])\(?([上下])\)?(.*)$/.exec(m[2])||/^(數學)\(?([一二三四])\)?([AB]?)(.*)$/.exec(m[2]);
  if(!v)return {pub:m[1],vol:m[2],extra:''};
  const ab=v.length>4?v[3]:'';
  return {pub:m[1],vol:v[1]+'('+v[2]+')'+ab,extra:v[v.length-1].trim().replace(/^（(.*)）$/,'$1')};
}
/** 選冊表的列順序：數學(一)…(四)B、選修甲、選修乙，其他放最後。 */
const netRank=v=>{const a='一二三四'.indexOf(v[3]);return /^選修/.test(v)?20+(v[4]==='乙'?2:0)+(v[6]==='下'?1:0):/^數學\(/.test(v)&&a>=0?a*2+(v.endsWith('B')?1:0):99;};
/** 選冊表：直排冊別、橫排出版社，點格子選擇。done(要打開的題庫) 在按下按鈕時呼叫；cancel 有值才有「取消」。 */
function netPicker(done,cancel){
  const books=netMe.books,pick=new Set(books.filter(b=>b.on)),uniq=k=>[...new Set(books.map(b=>b[k]))],pubs=uniq('pub'),vols=uniq('vol').sort((a,b)=>netRank(a)-netRank(b)),boxes=new Map();
  const go=h('button',{type:'button',class:'btn primary',id:'netGo',onclick:()=>done(books.filter(b=>pick.has(b)))});
  const paint=()=>{boxes.forEach((i,b)=>{i.checked=pick.has(b);});const n=[...pick].reduce((a,b)=>a+b.count,0);go.textContent=pick.size?'打開 '+pick.size+' 份（'+n.toLocaleString('zh-TW')+' 題）':'請先選題庫';go.disabled=!pick.size;};
  const cell=b=>{const i=h('input',{type:'checkbox','data-net':b.title,'aria-label':b.title,onchange:()=>{if(i.checked)pick.add(b);else pick.delete(b);paint();}});boxes.set(b,i);return h('label',{class:'bknetc'},i,h('span',{},b.extra?h('small',{},b.extra):null,b.count.toLocaleString('zh-TW')+' 題'));};
  const row=L=>{const all=L.every(b=>pick.has(b));L.forEach(b=>all?pick.delete(b):pick.add(b));paint();};
  const el=h('div',{class:'bknetp',id:'netPick'},h('div',{class:'bkh'},'選擇要用的題庫',h('span',{class:'hint'},'點冊別可以選整列，下次會記得')),
    h('table',{},h('thead',{},h('tr',{},h('th',{},'冊別'),pubs.map(p=>h('th',{},p)))),h('tbody',{},vols.map(v=>{const L=books.filter(b=>b.vol===v);
      return h('tr',{},h('th',{},h('button',{type:'button',title:'選整列',onclick:()=>row(L)},v)),pubs.map(p=>h('td',{},L.filter(b=>b.pub===p).map(cell))));}))),
    h('div',{class:'bknetgo'},cancel?h('button',{type:'button',class:'btn',onclick:cancel},'取消'):null,go));
  paint();return el;
}
/** 打開或收起一份題庫。打開時只下載目錄（單元、題型、難度），沒有題目內容。 */
async function netBook(b,on){
  if(on&&!b.items)b.items=(await netCall({op:'index',book:b.id})).rows.map(([hash,id,course,chapter,section,unit,level,type,variant,publisher,family,sig,units,source])=>({key:b.key+'/'+id,net:b.id+'/'+hash,stub:true,id,stem:'',locked:true,publisher,course,chapter,section,unit,units:bankUnits(units),level,type,variant,variantName:'',family,sig,source:source||'',noSrc:source===undefined,options:[],answer:'',solution:'',figures:[],solutionFigures:[],optionFigures:[],table:null}));
  b.on=on;netHits.text='';if(!on)bankForget(b.key);
}
const netSave=()=>netPut(localStorage,NET_PICK,netMe.books.filter(b=>b.on).map(b=>b.title).join('\n')||'\n');
/** 補上題目內容，只拿 L 裡還沒讀過的。 */
async function netFill(L){
  const need=L.filter(x=>x.stub);
  for(let i=0;i<need.length;i+=NET_MAX){
    const part=need.slice(i,i+NET_MAX),d=await netCall({op:'get',items:part.map(x=>x.net)});
    part.forEach(x=>{
      const raw=d.items[x.net];if(!raw)return;
      const y=bankParse(JSON.stringify({type:'exam-bank',v:1,items:[raw]}),x.key.slice(0,x.key.indexOf('/')),true).items[0];
      Object.assign(x,y,{key:x.key,family:x.family,units:x.units,stub:false,noSrc:false});
    });
  }
  if(need.some(x=>x.stub))throw Object.assign(new Error(NET_WHY.book),{why:'book'});
}
/** 文字搜尋由伺服器找，只回傳符合的題目代號。 */
async function netSearch(text){
  if(!text||!netMe)return;
  const books=netMe.books.filter(b=>b.on).map(b=>b.id),d=books.length?await netCall({op:'search',text,books}):{items:[]};
  netHits={text,set:new Set(d.items)};
}
const netHit=(x,text)=>netHits.text===text&&netHits.set.has(x.net);
// © math.epi
// 自動挑題的計算，畫面在 bank.js。兩種填法：
//   直接填題數（cells）：老師填每種題型的易、中、難各幾題。題型和難度一定照填的，不夠就少抽，不拿別的來補；只有單元是盡量接近設定。
//   依比例分配（types＋ratio）：老師填各題型的題數和難易度比例。題型一定照填的，單元和難度盡量接近，難度不夠時用其他難度補。
const PLAN_LEVELS=['易','中','難'];
const PLAN_KINDS={single:'單選題',multi:'多選題',tf:'是非題',fill:'填充題',mixed:'混合題',calc:'非選擇題'};
const PLAN_PRESETS={easy:['偏易',[50,40,10]],mid:['適中',[30,50,20]],hard:['偏難',[20,45,35]]};
/** 難度歸成易、中、難（中偏易、中偏難算中）；沒有標示的回傳 -1，只有題目不夠時才會用到。 */
const planLevel=x=>x.level==='易'?0:x.level==='難'?2:x.level?1:-1;
const planKind=x=>BANK_TYPES[x.type]||'calc';
/** 直接填題數的一格：題型＋難度。 */
const planCell=x=>planKind(x)+'\u0001'+planLevel(x);

/** 把 n 題照比重 w 分成整數，每份不超過 cap；一樣接近時 rank 小的先得。 */
function planQuota(n,w,cap,rank){
  const W=w.reduce((a,b)=>a+b,0),t=w.map(v=>W?n*v/W:0),q=t.map((v,i)=>Math.min(Math.floor(v+1e-9),cap[i]));
  let left=n-q.reduce((a,b)=>a+b,0);
  while(left>0){
    let best=-1;
    q.forEach((v,i)=>{if(v>=cap[i]||!w[i])return;const d=best<0?1:(t[i]-v)-(t[best]-q[best]);if(d>1e-9||(Math.abs(d)<=1e-9&&rank[i]<rank[best]))best=i;});
    if(best<0)break;
    q[best]++;left--;
  }
  return q;
}
/** 分配單元題數時的先後：題數比單元少的時候，先讓每一章都有題目，同一章裡誰先由 seed（單元 → 亂數）決定。 */
function planRank(units,seed){
  const by=new Map(),rank=new Map();
  units.forEach(u=>{const c=u.slice(0,u.lastIndexOf('\u0001'));if(!by.has(c))by.set(c,[]);by.get(c).push(u);});
  by.forEach(L=>L.sort((a,b)=>seed(a)-seed(b)).forEach((u,i)=>rank.set(u,i+seed(u))));
  return units.map(u=>rank.get(u));
}
/** 算出要抽的題數。cells：planCell → 題數；或 types：題型 → 題數，加上 ratio：易、中、難的比重。weight(單元,可抽題數)：單元的比重，0＝不抽。 */
function planMake(pool,{cells,types,ratio,weight,seed}){
  const slot=cells?planCell:planKind,ask=cells||types;
  const fam=new Map(),add=(k,x)=>{if(!fam.has(k))fam.set(k,new Set());fam.get(k).add(bankFamily(x));},size=k=>fam.has(k)?fam.get(k).size:0;
  const units=[...new Set(pool.map(bankAt))],all=new Map(units.map(u=>[u,new Set()]));
  pool.forEach(x=>all.get(bankAt(x)).add(bankFamily(x)));
  const w=new Map(units.map(u=>[u,weight(u,all.get(u).size)])),L=pool.filter(x=>w.get(bankAt(x))>0);
  L.forEach(x=>{add('S'+slot(x),x);add('SU'+slot(x)+bankAt(x),x);});
  const want=new Map([...ask].map(([k,n])=>[k,Math.min(n,size('S'+k))]).filter(([,n])=>n>0)),n=[...want.values()].reduce((a,b)=>a+b,0);
  const use=L.filter(x=>want.has(slot(x)));
  use.forEach(x=>{add('U'+bankAt(x),x);add('L'+planLevel(x),x);});
  // 一個單元最多能出幾題：每種題型（和難度）最多出到要的題數
  const cap=u=>Math.min(size('U'+u),[...want].reduce((a,[k,m])=>a+Math.min(m,size('SU'+k+u)),0));
  const qu=planQuota(n,units.map(u=>w.get(u)),units.map(cap),planRank(units,seed));
  const p={n,want,use,slot,units:new Map(units.map((u,i)=>[u,qu[i]])),max:k=>size('S'+k)};
  if(cells){const sum=m=>PLAN_LEVELS.map((_,l)=>[...m].reduce((a,[k,v])=>a+(k.endsWith('\u0001'+l)?v:0),0));return {...p,levels:sum(want),goal:sum(cells)};}
  const any=ratio.some(v=>v>0)?ratio:[1,1,1],prefer=[1,0,2];
  const ql=planQuota(n,any,PLAN_LEVELS.map((_,i)=>size('L'+i)),prefer),goal=planQuota(n,any,[n,n,n],prefer);
  // 老師沒有要的難度（比例填 0）也只好拿來補的時候，先補「中」
  let left=n-ql.reduce((a,b)=>a+b,0);[1,0,2].forEach(i=>{const d=Math.min(left,size('L'+i)-ql[i]);ql[i]+=d;left-=d;});
  return {...p,levels:ql,goal};
}
/** 照 planMake 的題數抽題。先一題一題放進最缺的「單元＋難度」，再逐題試著換到更接近設定的位置；重複幾次取最接近的。 */
function planDraw(p){
  if(!p.n)return [];
  const cells=new Map();
  p.use.forEach(x=>{const u=bankAt(x),l=planLevel(x),t=p.slot(x),k=t+'\u0002'+u+'\u0002'+l;if(!cells.has(k))cells.set(k,{t,u,l,items:[]});cells.get(k).items.push(x);});
  const byKind=new Map([...p.want.keys()].map(t=>[t,[...cells.values()].filter(c=>c.t===t)]));
  const need=l=>l<0?0:p.levels[l];
  // 每一項：[計數的鍵, 目標題數, 重要程度]。單元和難度的總題數最重要，其次才是每個單元、每種題型裡的難度也不要太偏
  const terms=c=>c.terms||(c.terms=[['U'+c.u,p.units.get(c.u),10],['L'+c.l,need(c.l),10],['UL'+c.u+c.l,p.units.get(c.u)*need(c.l)/p.n,1],['TL'+c.t+c.l,p.want.get(c.t)*need(c.l)/p.n,1],['TU'+c.t+c.u,p.want.get(c.t)*p.units.get(c.u)/p.n,1]]);
  let best=null;
  for(let round=0;round<(best&&!best.exact?30:6);round++){ // 各單元的題數還沒對上就多試幾次
    const cnt=new Map(),taken=new Set(),got=[],num=k=>cnt.get(k)||0;
    const gain=c=>terms(c).reduce((s,[k,q,w])=>s+w*(2*(num(k)-q)+1),0); // 多放一題以後，和設定的差距增加多少
    const move=(c,d)=>terms(c).forEach(([k])=>cnt.set(k,num(k)+d));
    const take=c=>{const x=bankDraw(c.items,1,taken)[0];if(x)move(c,1);return x;};
    // 從最接近設定的位置開始找，找到還有題目可抽的為止；limit＝差距要小於這個數才放
    const place=(t,limit)=>{
      const L=byKind.get(t).map(c=>[gain(c)+Math.random()*1e-6,c]).sort((a,b)=>a[0]-b[0]);
      for(const [g,c] of L){if(g>=limit)return null;const x=take(c);if(x)return {c,x};}
      return null;
    };
    const slots=[...p.want].flatMap(([t,n])=>Array(n).fill(t)).map(t=>[Math.random(),t]).sort((a,b)=>a[0]-b[0]);
    slots.forEach(([,t])=>{const g=place(t,Infinity);if(g)got.push(g);});
    for(let pass=0,again=true;again&&pass<20;pass++){
      again=false;
      got.forEach((g,i)=>{
        move(g.c,-1);
        const y=place(g.c.t,gain(g.c)-1e-3);
        if(y){taken.delete(bankFamily(g.x));got[i]=y;again=true;}else move(g.c,1);
      });
    }
    const goals=new Map();cells.forEach(c=>terms(c).forEach(([k,q,w])=>goals.set(k,[q,w])));
    let cost=(p.n-got.length)*1000;goals.forEach(([q,w],k)=>{cost+=w*(num(k)-q)**2;});
    if(!best||cost<best.cost)best={cost,exact:got.length===p.n&&[...p.units].every(([u,n])=>num('U'+u)===n),L:got.map(g=>g.x)};
  }
  const kinds=Object.keys(PLAN_KINDS);
  return best.L.sort((a,b)=>kinds.indexOf(planKind(a))-kinds.indexOf(planKind(b))||planLevel(a)-planLevel(b)||(bankAt(a)<bankAt(b)?-1:1));
}
// © math.epi
// 出過的題：記下每份考卷用了題庫的哪些題（只記題號和考卷名稱，不記題目內容），挑題時標出來，自動挑題可以避開。
// 只存在這個瀏覽器（localStorage），考卷、講義工作台共用。換電腦時，可以讀回備份檔，或讀以前存的考卷檔（考卷檔裡本來就有題號）。
// 什麼時候算出過：考卷工作台列印、編譯 PDF、下載 Word 或 Overleaf 檔的時候（exam.js 的 seenExam）。抽題、放進考卷、存考卷檔都不算。
// 紀錄：[{t 時間, name 考卷名稱, ids 題號陣列}]
const SEEN_KEY='exam-bank-seen',SEEN_OPT='exam-bank-avoid',SEEN_FILE='exam-bank-seen';
const seenList=()=>{try{const L=JSON.parse(localStorage.getItem(SEEN_KEY)||'[]');return Array.isArray(L)?L.filter(r=>r&&Array.isArray(r.ids)):[];}catch(e){return [];}};
/** 存紀錄；瀏覽器不能存的時候回傳 false。 */
const seenPut=L=>{try{localStorage.setItem(SEEN_KEY,JSON.stringify(L.sort((a,b)=>b.t-a.t)));return true;}catch(e){return false;}};
const seenDay=t=>{const d=new Date(t);return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();};
/** 把一份考卷加進 L。同名而且超過一半題目相同（和題數多的那份比），就是同一份考卷改過再印，換掉舊的；否則算另一份，免得沒寫名稱的兩份考卷互相蓋掉。 */
function seenAdd(L,name,ids,t){
  const S=new Set(ids),same=r=>r.name===name&&r.ids.filter(i=>S.has(i)).length*2>Math.max(S.size,r.ids.length),old=L.find(same);
  return {isNew:!old,list:[...L.filter(r=>r!==old),{t:old?Math.max(old.t,t):t,name,ids:[...S]}]};
}
/** 記下現在這份考卷。回傳 null（沒有題庫的題目或不能存），或 {isNew 第一次記, undo 復原}。 */
function seenNote(name,ids){
  if(!ids.length)return null;
  const before=seenList(),r=seenAdd(before,name,ids,Date.now());
  return seenPut(r.list)?{isNew:r.isNew,undo:()=>seenPut(before)}:null;
}
/** 哪些題出過：題目的 key → {same 這一題出過的考卷, kin 同一道原題的其他版本（原題或改編題）出過的考卷}。不同題庫的同一題也算同一題。 */
function seenMap(all){
  const recs=seenList(),by=new Map(),out=new Map();
  if(!recs.length)return out;
  recs.forEach(r=>r.ids.forEach(i=>{if(!by.has(i))by.set(i,new Set());by.get(i).add(r);}));
  const orig=new Map(),fam=new Map(),put=(m,k,R)=>{if(!m.has(k))m.set(k,new Set());R.forEach(r=>m.get(k).add(r));};
  all.forEach(x=>{const R=by.get(x.id);if(!R)return;const k=bankFamily(x);put(fam,k,R);if(!x.variant)put(orig,k,R);});
  if(fam.size)all.forEach(x=>{
    const k=bankFamily(x),F=fam.get(k);if(!F)return;
    const same=new Set([...(by.get(x.id)||[]),...(x.variant?[]:orig.get(k)||[])]);
    out.set(x.key,{same:[...same],kin:[...F].filter(r=>!same.has(r))});
  });
  return out;
}
/** 題目卡片上的標示。 */
function seenTag(s){
  if(!s)return null;
  const L=s.same.length?s.same:s.kin,say=r=>r.name+'（'+seenDay(r.t)+'）';if(!L.length)return null;
  return h('span',{class:'bkseen'+(s.same.length?'':' kin'),title:L.map(say).join('\n')},(s.same.length?'出過：':'原題或改編題出過：')+say(L[0])+(L.length>1?' 等 '+L.length+' 份':''));
}
/** 「出過的考卷」視窗。done 在關閉後呼叫。 */
function openSeen(done){
  const file=h('input',{type:'file',id:'seenFile',accept:'.json,application/json',multiple:true,hidden:true}),list=h('div',{class:'bkseenl'}),msg=h('p',{class:'hint',role:'status'});
  const say=(t,bad)=>{msg.textContent=t;msg.style.color=bad?'var(--danger)':'';};
  const draw=()=>{
    const L=seenList();
    list.replaceChildren(...(L.length?L.map((r,i)=>h('div',{class:'bkmount'},h('span',{},h('b',{},r.name),h('small',{},seenDay(r.t)+'，題庫的題目 '+r.ids.length+' 題'),h('small',{class:'bkseenw'},'按「不算出過」：這份考卷的題目可以再被挑到，題庫不受影響')),
      h('button',{type:'button',class:'btn small','data-seen':i,onclick:()=>{const A=seenList();A.splice(i,1);say(seenPut(A)?'「'+r.name+'」不算出過了，題目可以再被挑到。':'這個瀏覽器不能儲存，沒有改成。');draw();}},'不算出過'))):[h('p',{class:'hint'},'還沒有紀錄。')]));
    save.disabled=!L.length;
  };
  file.onchange=async()=>{
    const F=[...file.files];file.value='';let L=seenList();const ok=[],bad=[];
    for(const fl of F){
      try{
        const text=await fl.text();let d;try{d=JSON.parse(text);}catch(e){throw new Error('不是考卷檔或備份檔');}
        if(d&&d.type===SEEN_FILE&&Array.isArray(d.exams)){
          d.exams.forEach(r=>{if(r&&Array.isArray(r.ids)&&r.ids.length)L=seenAdd(L,String(r.name||'考卷'),r.ids.map(String),+r.t||Date.now()).list;});ok.push('備份 '+d.exams.length+' 份');continue;
        }
        const r=BANK_HOST.examIds?await BANK_HOST.examIds(d,fl.name):null;if(!r)throw new Error(BANK_HOST.examIds?'不是考卷檔或備份檔':'這裡只能讀備份檔，考卷檔請到考卷工作台加入');
        if(!r.ids.length)throw new Error('裡面沒有從題庫挑的題目');
        L=seenAdd(L,r.name,r.ids,fl.lastModified||Date.now()).list;ok.push('「'+r.name+'」'+r.ids.length+' 題');
      }catch(e){bad.push(fl.name+'：'+e.message);}
    }
    if(ok.length&&!seenPut(L)){say('這個瀏覽器不能儲存，紀錄沒有加入。',true);return;}
    draw();say([ok.length?'已加入 '+ok.join('、'):'',...bad].filter(Boolean).join('；'),bad.length>0);
  };
  const save=h('button',{type:'button',class:'btn',id:'seenSave',onclick:()=>{const L=seenList();anchorDl('出過的題_'+seenDay(Date.now()).replace(/\//g,'-')+'.json',new Blob([JSON.stringify({type:SEEN_FILE,v:1,exams:L})],{type:'application/json'}));}},'存一份備份');
  modalBox('seenDlg','出過的考卷',done,close=>[h('div',{style:'font-weight:700;font-size:17px'},'出過的考卷'),
    h('p',{class:'hint',style:'margin:4px 0 10px'},'考卷列印、編譯 PDF、下載 Word 或 Overleaf 檔時，會自動記下用了哪些題；只是抽題或存考卷檔不算。紀錄只存在這台電腦的這個瀏覽器，清除瀏覽資料就會不見。換電腦時，可以讀回備份檔，'+(BANK_HOST.examIds?'或直接加入以前存的考卷檔。':'或到考卷工作台加入以前存的考卷檔。')),
    list,file,msg,h('div',{class:'addrow',style:'margin-top:12px'},h('button',{type:'button',class:'btn primary',id:'seenPick',onclick:()=>file.click()},BANK_HOST.examIds?'加入以前的考卷檔或備份…':'讀回備份…'),save,h('button',{type:'button',class:'btn',id:'seenClose',style:'margin-left:auto',onclick:close},'關閉'))],560);
  draw();
}
// © math.epi
// 依出處選題：把各家題庫的 source（出處）歸成幾大類，每類再分各家的細項。畫面在 bank.js 的 drawSources。
// 題庫檔的出處照光碟的寫法，不改。一題可以有好幾個出處，例如「106 學測、SUPER講義」同時算在大考和講義。
const SRC_CATS=[['bookex','課本例題（含隨堂練習）'],['bookhw','課本習題'],['book','課本（沒有分例題、習題）'],['work','習作'],['note','講義'],['paper','題本與測驗卷'],['school','學校段考'],['exam','大考與模擬題'],['own','精選題與自編題'],['lit','素養題'],['else','其他']];
const SRC_SCHOOL={'高師附中':'高師大附中','中山女高':'中山女中','景美女高':'景美女中','成功中學':'成功高中','嘉義中學':'嘉義高中','新竹中學':'新竹高中','道明高中':'道明中學','正心高中':'正心中學'}; // 同一所學校的不同寫法
const SRC_NAME={'習作／習作甲':'習作、習作甲','例題與隨堂練習':'例題、隨堂練習'};
// 三民光碟的課本題只標「課本」，但每一節的題號順序固定：例題和隨堂練習在前，接著習題，習題從一串觀念是非題開始；章末總複習整段是習題。
// 這裡記各節習題的第一個題號（0＝整節都是習題），由光碟的題號和題型整理；不在表上的節算「沒有分」。
const SRC_SANMIN=Object.fromEntries('mi611:14 mi612:23 mi613:18 mi614:0 mi621:27 mi622:25 mi623:0 mi631:23 mi632:25 mi633:0 mid11:17 mid21:23 mid22:13 mid23:0 mid31:25 mid32:19 mid33:0 mj111:14 mj112:20 mj113:21 mj114:30 mj115:0 mj121:26 mj122:19 mj123:27 mj124:0 mj131:30 mj132:33 mj133:20 mj134:0 mj211:292 mj212:294 mj213:0 mj221:255 mj222:204 mj223:0 mj231:285 mj232:279 mj233:282 mj234:0 mj241:359 mj242:139 mj243:0 mj251:336 mj252:391 mj253:497 mj254:0 mj311:163 mj312:223 mj313:296 mj314:179 mj315:0 mj321:238 mj322:206 mj323:176 mj324:0 mj331:275 mj332:309 mj333:195 mj334:0 mj411:219 mj412:242 mj413:216 mj414:180 mj415:0 mj421:262 mj422:252 mj423:0 mj431:210 mj432:144 mj433:0 mj441:204 mj442:312 mj443:202 mj444:0 mj511:17 mj512:18 mj513:16 mj514:27 mj515:0 mj521:30 mj522:447 mj523:0 mj531:27 mj532:21 mj533:0 mja11:56 mja12:67 mja13:0 mja21:67 mja22:69 mja23:0 mja31:74 mja32:67 mja33:50 mja34:0 mjb11:127 mjb12:176 mjb13:108 mjb14:0 mjb21:197 mjb22:108 mjb23:0 mjb31:112 mjb32:247 mjb33:0 mjc11:23 mjc12:16 mjc13:23 mjc14:0 mjc21:20 mjc22:27 mjc23:0 mjc31:23 mjc32:15 mjc33:0'.split(' ').map(t=>t.split(':')).map(([k,n])=>[k,+n]));
/** 三民課本題是例題還是習題：'ex'、'hw'，分不出來是 ''。 */
function srcSanmin(x){const m=x.publisher==='三民'&&/三民課本/.test(x.source)&&/^SANMIN-115-(\w{5})-(\d{4})/.exec(x.id),n=m?SRC_SANMIN[m[1]]:undefined;return n===undefined?'':+m[2]<n?'ex':'hw';}
/** 清單上顯示的出處：三民課本題補上例題或習題，其他照題庫檔的寫法。 */
const srcShow=x=>{const k=srcSanmin(x);return k?x.source.replace('三民課本','三民課本'+(k==='ex'?'例題、隨堂練習':'習題')):x.source;};
const srcMemo=new Map();
/** 一題的出處細項，每項的鍵是「大類、出版社、名稱」；段考和大考不分出版社，出版社是空的。 */
function srcKeys(x){
  if(x.noSrc)return []; // 線上題庫的舊目錄沒有出處
  const kind=srcSanmin(x),id=x.publisher+'\u0001'+x.source+'\u0001'+kind;let L=srcMemo.get(id);if(L)return L;
  const S=new Set(),pub=x.publisher,put=(c,n,p=pub)=>S.add([c,p,n].join('\u0001')),src=x.source.trim();
  const own=/^改編自.*(學測|分科測驗|指考)/.exec(src);
  if(!src)put('else','沒有標示出處');
  else if(own)put('own',own[1]+'改題');
  else{
    const T=src.replace(/例題、隨堂練習/g,'例題與隨堂練習').replace(/中正中學\(北\)/g,'中正高中［臺北］').replace(/指考\(([甲乙])\)/g,'指考$1').split(/[（）()、．，,\s]+/).map(t=>t.replace(/^\d+[.~]?(?!$)/,'').replace(/(段考題)?修?改$/,''))
      .filter(t=>t&&!/^\d+~?$|^[修改]$|^段考$|^試辦考試$|^參考試卷$|類題$(?<!仿課本類題)/.test(t));
    let past=false,school=false,test=false;
    T.forEach(t=>{
      const n=t.startsWith(pub)&&t!==pub?t.slice(pub.length):t;let m;
      if(t==='素養題')put('lit','標示素養題的題目');
      else if(/^各校(段考)?試題$/.test(t)||t==='名校')school=true;
      else if(/^各章節歷屆試題$/.test(t))past=true;
      else if(/模擬/.test(t))put('exam',n);
      else if(/^試辦[AB]$/.test(t)){put('exam','學測數'+t[2],'');test=true;}
      else if((m=/^(學測|指考|分科)(?:測驗)?數?([AB甲乙]?)(?:試題|補考)?$/.exec(t))){put('exam',(m[1]==='分科'?'分科測驗':m[1])+(m[2]?'數'+m[2]:''),'');test=true;}
      else if(/講義/.test(t))put('note',n);
      else if(/習作/.test(t))put('work',SRC_NAME[n]||n);
      else if(/^仿課本/.test(n))put('own',n);
      else if(/課本/.test(t)){const b=n.replace(/^課本/,'');const nm=SRC_NAME[b]||b||{ex:'例題、隨堂練習',hw:'習題'}[kind]||'課本';put(/例題|隨堂/.test(nm)?'bookex':nm==='習題'?'bookhw':'book',nm);}
      else if(/素養/.test(t)&&/題本/.test(t)){put('lit',n);put('paper',n);}
      else if(/素養/.test(t)){put('lit',n);put('own',n);}
      else if(/題本|卷$|評量|練習本|每日數學|極限教材/.test(t))put('paper',n);
      else if(/(高中|中學|女中|女高|附中|實中|一中|二中)(［.+］)?$/.test(t)){put('school',(SRC_SCHOOL[t]||t).replace('［','（').replace('］','）'),'');test=true;}
      else if(/自命題|自編題|精選|補充題|基礎題|計算機/.test(t))put('own',n);
      else put('else',n);
    });
    if((school||/段考/.test(src))&&!test)put('school','沒有標校名（'+pub+'）','');
    if(past&&!test)put('exam','歷屆試題');
    if(!S.size)put('else',src);
  }
  srcMemo.set(id,L=[...S]);return L;
}
const srcCat=k=>k.slice(0,k.indexOf('\u0001'));
/** 有沒有選到這一題的出處。S 是選定的出處：細項的鍵，或只有大類（整類都要）；空的＝不限。 */
const srcHit=(x,S)=>!S.size||srcKeys(x).some(k=>S.has(k)||S.has(srcCat(k)));
/** 整理成畫面用的樹：大類 → 出版社 → [細項的鍵, 名稱, 題數]，題數多的在前；大類的題數一題只算一次。課本例題照例題、隨堂練習排。
 *  S 是選定的出處：換了範圍以後沒有題目的也列出來（0 題），老師才看得到、取消得掉。 */
function srcTree(L,S){
  const num=new Map(),cat=new Map(),inc=(m,k)=>m.set(k,(m.get(k)||0)+1);
  L.forEach(x=>{const K=srcKeys(x);K.forEach(k=>inc(num,k));new Set(K.map(srcCat)).forEach(c=>inc(cat,c));});
  (S||[]).forEach(k=>{const c=k.includes('\u0001')?srcCat(k):k;if(c!==k&&!num.has(k))num.set(k,0);if(!cat.has(c))cat.set(c,0);});
  const rank=n=>{const i=['例題','例題、隨堂練習','隨堂練習'].indexOf(n);return i<0?9:i;};
  return SRC_CATS.filter(([c])=>cat.has(c)).map(([c,name])=>{
    const pubs=new Map();
    num.forEach((n,k)=>{const [a,p,t]=k.split('\u0001');if(a!==c)return;if(!pubs.has(p))pubs.set(p,[]);pubs.get(p).push([k,t,n]);});
    pubs.forEach(A=>A.sort((a,b)=>(c==='bookex'?rank(a[1])-rank(b[1]):/^沒有標校名/.test(a[1])-/^沒有標校名/.test(b[1]))||b[2]-a[2]));
    return {cat:c,name,n:cat.get(c),pubs:[...pubs].sort((a,b)=>!a[0]-!b[0]||(a[0]<b[0]?-1:1)).sort((a,b)=>(b[0]==='')-(a[0]===''))};
  });
}
/** 選定的出處，寫成一句話：「課本、講義（南一 EZ講義）」這種；太多就寫幾項。 */
function srcText(S){
  const L=SRC_CATS.flatMap(([c,name])=>{
    if(S.has(c))return [name];
    const I=[...S].filter(k=>k.startsWith(c+'\u0001')).map(k=>k.split('\u0001')).map(([,p,t])=>(p&&!t.includes('（')?p+' ':'')+(/^book/.test(c)&&!/^課本/.test(t)?'課本':'')+t);
    return I.length>3?[name+' '+I.length+' 項']:I;
  });
  return L.length>4?L.slice(0,4).join('、')+' 等 '+L.length+' 項':L.join('、');
}
/** 勾選或取消。k 是大類或細項；keys 是這個大類所有的細項（算上全部題庫）。細項全勾了就記成整類，之後多開題庫也算在內。 */
function srcSet(S,k,on,keys){
  const c=k.includes('\u0001')?srcCat(k):k;
  if(c===k){keys.forEach(t=>S.delete(t));if(on)S.add(c);else S.delete(c);return;}
  if(S.delete(c))keys.forEach(t=>S.add(t));
  if(on)S.add(k);else S.delete(k);
  if(keys.length&&keys.every(t=>S.has(t))){keys.forEach(t=>S.delete(t));S.add(c);}
}
// © math.epi
// 常用設定：把範圍、勾選的題庫、出處、自動挑題的題數存成一組，取名字，下次點一下就帶回來。
// 只存在這個瀏覽器（localStorage），考卷、講義工作台共用。只記設定和題庫名稱，不記題目。
// 一組：{name, mode 範圍的方式, whole 不限單元, units 單元, banks 勾選的題庫, skip 沒勾選的題庫, sources 出處, variant 原題或改編,
//        grid 直接填題數 [[planCell, 題數]], plan {on 依比例分配, types, ratio, units 各單元怎麼分, own 單元比重}}
const PRESET_KEY='exam-bank-presets';
const presetList=()=>{try{const L=JSON.parse(localStorage.getItem(PRESET_KEY)||'[]');return Array.isArray(L)?L.filter(p=>p&&p.name&&Array.isArray(p.units)&&Array.isArray(p.banks)&&p.plan):[];}catch(e){return [];}};
const presetPut=L=>{try{localStorage.setItem(PRESET_KEY,JSON.stringify(L));return true;}catch(e){return false;}};
/** 現在的設定。use＝{on 勾選而且範圍內有題目的題庫名稱, off 沒勾選的}。陣列都排序，才能比對有沒有改過。 */
function presetNow(use){
  const f=bankFilter,P=bankPlan,s=S=>[...S].sort();
  return {mode:f.mode,whole:f.whole,units:s(f.sections),banks:s(use.on),skip:s(use.off),sources:s(f.sources),variant:f.variant,
    grid:s(bankWant),plan:{on:P.on,types:s(P.types),ratio:P.ratio.slice(),units:P.units,own:s(P.own)}};
}
/** 帶入題數的設定（範圍、題庫、出處要看現在有哪些題庫，在 bank.js 的 presetApply）。 */
function presetPlan(p){
  const P=bankPlan,put=(m,L)=>{m.clear();(L||[]).forEach(([k,v])=>m.set(k,v));};
  put(bankWant,p.grid);put(P.types,p.plan.types);put(P.own,p.plan.own);P.on=!!p.plan.on;P.units=p.plan.units||'even';P.goal=null;
  if(Array.isArray(p.plan.ratio)&&p.plan.ratio.length===3)P.ratio=p.plan.ratio.slice();
}
/** 一組設定的實際範圍，例如「三A 1-3～2-2、3-1」。同一次段考各校範圍不同，所以名稱旁邊都要列出來。units 已排序。 */
function presetScope(p){
  if(p.whole)return p.mode==='year'?'全部年份':'全部範圍';
  if(p.mode==='year')return p.units.length>2?p.units.length+' 個年份':p.units.map(u=>u.split('\u0001').filter(Boolean).join(' ')).join('、');
  const by=new Map();p.units.map(u=>u.split('\u0001')).sort((a,b)=>netRank(a[0])-netRank(b[0])).forEach(a=>{if(!by.has(a[0]))by.set(a[0],[]);by.get(a[0]).push(a[2]||a[1]);});
  return [...by].map(([c,L])=>{
    const run=[];let rest=0; // [章, 起, 迄]：同一章連續的節合成一段
    L.map(s=>/^(\d+)-(\d+)/.exec(s)).map(m=>m?[+m[1],+m[2]]:null).sort((a,b)=>!a-!b||(a&&a[0]-b[0]||a&&a[1]-b[1]||0)).forEach(m=>{
      if(!m){rest++;return;}const r=run[run.length-1];if(r&&r[0]===m[0]&&m[1]<=r[2]+1)r[2]=m[1];else run.push([m[0],m[1],m[1]]);
    });
    const T=run.map(([a,b,e])=>a+'-'+b+(e>b?'～'+a+'-'+e:''));if(rest)T.push((T.length?'另 ':'')+rest+' 個單元');
    return bankCourse(c)+' '+T.join('、');
  }).join('；');
}
/** 「常用設定」那一塊。now() 現在的設定，null＝還沒選範圍；apply(p) 帶入並回傳少了什麼 {units,banks,sources}，不能帶入時回傳 null；hint() 建議的名稱；quick() 可以直接抽題時的 {n,run}；say 顯示訊息。 */
function presetBox(el,{now,apply,hint,quick,say}){
  let cur='',base='',lost=null,form=null; // cur 帶入的那一組；base 帶入後的設定，用來看有沒有改過；lost 帶入時少了的項目，更新時要留著；form 正在取名字（'new' 或 'name'）
  const FAIL='這個瀏覽器不能儲存，沒有存成。';
  const settle=name=>{cur=name;base=JSON.stringify(now());form=null;};
  const keep=p=>{const add=(k,L)=>{p[k]=[...new Set([...p[k],...L])].sort();};if(lost){add('units',lost.units);add('banks',lost.banks);add('sources',lost.sources);}return p;};
  const draw=()=>{
    const L=presetList(),n=now(),p=L.find(x=>x.name===cur);if(!p)cur='';
    if(!L.length&&!n){el.replaceChildren();return;}
    const btn=(id,t,fn,cls)=>h('button',{type:'button',class:'btn small'+(cls||''),id,onclick:fn},t);
    const chips=h('div',{class:'bkpre',role:'group','aria-label':'常用設定'},L.map(x=>h('button',{type:'button','data-preset-name':x.name,'aria-pressed':String(x.name===cur),onclick:async()=>{
      const r=await apply(x);if(!r)return;lost=r;settle(x.name);draw();
    }},h('b',{},x.name),presetScope(x)===x.name?null:h('small',{},presetScope(x)))));
    let foot,qk=null;
    if(form){
      const ren=form==='name',i=h('input',{type:'text',id:'bankPreName',maxlength:40,value:ren?cur:hint(),'aria-label':'常用設定的名稱'}),go=btn('bankPreOk','',()=>save(),' primary');
      const dup=()=>L.some(x=>x.name===i.value.trim()&&!(ren&&x.name===cur)),paint=()=>{go.textContent=dup()?(ren?'名稱重複':'換掉原本的「'+i.value.trim()+'」'):'儲存';go.disabled=!i.value.trim()||(ren&&dup());};
      const save=()=>{
        const name=i.value.trim();if(go.disabled)return;
        if(ren){if(!presetPut(L.map(x=>x===p?{...x,name}:x))){say(FAIL,true);return;}cur=name;form=null;}
        else{const d={name,...n};if(!presetPut(dup()?L.map(x=>x.name===name?d:x):[...L,d])){say(FAIL,true);return;}lost=null;settle(name);say('已存成常用設定「'+name+'」，下次點一下就能帶回來。');}
        draw();
      };
      i.oninput=paint;i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save();}else if(e.key==='Escape'){e.stopPropagation();form=null;draw();}};
      foot=[i,go,btn('bankPreNo','取消',()=>{form=null;draw();})];paint();
    }else{
      const dirty=p&&n&&JSON.stringify(n)!==base,q=p&&quick();
      qk=q;foot=[p?h('span',{class:'hint'},dirty?'設定改過了':'已帶入'):null,
        dirty?btn('bankPreUp','更新「'+cur+'」',()=>{if(!presetPut(L.map(x=>x===p?keep({name:cur,...n}):x))){say(FAIL,true);return;}settle(cur);say('已更新「'+cur+'」。');draw();}):null,
        n&&(!p||dirty)?btn('bankPreNew',L.length?'另存一組…':'把現在的設定存起來…',()=>{form='new';draw();}):null,
        p?btn('bankPreRen','改名',()=>{form='name';draw();}):null,
        p?btn('bankPreDel','刪除',()=>{
          if(!presetPut(L.filter(x=>x!==p))){say(FAIL,true);return;}
          say('已刪除常用設定「'+p.name+'」，題庫和考卷不受影響。',false,()=>{presetPut([...presetList().filter(x=>x.name!==p.name),p]);say('');draw();});cur='';draw();
        }):null];
    }
    el.replaceChildren(h('div',{class:'bkh'},'常用設定',h('span',{class:'hint'},L.length?'點一下就帶回來':'範圍、題庫、出處、題數一起記')),L.length?chips:'',h('div',{class:'bkpref'},foot),qk?btn('bankPreGo','抽 '+qk.n+' 題來看',qk.run,' primary'):'');
    const i=form&&el.querySelector('#bankPreName');if(i&&document.activeElement!==i){i.focus();i.select();}
  };
  // 設定變動時會一直呼叫；正在打名稱時不重畫
  return ()=>{if(!(form&&el.querySelector('#bankPreName')))draw();};
}
// © math.epi
// 這個檔案和 lock.js、cloud.js、net.js、bank.css 由考卷、講義兩個工作台共用（講義用 tools/build-bank.js 打包成一個檔）。
// 和工作台有關的事都交給 BANK_HOST（考卷的在 exam.js）：
//   doc 文件的名稱　html(文字) 排版成 HTML　figure(TikZ, 容器) 畫圖，畫不出來回傳 false　table(二維陣列) 表格元素　typeset(元素) 排數學式
//   used() 已經用過的題目代號（Set）　add(題目陣列) 放進文件，回傳 {note 提示文字, undo 復原}　options() 底部列的額外選項（可以沒有）
// 掛載題庫：開啟老師自己電腦裡的題庫檔（.json，或 lock.js 說明的加密檔 .exambank），或從雲端分享連結載入（cloud.js），依單元、難度、題型挑題，加進目前的考卷。
// 題庫只存在這個瀏覽器（IndexedDB），不會上傳；卸載就刪掉。
// 線上題庫（net.js）的題目先只有目錄（stub:true），畫到那一頁或加進考卷時才向伺服器拿內容。
//
// 題庫檔格式（type:'exam-bank'、v:1）：{type,v,title,items:[…]}，每題的欄位：
//   id 題庫內不重複的代號（必填）　stem 題目（必填，數學式用 $…$，空格用 \blank）
//   course 冊別　chapter 章　section 單元　level 難度（易／中／難）　type 題型（見 BANK_TYPES）
//   options 選項陣列　answer 答案（選擇題用 A、BD；填充題多個空格用全形分號；隔開）　solution 詳解　source 出處
//   figure 附圖　solutionFigure 詳解附圖　optionFigures 各選項的圖（陣列）　table 附表（二維陣列）
//   圖可以是 TikZ 字串，或圖片 {image:'data:image/png;base64,…',w,h}（照片、還沒重繪的圖）；附圖和詳解附圖有好幾張時用陣列
//   variant 0＝原題，其他＝改編　variantName 改編方式的名稱
//   publisher 出版社：同時掛載好幾家時可以篩選
//   unit 對應的共同單元 [冊別,章,單元]：各家章節編排不同時，用它把相同的單元合併成一列；沒有就看冊別、章和節號
//   units 大考題對應的課本單元：幾種選擇，每種是用到的所有單元 [冊別,章,節]，第一個是主要單元；unit 仍是年份
//   examStats 大考中心公布的統計（考古題原題才有），陣列，每筆 {exam 哪份考卷, no 題號, sub 第幾小題（可省略）, kind 答對率／得分率, rate 百分比, full 多選全對率（可省略）, disc 鑑別度百分比}
//   originStats 改編自哪一題大考題的統計，格式相同；卡片會標明是「原題」的數據
//   origin 原題的代號、duplicateOf 重複的那一題的代號：自動抽題用來避免同一份考卷抽到原題和它的改編
const BANK_DB='exam_bank',BANK_PAGE=20;
const BANK_TYPES={'單選題':'single','多選題':'multi','多重選擇題':'multi','是非題':'tf','填充題':'fill','選填題':'fill','混合題':'mixed','非選題':'calc','非選擇題':'calc','計算題':'calc','計算證明題':'calc','證明題':'calc','作圖題':'calc'};
const BANK_LEVELS=['易','中偏易','中','中偏難','難'],BANK_DIFFS=BANK_LEVELS; // 跟題目卡「難易度」選單的選項一致
const bankCache=new Map(); // 題庫 key → 題目陣列（關掉頁面就沒有了，下次再從 IndexedDB 讀）
// mode：範圍依課本單元（unit）或考試年份（year）；sections 是這個 mode 勾選的單元，other 是另一個 mode 的；whole：不限單元。sources：選定的出處（source.js），空的＝不限。off：沒有勾選的題庫（預設全部都用）
const bankFilter={mode:'unit',whole:false,sections:new Set(),other:new Set(),off:new Set(),levels:new Set(),types:new Set(),sources:new Set(),variant:'',text:'',page:0,sol:false,picked:false};
// 自動挑題避開出過的題（seen.js）：on 這一題出過就避開，kin 原題或改編題出過也避開；記在瀏覽器
const bankAvoid={on:true,kin:false};try{const v=localStorage.getItem(SEEN_OPT);if(v)[bankAvoid.on,bankAvoid.kin]=[v[0]==='1',v[1]==='1'];}catch(e){}
let bankSeen=new Map(); // seenMap 的結果，換題庫或改紀錄時重算
/** 自動挑題要不要避開這一題。 */
const bankSkip=x=>{const s=bankAvoid.on&&bankSeen.get(x.key);return !!s&&(s.same.length>0||bankAvoid.kin&&s.kin.length>0);};
const bankPicked=new Map(); // 題目鍵 → 題目
const bankWant=new Map(); // 自動挑題「直接填題數」：planCell（題型＋難度）→ 題數
// 自動挑題（plan.js）的設定：on 用「依比例分配」，types 題型 → 題數，ratio 易中難比重，units 各單元怎麼分（even 平均／size 依題庫多寡／own 自己設），own 單元 → 比重
const bankPlan={on:false,types:new Map(),ratio:PLAN_PRESETS.mid[1].slice(),units:'even',own:new Map(),seeds:new Map(),goal:null};
// 難易度比例記在瀏覽器，下次打開沿用：ratio 上次用的，mine 上次自己填的（按「自己填」時帶回來）
const RATIO_KEY='exam-bank-ratio',ratioOk=r=>Array.isArray(r)&&r.length===3&&r.every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&r[0]+r[1]+r[2]===100; // 合計 100% 才記，免得記到改到一半的數字
try{const o=JSON.parse(localStorage.getItem(RATIO_KEY)||'{}');if(ratioOk(o.ratio))bankPlan.ratio=o.ratio;if(ratioOk(o.mine))bankPlan.mine=o.mine;}catch(e){}
function ratioSave(){if(!ratioOk(bankPlan.ratio))return;try{localStorage.setItem(RATIO_KEY,JSON.stringify({ratio:bankPlan.ratio,mine:bankPlan.mine}));}catch(e){}}
const bankSeed=u=>{if(!bankPlan.seeds.has(u))bankPlan.seeds.set(u,Math.random()/2);return bankPlan.seeds.get(u);};
// 「加密另存」只給製作題庫的人用：網址加上 ?bankmaker 才會出現。老師掛載加密題庫後不能改密碼，也不能另存成沒加密的檔案
const BANK_MAKER=new URLSearchParams(location.search).has('bankmaker');

/** 對題庫資料庫的兩個表（meta 清單、data 內容）做一次交易。 */
function bankDb(mode,fn){
  return new Promise((res,rej)=>{
    const o=indexedDB.open(BANK_DB,1);
    o.onupgradeneeded=()=>{o.result.createObjectStore('meta',{keyPath:'key'});o.result.createObjectStore('data');};
    o.onerror=()=>rej(o.error);
    o.onsuccess=()=>{
      const db=o.result;
      try{
        const tx=db.transaction(['meta','data'],mode),out=fn(tx.objectStore('meta'),tx.objectStore('data'));
        tx.oncomplete=()=>{db.close();res(out&&out.result);};
        tx.onerror=tx.onabort=()=>{db.close();rej(tx.error);};
      }catch(e){db.close();rej(e);}
    };
  });
}

const bankStr=v=>v==null?'':String(v);
const bankStrs=v=>Array.isArray(v)?v.map(bankStr):[];
/** 整理大考統計：答對率或鑑別度不是數字的整筆略過。 */
const bankStats=v=>(Array.isArray(v)?v:[]).filter(s=>s&&Number.isFinite(s.rate)&&Number.isFinite(s.disc))
  .map(s=>({exam:bankStr(s.exam),no:bankStr(s.no),sub:bankStr(s.sub),kind:s.kind==='得分率'?'得分率':'答對率',rate:s.rate,full:Number.isFinite(s.full)?s.full:null,disc:s.disc}));
/** 題目卡片上的大考統計，每筆一段。origin 為真時標明是改編前原題的數據。 */
const bankStatEls=(L,origin)=>L.map(s=>h('span',{class:'bkstat',title:(origin?'這題是改編題，數據是原題的，不是這一題的。':'')+'大考中心公布的統計。'+(s.kind==='得分率'?'多選題以得分率代替答對率'+(s.full===null?'':'，全對率 '+s.full+'%')+'。':'')+'鑑別度是高分組（前 33%）減低分組（後 33%）的'+s.kind+'。'},
  (origin?'原題 ':'')+s.exam+' 第 '+s.no+' 題'+(s.sub&&!origin?'（第 '+s.sub+' 小題）':'')+'　',h('b',{},s.kind+' '+s.rate+'%'),'　',h('b',{},'鑑別度 '+(s.disc/100).toFixed(2))));
/** 整理一張圖：TikZ 字串或圖片物件；空的、格式不對的回傳 ''。 */
function bankPic(v){
  if(v&&typeof v==='object')return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(v.image)?{image:v.image,w:+v.w||0,h:+v.h||0}:'';
  return bankStr(v).trim()?bankParallel(bankStr(v),true):'';
}
/* 平行符號：各家題庫的 //、\parallel、∥ 讀進來時一律換成 BANK_PAR（和數學式編輯器相同），「不平行」（\nparallel、\not\parallel、\cancel{//}、∦）一律換成 BANK_NPAR（\npar：斜的 // 加一撇反斜線；考卷、講義的預覽和類別檔各自定義）。題庫檔本身不改。
   只換數學式 $…$ 裡面的，網址和文字裡的斜線不動。後面直接接數字的 \parallel 是光碟印壞的分數線，不換。 */
const BANK_PAR='\\mathrel{/\\!/}',BANK_NPAR='\\npar ',BANK_MATH=/(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])*\$)/;
const PAR_SRC=String.raw`(?:\\parallel(?![a-zA-Z])|[∥⫽]|／\s*／|(?<![:/])\/(?:\\[!,]|\s)*\/(?!\/))`;
const PAR_ANY=new RegExp(PAR_SRC+'|∦|\\\\nparallel'),PAR_ONLY=new RegExp('^\\s*'+PAR_SRC+'\\s*$');
const PAR_NOT=new RegExp(String.raw`\\(?:not|[bx]?cancel)(?![a-zA-Z])\s*(?:\{\s*${PAR_SRC}\s*\}|${PAR_SRC})|∦|\\nparallel(?![a-zA-Z])`,'g');
const PAR_RE=new RegExp(String.raw`\\mathrel\{\/\\!\/\}|(?:\\,)*(${PAR_SRC})(?:\\,)*(?!\s*\d)`,'g');
/** 一段數學式（含 $）。fig＝圖上的標示：兩邊都有東西才是平行，單獨一個 ∥ 是直的等號（標示等長）。 */
function parMath(t,fig){
  if(!PAR_ANY.test(t))return t;
  return t.replace(PAR_NOT,()=>BANK_NPAR).replace(PAR_RE,(m,sign,at,all)=>{
    if(!sign)return m; // 已經是 BANK_PAR
    const before=all.slice(0,at),after=all.slice(at+m.length);
    return /\\text\{$/.test(before)||(fig&&(/^\$+\s*$/.test(before)||/^\s*\$+$/.test(after)))?m:BANK_PAR;
  });
}
function bankParallel(s,fig){
  if(!PAR_ANY.test(s))return s;
  const L=s.split(BANK_MATH);
  // $a$//$b$：符號寫在兩段數學式中間，併成一段
  if(!fig)for(let i=2;i<L.length-1;i+=2)if(PAR_ONLY.test(L[i])&&!/^\$\$/.test(L[i-1]+L[i+1])&&!/^\$\$/.test(L[i+1])){L[i+1]=L[i-1].slice(0,-1)+BANK_PAR+L[i+1].slice(1);L[i-1]=L[i]='';}
  return L.map((t,i)=>i%2?parMath(t,fig):t).join('');
}
const bankPics=v=>(Array.isArray(v)?v:[v]).map(bankPic).filter(Boolean);

/* 聯立方程式的行距：各家題庫寫 cases，行距比數學式編輯器對齊後的式子擠。改成編輯器的寫法（\left\{＋aligned，換行加 4pt），預覽和 PDF 的行距才會完全相同。
   只加寬 cases 的換行不行：PDF 裡 cases 每行有固定高度，一般式子和分數要加的量不同。分段函數、矩陣、表格不動；看不出是不是聯立的也不動。 */
const SYS_ENV=/\\begin\{cases\}((?:(?!\\(?:begin|end)\{cases\})[\s\S])*)\\end\{cases\}|\\left\s*\\\{\s*\\begin\{array\}\{l\}((?:(?!\\(?:begin|end)\{array\})[\s\S])*)\\end\{array\}\s*\\right\s*\./g;
const SYS_REL=/[=<>]|\\(?:leqslant|geqslant|leqq|geqq|leq|geq|neq|le|ge|ne|lt|gt|in|perp|parallel|mathrel|npar)(?![a-zA-Z])/;
/** 切成一行一行；大括號、括號、內層環境裡的換行和 & 不算。每行是 {cells, gap}，gap 是換行處原本寫的間距。 */
function sysRows(t){
  const R=[{cells:[''],gap:''}];let d=0;
  t.replace(/\\begin\{[^{}]*\}|\\end\{[^{}]*\}|\\\\(\s*\[\s*-?[\d.]+\s*(?:pt|em|ex|mm|cm)\s*\])?|\\[a-zA-Z]+|\\[\s\S]|[\s\S]/g,(m,gap)=>{
    const w=R[R.length-1];
    if(!d&&/^\\\\/.test(m)){w.gap=(gap||'').replace(/\s/g,'');R.push({cells:[''],gap:''});return '';}
    if(!d&&m==='&'){w.cells.push('');return '';}
    if(m==='{'||m.startsWith('\\begin{'))d++;else if(m==='}'||m.startsWith('\\end{'))d--;
    w.cells[w.cells.length-1]+=m;return '';
  });
  if(R.length>1&&!R[R.length-1].cells.join('').trim())R.pop();
  return d?[]:R;
}
/** 這一行是不是條件式：關係符號要在第一個逗號、「若」「當」之前（分段函數的條件寫在後面；坐標括號裡的逗號不算），或是「x, y≥0」「x, y 為整數」這種範圍。 */
const sysRow=w=>{
  let t=w.cells[0].replace(/\\[,;:!]/g,' '),p;
  do{p=t;t=t.replace(/\([^()]*\)/g,'');}while(t!==p);
  if(SYS_REL.test(t.split(/[,，﹐]|\\text\s*\{[^{}]*[，,﹐若當]/)[0]))return true;
  const v=/^\s*([a-zA-Z](?:\s*[,，]\s*[a-zA-Z])+)\s*([\s\S]*)/.exec(t),L=v?v[1].split(/\s*[,，]\s*/):[];
  return !!v&&!w.cells[1]&&new Set(L).size===L.length&&(SYS_REL.test(v[2])||/^\\text\s*\{[^{}]*整數/.test(v[2]));
};
/** & 後面只能是編號或推得的結果（…①、⇒、∴），不能是分段函數的條件。 */
const SYS_TAIL=/^\s*(?:(?:\\[,;:! ]|\\q?quad(?![a-zA-Z])|\\text\s*\{)\s*)*(?:\\[cl]?dots|…|\\Rightarrow|\\therefore|∴|[①-⑳])/;
/** 開頭的負號包成 {-}：aligned 的 & 後面會把它當成減號，和後面的字空太開。 */
function sysMath(t){
  return t.replace(SYS_ENV,(m,a,b,at)=>{
    const R=sysRows(a===undefined?b:a);
    if(R.length<2||/=\s*$/.test(t.slice(0,at))||R.some(w=>w.cells.length>2||!sysRow(w)||(w.cells[1]&&!SYS_TAIL.test(w.cells[1]))))return m;
    return '\\left\\{\\begin{aligned}'+R.map((w,i)=>'&'+w.cells.map(c=>c.trim()).join('\\quad ').replace(/^(?:[-+]|\\[pm][mp](?![a-zA-Z]))/,'{$&}')+(i<R.length-1?'\\\\'+(w.gap||'[4pt]')+' ':'')).join('')+'\\end{aligned}\\right.';
  });
}
const bankSystem=s=>/\\begin\{(?:cases|array)\}/.test(s)?s.split(BANK_MATH).map((t,i)=>i%2?sysMath(t):t).join(''):s;

const bankTex=v=>bankSystem(bankParallel(bankStr(v)));

/** 大考題對應的課本單元：幾種選擇（例如數A、數B 各一種），每種是用到的所有單元 [冊別,章,節]，第一個是主要單元。沒有這個欄位或格式不對就是 null。 */
function bankUnits(v){
  const L=(Array.isArray(v)?v:[]).map(a=>(Array.isArray(a)?a:[]).filter(u=>Array.isArray(u)&&u.length===3).map(u=>bankStrs(u))).filter(a=>a.length);
  return L.length?L:null;
}

/** 解析題庫檔，整理欄位；不是題庫檔就丟出錯誤。locked＝題目來自加密題庫。 */
function bankParse(text,key,locked){
  let d;try{d=JSON.parse(text);}catch(e){throw new Error('檔案內容不是完整的 JSON');}
  if(!d||d.type!=='exam-bank'||!Array.isArray(d.items))throw new Error('這不是題庫檔');
  if(d.v!==1)throw new Error('題庫檔的格式版本是 '+d.v+'，這一版工作台只能讀版本 1');
  repairCtrlChars(d);
  const seen=new Set(),items=[];
  d.items.forEach(x=>{
    if(!x||typeof x!=='object')return;
    const id=bankStr(x.id).trim(),stem=bankTex(x.stem);
    if(!id||!stem.trim()||seen.has(id))return;
    seen.add(id);
    items.push({key:key+'/'+id,id,stem,locked:!!locked,publisher:bankStr(x.publisher),course:bankStr(x.course),chapter:bankStr(x.chapter),section:bankStr(x.section),unit:Array.isArray(x.unit)&&x.unit.length===3?bankStrs(x.unit):null,units:bankUnits(x.units),
      level:bankStr(x.level),type:bankStr(x.type),variant:parseInt(x.variant,10)||0,variantName:bankStr(x.variantName),family:bankStr(x.duplicateOf)||bankStr(x.origin)||id,source:bankStr(x.source),stats:bankStats(x.examStats),originStats:bankStats(x.originStats),
      options:bankStrs(x.options).map(bankTex),answer:bankTex(x.answer),solution:bankTex(x.solution),figures:bankPics(x.figure),solutionFigures:bankPics(x.solutionFigure),
      optionFigures:Array.isArray(x.optionFigures)?x.optionFigures.map(bankPic):[],table:Array.isArray(x.table)&&x.table.length?x.table.map(r=>bankStrs(r).map(t=>bankParallel(t))):null});
  });
  if(!items.length)throw new Error('題庫檔裡沒有可以用的題目');
  return {title:bankStr(d.title),items,skipped:d.items.length-items.length};
}

/** 存進 IndexedDB。同名的題庫視為更新：新的存好才刪舊的。lock 是記住的金鑰（加密題庫才有）。 */
async function bankKeep(key,name,r,data,extra){
  let old=[],kept=true;
  try{
    old=(await bankMetas()).filter(m=>m.name===name).map(m=>m.key);
    await bankDb('readwrite',(meta,st)=>{meta.put({key,name,count:r.items.length,t:Date.now(),...extra});st.put(data,key);old.forEach(k=>{meta.delete(k);st.delete(k);});});
  }catch(e){kept=false;}
  old.forEach(k=>bankForget(k));
  bankCache.set(key,r.items);
  return {key,name,count:r.items.length,skipped:r.skipped,kept,replaced:old.length>0,locked:!!extra.locked};
}
/** 掛載一個檔案；加密題庫會先問密碼，按取消回傳 null。瀏覽器裡存的仍是加密過的內容。 */
async function bankMount(file){
  const buf=await file.arrayBuffer(),key='b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),base=file.name.replace(/\.(json|exambank)$/i,'');
  const d=lockRead(buf);
  if(!d){const text=new TextDecoder().decode(buf),r=bankParse(text,key);return bankKeep(key,r.title||base,r,text,{});}
  let out=null;
  await lockAsk({title:'輸入題庫密碼',who:'題庫檔',note:'「'+(d.title||base)+'」有加密，要輸入密碼才能使用。',ok:'打開題庫',remember:true,run:async(pass,keep)=>{
    const k=await lockKey(pass,d.salt,d.iter),r=bankParse(await lockOpen(d,k),key,true);
    out=await bankKeep(key,r.title||base,r,buf,keep?{locked:true,lock:k}:{locked:true});
  }});
  return out;
}
/** 重新打開網頁後，解開之前掛載的加密題庫。 */
async function bankUnlock(m){
  const d=lockRead(await bankDb('readonly',(x,st)=>st.get(m.key)));
  return lockAsk({title:'輸入題庫密碼',who:'題庫檔',note:'「'+m.name+'」有加密，要輸入密碼才能使用。',ok:'打開題庫',remember:true,run:async(pass,keep)=>{
    const k=await lockKey(pass,d.salt,d.iter);bankCache.set(m.key,bankParse(await lockOpen(d,k),m.key,true).items);
    if(keep)await bankDb('readwrite',x=>x.put({...m,lock:k})).catch(()=>{});
  }});
}
/** 把已掛載的題庫另存成加密檔；電腦裡原本的檔案不會改變。 */
function bankEncrypt(m){
  return lockAsk({title:'加密另存題庫',note:'會下載一個加密檔，沒有密碼就打不開。密碼忘了沒有辦法救回，請記好密碼，並自己留一份沒加密的原始檔。',ok:'加密並下載',twice:true,run:async pass=>{
    const text=await bankDb('readonly',(x,st)=>st.get(m.key));
    if(typeof text!=='string')throw new Error('這個瀏覽器沒有存到題庫內容，請重新選檔後再試');
    anchorDl(m.name.replace(/[\\/:*?"<>|]/g,'_')+'.exambank',await lockMake(text,m.name,m.count,pass));
  }});
}
const bankMetas=async()=>(await bankDb('readonly',m=>m.getAll())).sort((a,b)=>a.t-b.t);
function bankForget(key){bankCache.delete(key);[...bankPicked.keys()].forEach(k=>{if(k.startsWith(key+'/'))bankPicked.delete(k);});}
async function bankItems(key){
  if(!bankCache.has(key)){
    const [m,v]=await Promise.all([bankDb('readonly',x=>x.get(key)),bankDb('readonly',(x,d)=>d.get(key))]);
    if(m.locked&&!m.lock)return null; // 還沒輸入密碼
    bankCache.set(key,bankParse(m.locked?await lockOpen(lockRead(v),m.lock):v,key,m.locked).items);
  }
  return bankCache.get(key);
}

/** 單元的鍵 [冊別,章,節號]。節名有節號（1-3 …）時只看節號：各家出版社的節名常常不同。冊別最後的「乙版」不看（南一選修的新版課本，章節和其他家相同）。 */
const bankUnitKey=([c,p,s])=>{
  c=c.replace(/乙版$/,'');const no=/^第\d+章總複習$/.test(s)?'總複習':(s.match(/^\d+-\d+/)||[s])[0];
  return (UNIT_SAME[[c,p,no].join('|')]||[c,UNIT_CHAPTER[c+'|'+p]||p,no]).join('\u0001');
};
/** 有些題庫檔的單元沒有標成共同單元，讀進來時在這裡併到內容相同的單元，題庫檔不用改。先是章名不同的，再是單一單元。 */
const UNIT_CHAPTER={
  '數學(二)|3 排列組合':'3 排列組合與機率','數學(二)|4 機率':'3 排列組合與機率','數學(三)B|3 平面向量':'3 平面上的比例','數學(四)B|1 空間概念與空間坐標系':'1 空間概念','數學(四)B|3 矩陣':'3 矩陣與資料表格',
  '選修數學甲(下)|1 二次曲線':'3 二次曲線','選修數學甲(下)|2 複數':'2 複數平面','選修數學甲(下)|3 隨機變數與二項分布':'1 分布與統計',
  '選修數學乙(下)|1 線性規劃':'3 線性規劃','選修數學乙(下)|2 複數':'2 複數平面','選修數學乙(下)|3 隨機變數與二項分布':'1 分布與統計'};
const UNIT_SAME={
  '數學(一)|1 數與式|1-2':['數學(一)','1 實數與指對數','1-1'], // 翰林 式的運算；其他家放在 1-1 實數
  '數學(四)B|3 平面上的比例|3-1':['數學(三)B','3 平面上的比例','3-3'],'數學(四)B|3 平面上的比例|3-2':['數學(三)B','3 平面上的比例','3-3'], // 龍騰放在四B，其他家在三B
  '數學(四)B|8 圓錐曲線|8-1':['數學(四)B','1 空間概念','1-3'],'數學(四)B|8 圓錐曲線|8-2':['數學(四)B','1 空間概念','1-3']}; // 龍騰 圓錐曲線
const bankUnit=x=>x.home||(x.home=bankUnitKey(x.unit||[x.course,x.chapter,x.section]));
/** 大考題對應的課本單元，換成單元的鍵。 */
const bankAlts=x=>x.alts||(x.alts=(x.units||[]).map(a=>[...new Set(a.map(bankUnitKey))]));
/** 大考題：unit 記的是年份，要用課本單元找的話看 units。 */
const bankIsExam=x=>!!x.units||/歷屆|歷年|改題|學測|指考|分科/.test(x.course);
/** 題目在不在選定的範圍裡。大考題用到好幾個單元時，全部都勾選了才算在範圍裡。 */
function bankInScope(x,f){
  if(f.mode==='year')return bankIsExam(x)&&(f.whole||f.sections.has(bankUnit(x)));
  return f.whole||(x.units?bankAlts(x).some(a=>a.every(u=>f.sections.has(u))):f.sections.has(bankUnit(x)));
}
/** 在目前的範圍裡，這一題算在哪個單元；跨單元的大考題算在主要單元。 */
function bankAt(x){
  const f=bankFilter;if(!x.units||f.mode==='year')return bankUnit(x);
  const L=bankAlts(x);return (L.find(a=>a.every(u=>f.sections.has(u)))||L[0])[0];
}
const bankOf=x=>x.key.slice(0,x.key.indexOf('/'));
/** 章或單元的名稱；幾家名稱不同時並列，例如「3-3 平面向量的應用／面積與二階行列式」。 */
const bankUnitName=L=>[...new Set(L.map((s,i)=>i?s.replace(/^\d+(-\d+)?\s*/,''):s))].filter((s,i,a)=>!i||s!==a[0].replace(/^\d+(-\d+)?\s*/,'')).join('／');
/** 冊別的簡稱：數學(三)A → 三A、數學(一) → 第一冊、選修數學甲(上) → 甲上；其他照原來的名稱。 */
const bankCourse=c=>{const a=/^數學\((.)\)([AB]?)$/.exec(c),b=/^選修數學([甲乙])\((.)\)$/.exec(c);return a?(a[2]?a[1]+a[2]:'第'+a[1]+'冊'):b?b[1]+b[2]:c;};
/** 每個單元一個短名稱，前面標出冊別，例如「三A　3-1 平面向量的運算」。L 是全部題目，use(x)：這一題所在的題庫有沒有勾選；回傳 單元的鍵 → {book 冊別, text 名稱, all 各家名稱}。
 *  各家節名不同時，用節號和共同單元相同、題數最多的那一個；都不同就用共同單元的名稱。只有一家、
 *  而且這個單元合併了好幾節時，寫成「8-1 向量的表示法 等 5 節」。名稱重複的（例如學測改題的數A、數B 都有「115 年」）再加上章名。 */
function bankUnitShort(L,use){
  const m=new Map(),out=new Map(),same=new Map(),most=c=>[...c].sort((a,b)=>b[1]-a[1])[0][0];
  const at=u=>{if(!m.has(u))m.set(u,{all:new Map(),own:new Map(),pubs:new Set(),std:''});return m.get(u);};
  L.forEach(x=>{const g=at(bankUnit(x));
    if(x.unit&&/^\d+-\d+\s*\S/.test(x.unit[2]))g.std=x.unit[2];
    const on=use(x);if(on)g.pubs.add(x.publisher);
    (on?[g.all,g.own]:[g.all]).forEach(c=>c.set(x.section,(c.get(x.section)||0)+1));
    if(x.units)x.units.flat().forEach(t=>{const o=at(bankUnitKey(t));if(!o.std)o.std=t[2];});});
  m.forEach((g,u)=>{
    const [c,p,no]=u.split('\u0001'),S=g.own.size?g.own:g.all,hit=new Map([...S].filter(([s])=>(s.match(/^\d+-\d+/)||[s])[0]===no));
    const first=[...S.keys()].sort((a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true}))[0];
    const text=(no==='總複習'||[...S.keys()].every(s=>/^第\d+章總複習$/.test(s))&&S.size?'總複習':g.pubs.size===1&&S.size>1?first+' 等 '+S.size+' 節':hit.size?most(hit):S.size!==1&&g.std||S.size&&most(S))||'未標示單元';
    const o={book:bankCourse(c),text,all:bankUnitName([...g.all.keys()]),chapter:p.replace(/^\d+\s*/,'')},k=o.book+'\u0001'+text;
    out.set(u,o);same.set(k,(same.get(k)||[]).concat(o));
  });
  const dup=new Set([...same.values()].filter(G=>G.length>1).flat()),books=new Set([...dup].map(o=>o.book));
  out.forEach(o=>{if(o.chapter&&(dup.has(o)||books.has(o.book)&&!/^\d+-\d+/.test(o.text)))o.text=o.chapter+'　'+o.text;});
  return out;
}
function bankMatch(x,f){
  return !f.off.has(bankOf(x))&&bankInScope(x,f)
    &&(!f.levels.size||f.levels.has(x.level))&&(!f.types.size||f.types.has(x.type))
    &&(!f.variant||(f.variant==='orig')===(x.variant===0))&&srcHit(x,f.sources)
    &&(!f.text||(x.net?netHit(x,f.text):f.text.toLowerCase().split(/\s+/).filter(Boolean).every(t=>(x.stem+' '+x.options.join(' ')+' '+x.source+' '+x.id).replaceAll(BANK_PAR,'//').replace(/\\npar(?![a-zA-Z]) ?/g,'∦').toLowerCase().includes(t))));
}

/* ── 自動抽題 ── */
const bankCell=x=>x.type+'\u0001'+x.level;
const bankOwnFamily=x=>bankOf(x)+'/'+x.family;
const bankFamily=x=>x.kin||bankOwnFamily(x);
/** 題目和選項去掉空白、標點和排版指令後的文字，用來找出不同題庫裡的同一題。 */
const bankSig=x=>x.sig||(x.sig=[x.stem,...x.options].join('|').replace(/\\(?:left|right|displaystyle|quad|[,;!: ])(?![a-zA-Z])/g,'').replace(/\\[dt]frac/g,'\\frac').replace(/[\s${}，。、；：,.;:？?（）()]/g,''));
/** 不同題庫的同一題算成同一道原題（kin），自動抽題就不會兩題都抽到；twins 是另外幾家也有這一題的出版社。 */
function bankLink(all){
  const by=new Map(),kin=new Map();
  all.forEach(x=>{x.kin='';x.twins=[];if(x.variant)return;const k=bankSig(x);if(!by.has(k))by.set(k,[]);by.get(k).push(x);});
  const root=k=>{while(kin.has(k))k=kin.get(k);return k;};
  by.forEach(L=>{
    if(L.length<2)return;
    const first=root(bankOwnFamily(L[0])),pubs=[...new Set(L.map(x=>x.publisher))];
    L.forEach(x=>{const k=root(bankOwnFamily(x));if(k!==first)kin.set(k,first);x.twins=pubs.filter(p=>p&&p!==x.publisher);});
  });
  if(kin.size)all.forEach(x=>{x.kin=root(bankOwnFamily(x));});
}
/** 可以抽的題目：符合範圍，不在考卷裡，也不是要避開的出過的題。 */
function bankPool(all,f,used){return all.filter(x=>!used.has(x.id)&&!bankSkip(x)&&bankMatch(x,{...f,levels:new Set(),types:new Set(),text:''}));}
/** 從 L 隨機抽 n 題；同一道原題和它的改編只抽其中一題（taken 記錄已經抽過的）。 */
function bankDraw(L,n,taken){
  const a=L.slice(),out=[];
  while(a.length&&out.length<n){
    const x=a.splice(Math.floor(Math.random()*a.length),1)[0],k=bankFamily(x);
    if(!taken.has(k)){taken.add(k);out.push(x);}
  }
  return out;
}

/* ── 視窗 ── */
const bankTypeStyle=t=>tcStyle(BANK_TYPES[t]||'calc');
const bankTypeColor=t=>TYPE_COLOR[BANK_TYPES[t]||'calc'].l; // 深色底部列用的亮色
/** 難易度：文字加上三格刻度（易 1 格、中 2 格、難 3 格）。 */
function bankLevelEl(lv){
  const i=BANK_LEVELS.indexOf(lv),n=i<0?0:i<1?1:i<4?2:3,c=['none','easy','mid','hard'][n];
  return h('span',{class:'bklv',style:`--c:var(--bk-${c})`},h('i',{'aria-hidden':'true'},[1,2,3].map(k=>h('b',{class:k<=n?'f':''}))),lv?'難度 '+lv:'未標示難度');
}
/** 大考題用到的課本單元，例如「三A 3-2 平面向量的內積＋三A 1-3 三角的和差角公式」。 */
function bankUnitsText(x){
  const f=bankFilter,i=bankAlts(x).findIndex(a=>a.every(u=>f.sections.has(u)));
  return x.units[Math.max(0,i)].map(([c,,s])=>bankCourse(c)+' '+s).join('＋');
}
/** 題目的內容：題幹、圖、表、選項；開了「顯示答案與詳解」也放答案。 */
function bankBody(x){
  const rich=t=>{const e=h('div',{style:'white-space:pre-line'});e.innerHTML=BANK_HOST.html(t);return e;};
  const drawing=b=>{
    const box=h('div',{class:'bkfig'});
    if(b.image){box.append(h('img',{src:b.image,alt:'',style:'max-width:min(100%,'+(b.w?Math.min(b.w,420):420)+'px);max-height:300px'}));return box;}
    if(!BANK_HOST.figure(b,box))box.append(h('div',{class:'hint'},'這張圖無法預覽，加入'+BANK_HOST.doc+'後編譯才會顯示。'));
    return box;
  };
  const body=h('div',{class:'bkbody'},rich(x.stem));
  body.append(...x.figures.map(drawing));
  if(x.table)body.append(h('div',{class:'bkfig'},BANK_HOST.table(x.table)));
  if(x.options.length||x.optionFigures.length){
    const n=Math.max(x.options.length,x.optionFigures.length);
    body.append(h('div',{class:'bkopts'},Array.from({length:n},(_,i)=>h('div',{class:'bkopt'},h('span',{},'('+String.fromCharCode(65+i)+') '),rich(x.options[i]||''),x.optionFigures[i]?drawing(x.optionFigures[i]):null))));
  }
  if(bankFilter.sol){
    body.append(h('div',{class:'bksol'},h('div',{class:'bkans'},'答案',rich(x.answer||'（題庫沒有附答案）')),x.solution?rich(x.solution):null,
      x.solutionFigures.map(drawing)));
  }
  return body;
}
function bankCard(x,used,onPick,onSwap){
  const inExam=used.has(x.id);
  const cb=h('input',{type:'checkbox',class:'bkpick',checked:bankPicked.has(x.key),disabled:inExam,'aria-label':'選這一題','data-bank':x.id,onchange:()=>{if(cb.checked)bankPicked.set(x.key,x);else bankPicked.delete(x.key);onPick();}});
  const body=bankBody(x);
  const meta=h('div',{class:'bkmeta'},h('span',{class:'bktype',style:bankTypeStyle(x.type)},x.type||'未標示題型'),bankLevelEl(x.level),
    [bankFilter.manyPubs?x.publisher:'',x.section,x.units?'單元：'+bankUnitsText(x):'',srcShow(x),x.variant?x.variantName||'改編':''].filter(Boolean).map(t=>h('span',{},t)),bankStatEls(x.stats||[],false),bankStatEls(x.originStats||[],true),x.twins&&x.twins.length?h('span',{class:'bktwin',title:'自動抽題時，這幾家的同一題只會抽一題'},x.twins.join('、')+'也有這一題'):null,seenTag(bankSeen.get(x.key)),inExam?h('span',{class:'bkin'},'已在'+BANK_HOST.doc+'裡'):null,
    onSwap?h('button',{type:'button',class:'btn small','data-act':'swap',title:'換成同單元、同題型、同難度的另一題',onclick:()=>onSwap(x)},'換一題'):null);
  // 點卡片任何地方都能勾選；正在選取文字、或點到按鈕時不算
  return h('div',{class:'bkcard'+(inExam?' used':''),onclick:e=>{if(inExam||e.target.closest('button,input,a')||String(getSelection()))return;cb.click();}},cb,h('div',{style:'min-width:0'},meta,body));
}

/** 所有掛載的題目（電腦裡的題庫，加上打開的線上題庫）；broken 是讀不出來的題庫名稱，沒解鎖的題庫標 m.shut。 */
async function bankAll(metas){
  const all=[],broken=[];
  for(const m of metas){try{const L=await bankItems(m.key);m.shut=!L;for(const x of L||[])all.push(x);}catch(e){broken.push(m.name);}}
  if(netMe)for(const b of netMe.books)if(b.on)for(const x of b.items)all.push(x);
  return {all,broken};
}

async function openBankDlg(){
  if(document.getElementById('bankDlg'))return;
  const f=bankFilter,all=[];let metas=[],stored=true;
  const presets=h('div',{id:'bankPresets'}),mounts=h('div',{id:'bankMounts'}),scope=h('div',{id:'bankScope'}),sources=h('div',{id:'bankSrc'}),auto=h('div',{id:'bankAuto'}),filters=h('div',{id:'bankFilters'}),list=h('div',{id:'bankList'}),msg=h('div',{id:'bankMsg',role:'status'}),mix=h('div',{id:'bankMix'});
  const stat=(id,label)=>h('div',{id},h('dt',{},label),h('dd',{},'0')),stats=h('dl',{class:'bkstats'},stat('bankStAll','題庫'),stat('bankStHit','符合'),stat('bankStPick','已選')),setStat=(i,n)=>{stats.children[i].lastChild.textContent=n.toLocaleString('zh-TW');};
  const panes=h('div',{class:'bkpanes'},h('div',{class:'bkpane bkside'},presets,scope,mounts,sources,auto),h('div',{class:'bkpane bkmain'},filters,list));
  const file=h('input',{type:'file',accept:'.json,.exambank,application/json',multiple:true,hidden:true,id:'bankFile'});
  const add=h('button',{type:'button',class:'btn bkgo',id:'bankAdd'}),clear=h('button',{type:'button',class:'btn bkghost',id:'bankClear',onclick:()=>{bankPicked.clear();bankPlan.goal=null;f.picked=false;draw();}},'取消全部選取');
  let put=()=>{};
  const {ov}=modalBox('bankDlg','掛載題庫',null,close=>{
    put=async(list,note)=>{
      const used=BANK_HOST.used(),L=list.filter(x=>!used.has(x.id));if(!L.length)return;
      if(L.some(x=>x.stub)){
        ov.inert=true;say('讀取題目中…');
        try{await netFill(L);}catch(e){ov.inert=false;await netFail(e);return;}
        ov.inert=false;if(!ov.isConnected)return;
      }
      const r=BANK_HOST.add(L);L.forEach(x=>bankPicked.delete(x.key));bankPlan.goal=null;f.picked=false;close();
      toast('已加入 '+L.length+' 題。'+(note||'')+(r.note||''),r.undo);
    };
    add.onclick=()=>put([...bankPicked.values()]);
    return [h('div',{class:'bkhead'},h('h2',{},'掛載題庫',h('span',{class:'bksafe'},NET_ON?'電腦裡的題庫檔只在這個瀏覽器裡讀取，不會上傳':'只在這個瀏覽器裡讀取，不會上傳')),stats,
      h('span',{class:'addrow'},NET_ON?h('button',{type:'button',class:'btn bkghost',id:'bankNet',onclick:()=>netOpen()},'線上題庫…'):null,h('button',{type:'button',class:'btn bkghost',id:'bankPick',onclick:()=>file.click()},'選題庫檔…'),h('button',{type:'button',class:'btn bkghost',id:'bankCloud',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'),h('button',{type:'button',class:'btn bkghost',id:'bankClose',onclick:close},'關閉'))),
      file,msg,panes,h('div',{class:'bkfoot'},mix,BANK_HOST.options?BANK_HOST.options():null,clear,add)];
  },1500);
  const say=(t,bad,undo)=>{msg.replaceChildren(t,undo?h('button',{type:'button',class:'btn small',style:'margin-left:10px',onclick:undo},'復原'):'');msg.classList.toggle('bad',!!bad);};

  /* 線上題庫 */
  let picking=false; // 正在選冊：中間只顯示選冊表
  const NET_WAITING='正在用記住的帳號連線上題庫，請稍候…';
  const netOpen=async()=>{
    if(netTok){ // 已經登入，或這台電腦記住了登入：不用再問密碼
      const wait=!netMe||netWait;
      if(wait){say(NET_WAITING);try{await netResume();}catch(e){await netFail(e);}if(!ov.isConnected)return;}
      if(netMe){picking=netMe.books.length>0&&(!wait||!netMe.books.some(b=>b.on));await reload();if(msg.textContent===NET_WAITING)say('');return;}
      if(netTok)return; // 連不上網站，登入還留著，可以再按一次
    }
    if(await netLogin()){picking=!!netMe&&netMe.books.length>0&&!netMe.books.some(b=>b.on);await reload();say(netMe&&netMe.books.length?'已登入線上題庫。':'這個帳號目前沒有可以用的題庫，請向題庫管理者詢問。',!(netMe&&netMe.books.length));}
  };
  // 線上題庫出錯：帳號不能用時 netCall 已經登出；題庫停用或更新時重新讀清單
  const netFail=async e=>{if(e.why==='book')try{await netLoad();}catch(x){e=x;}await reload();say(e.message,true);};
  const netChoose=async L=>{
    say('讀取題庫目錄…');ov.inert=true;
    try{for(const b of netMe.books)if(b.on&&!L.includes(b))await netBook(b,false);await netOpenBooks(L);netSave();picking=false;}catch(e){ov.inert=false;picking=false;await netFail(e);return;}
    ov.inert=false;await reload();say('');
  };
  const reload=async()=>{
    try{metas=await bankMetas();stored=true;}catch(e){stored=false;}
    if(!stored)metas=[...bankCache].map(([key,items])=>({key,name:(metas.find(m=>m.key===key)||{}).name||'題庫',count:items.length}));
    const {all:got,broken}=await bankAll(metas);all.length=0;for(const x of got)all.push(x);
    if(netMe&&f.text&&netHits.text!==f.text)try{await netSearch(f.text);}catch(e){} // 換了題庫，重新找一次
    if(broken.length)say('這些題庫讀不出來，請卸載後重新選檔：'+broken.join('、'),true);
    // 換了題庫以後，已經不存在的條件要清掉，否則會一題都篩不到
    scopeFix();[...f.off].forEach(k=>{if(!all.some(x=>bankOf(x)===k))f.off.delete(k);});
    bankLink(all);bankSeen=seenMap(all);f.manyPubs=uniq('publisher').length>1;
    [['levels','level'],['types','type']].forEach(([k,p])=>[...f[k]].forEach(v=>{if(!all.some(x=>x[p]===v))f[k].delete(v);}));
    if(!all.some(x=>x.variant))f.variant='';
    if(f.sources.size){const has=new Set(all.flatMap(srcKeys));[...has].forEach(k=>has.add(srcCat(k)));f.sources.forEach(k=>{if(!has.has(k))f.sources.delete(k);});}
    draw();
  };
  // shared＝來自分享連結：檔案沒加密就提醒
  const mountFiles=async(L,shared)=>{
    const ok=[],bad=[],open=[];let lost=false;
    for(const fl of L){
      try{const r=await bankMount(fl);if(!r)continue;if(shared&&!r.locked)open.push(r.name);ok.push((r.replaced?'已更新「':'已掛載「')+r.name+'」'+r.count+' 題'+(r.skipped?'（另有 '+r.skipped+' 題缺題目或代號重複，沒有讀入）':''));if(!r.kept){lost=true;metas.push({key:r.key,name:r.name});}}
      catch(e){bad.push(fl.name+'：'+e.message);}
    }
    await reload();
    say([...ok,...bad].join('；')+(lost?'。這個瀏覽器無法記住題庫，關掉網頁後要重新選檔。':'')+(open.length?'。提醒：「'+open.join('」「')+'」沒有加密，拿到連結的人都能下載':''),bad.length>0);
  };
  file.onchange=()=>{const L=[...file.files];file.value='';mountFiles(L);};
  // 題庫檔也可以直接拖進視窗
  ov.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();ov.classList.add('over');}});
  ov.addEventListener('dragleave',e=>{if(!ov.contains(e.relatedTarget))ov.classList.remove('over');});
  ov.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();ov.classList.remove('over');const L=[...e.dataTransfer.files];if(L.length)mountFiles(L);});
  const changedFilter=()=>{f.page=0;drawList();};
  const chips=(label,values,set)=>h('span',{role:'group','aria-label':label},h('span',{class:'bklab'},label),h('span',{class:'bkseg'},
    values.map(v=>h('button',{type:'button','data-v':v,'aria-pressed':String(set.has(v)),onclick:e=>{if(set.has(v))set.delete(v);else set.add(v);e.currentTarget.setAttribute('aria-pressed',set.has(v));changedFilter();}},v||'未標示'))));
  const toTop=()=>{if(innerWidth<=900)filters.scrollIntoView({block:'start'});else filters.parentElement.scrollTop=0;};
  const uniq=p=>[...new Set(all.map(x=>x[p]))];
  const order=(L,O)=>L.sort((a,b)=>(O.indexOf(a)+1||99)-(O.indexOf(b)+1||99));
  const TYPES=Object.keys(BANK_TYPES);
  /** 目前的 mode 裡所有的單元，照冊別、章、節排；考試年份照題庫裡的順序。 */
  function scopeUnits(mode){
    const S=new Set();
    all.forEach(x=>{if(mode==='year'){if(bankIsExam(x))S.add(bankUnit(x));}else if(x.units)bankAlts(x).flat().forEach(u=>S.add(u));else if(!bankIsExam(x))S.add(bankUnit(x));});
    const L=[...S];if(mode==='year')return L;
    const cmp=(a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true});
    return L.map(u=>u.split('\u0001')).sort((a,b)=>netRank(a[0])-netRank(b[0])||cmp(a[0],b[0])||cmp(a[1],b[1])||cmp(a[2],b[2])).map(a=>a.join('\u0001'));
  }
  const setMode=m=>{if(f.mode===m)return;f.mode=m;f.whole=false;[f.sections,f.other]=[f.other,f.sections];};
  /** 題庫換了以後：沒有的單元取消勾選；只剩一種選範圍的方式時就用那一種。 */
  function scopeFix(){
    const has={unit:new Set(scopeUnits('unit')),year:new Set(scopeUnits('year'))},b=f.mode==='year'?'unit':'year';
    [[f.sections,f.mode],[f.other,b]].forEach(([S,m])=>[...S].forEach(u=>{if(!has[m].has(u))S.delete(u);}));
    if(!has[f.mode].size&&has[b].size)setMode(b);
  }
  const scoped=()=>f.whole||f.sections.size>0;
  const step=(n,t,hint)=>h('div',{class:'bkh bkstep'},h('span',{},h('i',{},n),t),hint);
  /** ① 選範圍：冊別 → 章 → 單元。題數是所有題庫合計；大考題跨單元的，要用到的單元都勾選了才算進來。 */
  function drawScope(){
    if(!all.length){scope.replaceChildren();return;}
    const both=scopeUnits('unit').length&&scopeUnits('year').length,L=scopeUnits(f.mode),name=unitNames(),num=new Map(L.map(u=>[u,0])),cross=new Map(),inc=(m,u)=>m.set(u,(m.get(u)||0)+1);
    all.forEach(x=>{
      if(f.mode==='year'){if(bankIsExam(x))inc(num,bankUnit(x));}
      else if(x.units){const A=bankAlts(x);new Set(A.filter(a=>a.length===1).flat()).forEach(u=>inc(num,u));new Set(A.filter(a=>a.length>1).flat()).forEach(u=>inc(cross,u));}
      else if(!bankIsExam(x))inc(num,bankUnit(x));
    });
    const tree=new Map(),kept=scope.querySelector('.bktree'),top=kept?kept.scrollTop:0;
    L.forEach(u=>{const [c,p]=u.split('\u0001');if(!tree.has(c))tree.set(c,new Map());const m=tree.get(c);if(!m.has(p))m.set(p,[]);m.get(p).push(u);});
    const sum=h('span',{class:'hint',id:'bankScopeSum'}),syncs=[];
    const after=()=>{syncs.forEach(s=>s());sumUp();drawMounts();drawAuto();changedFilter();};
    const sumUp=()=>{sum.textContent=f.whole?'全部範圍':f.sections.size?'已選 '+f.sections.size+(f.mode==='year'?' 個年份':' 個單元'):'請先勾選';};
    /** 一個勾選框管 units 全部；勾了單元就不再是「全部範圍」。 */
    const box=(units,attrs)=>{
      const b=h('input',{type:'checkbox',...attrs,onchange:()=>{f.whole=false;units.forEach(u=>{if(b.checked)f.sections.add(u);else f.sections.delete(u);});after();}});
      const sync=()=>{const n=units.filter(u=>f.sections.has(u)).length;b.checked=n===units.length;b.indeterminate=n>0&&n<units.length;};sync();syncs.push(sync);return b;
    };
    const groups=[...tree].map(([c,m])=>{
      const units=[...m.values()].flat(),n=h('em',{}),sync=()=>{const k=units.filter(u=>f.sections.has(u)).length;n.textContent=k?'已選 '+k:'';};sync();syncs.push(sync);
      const open=scopeOpen.has(c)?scopeOpen.get(c):tree.size===1||units.some(u=>f.sections.has(u));
      return h('details',{class:'bkbook',open,'data-book':c,ontoggle:e=>scopeOpen.set(c,e.target.open)},h('summary',{},h('b',{},bankCourse(c)||'未分類'),n),
        [...m].map(([p,us])=>h('div',{class:'bkunit'},h('label',{},box(us),h('b',{},p||'未分類')),
          h('div',{class:'bkunits'},us.map(u=>h('label',{title:name.all(u)},box([u],{'data-unit':u.split('\u0001').join('|')}),h('span',{},name.text(u)),
            h('em',{title:cross.has(u)?'另有 '+cross.get(u)+' 題大考題還用到別的單元，要把用到的單元都勾選才會出現':''},num.get(u)+' 題'+(cross.has(u)?'＋跨單元 '+cross.get(u):''))))))));
    });
    const whole=h('input',{type:'checkbox',id:'bankWhole',onchange:()=>{f.whole=whole.checked;if(f.whole)f.sections.clear();after();}});syncs.push(()=>{whole.checked=f.whole;});whole.checked=f.whole;
    const mode=h('div',{class:'bkseg bkfull',id:'bankMode2',role:'group','aria-label':'選範圍的方式'},[['unit','依課本單元'],['year','依考試年份']].map(([v,n])=>h('button',{type:'button','data-scope':v,'aria-pressed':String(f.mode===v),onclick:()=>{setMode(v);drawScope();drawMounts();drawAuto();changedFilter();}},n)));
    const list=h('div',{class:'bktree'},h('label',{class:'bkwhole'},whole,h('span',{},f.mode==='year'?'全部年份':'全部範圍（不限單元）')),groups);
    scope.replaceChildren(step('1','選範圍',sum),both?mode:'',list);list.scrollTop=top;sumUp();
  }
  /** 單元的鍵 → 顯示的名稱：name(u) 是文字，name.tag(u) 是把冊別標出來的畫面，滑鼠停在上面會列出各家的名稱。 */
  function unitNames(){
    const m=bankUnitShort(all,x=>!f.off.has(bankOf(x))),of=u=>m.get(u)||{book:'',text:'未標示單元',all:''},name=u=>{const o=of(u);return (o.book?o.book+'　':'')+o.text;};
    name.tag=u=>{const o=of(u);return h('span',{class:'bkname',title:o.all},o.book?h('b',{},o.book):null,h('span',{},o.text));};
    name.text=u=>of(u).text;name.all=u=>of(u).all;
    return name;
  }
  /** 單元照範圍清單的順序排。 */
  const byScope=L=>{const at=new Map(scopeUnits(f.mode).map((u,i)=>[u,i]));return [...new Set(L)].sort((a,b)=>(at.has(a)?at.get(a):1e9)-(at.has(b)?at.get(b):1e9));};
  /** 「避開出過的題」的開關，和「出過的考卷」視窗的入口。 */
  function avoidBox(){
    const n=seenList().length,A=bankAvoid,used=BANK_HOST.used(),want={...f,levels:new Set(),types:new Set(),text:''};
    const hit=n?all.filter(x=>bankSeen.has(x.key)&&!used.has(x.id)&&bankMatch(x,want)).map(x=>bankSeen.get(x.key)):[],same=hit.filter(s=>s.same.length).length,kin=hit.filter(s=>!s.same.length&&s.kin.length).length;
    const keep=()=>{try{localStorage.setItem(SEEN_OPT,(A.on?'1':'0')+(A.kin?'1':'0'));}catch(e){}drawAuto();};
    const box=(id,k,t,c,off)=>{const i=h('input',{type:'checkbox',id,checked:A[k]&&!off,disabled:!!off,onchange:()=>{A[k]=i.checked;keep();}});return h('label',{},i,h('span',{},t),h('em',{},c?c+' 題':''));};
    const open=h('button',{type:'button',class:'btn small',id:'bankSeenOpen',onclick:()=>openSeen(()=>{bankSeen=seenMap(all);drawAuto();drawList();})},n?'出過的考卷（'+n+' 份）…':BANK_HOST.examIds?'加入以前的考卷…':'讀回備份…');
    return h('div',{class:'bkavoid'},n?[box('bankAvoid','on','避開出過的題',same),box('bankAvoidKin','kin','原題或改編題出過的，也避開',kin,!A.on)]:h('p',{class:'hint'},'考卷印出來以後會記下用過的題，下次自動挑題可以避開。'),open);
  }
  /* 常用設定（preset.js） */
  const bankName=k=>{const m=metas.find(m=>m.key===k)||(netMe?netMe.books.find(b=>b.key===k):null);return m?m.name||m.title:'';};
  let inUse={on:[],off:[]}; // 範圍裡有題目的題庫，勾選的和沒勾選的；drawMounts 更新
  /** 帶入一組常用設定，回傳現在少了哪些單元、題庫、出處；不能帶入時回傳 null。 */
  async function presetApply(p){
    const closed=netMe?netMe.books.filter(b=>!b.on&&p.banks.includes(b.title)):[];
    if(closed.length){await netChoose([...netMe.books.filter(b=>b.on),...closed]);if(!ov.isConnected)return null;}
    const has=new Set(scopeUnits(p.mode)),units=p.units.filter(u=>has.has(u)),keys=[...new Set(all.map(bankOf))],here=new Set(keys.map(bankName)),gone=p.banks.filter(n=>!here.has(n));
    if(!p.whole&&!units.length){say('沒有帶入「'+p.name+'」：現在的題庫沒有這些單元。'+(gone.length?'請先掛載：'+gone.join('、'):''),true);return null;}
    setMode(p.mode);f.whole=!!p.whole;f.sections.clear();if(!f.whole)units.forEach(u=>f.sections.add(u));
    f.variant=all.some(x=>x.variant)?p.variant||'':'';f.sources.clear();
    const src=new Set(all.flatMap(srcKeys));[...src].forEach(k=>src.add(srcCat(k)));const sources=p.sources||[];sources.forEach(k=>{if(src.has(k))f.sources.add(k);});
    // 存的時候沒有的題庫先不勾；存的題庫一份都不在時，就用現在有的
    f.off.clear();const fresh=[];
    if(gone.length<p.banks.length){const hit=new Set(all.filter(x=>bankMatch(x,{...f,levels:new Set(),types:new Set(),sources:new Set(),text:''})).map(bankOf));keys.forEach(k=>{const n=bankName(k);if(p.banks.includes(n))return;f.off.add(k);if(hit.has(k)&&!(p.skip||[]).includes(n))fresh.push(n);});}
    presetPlan(p);ratioSave();f.page=0;f.picked=false;draw();
    const lost={units:p.whole?[]:p.units.filter(u=>!has.has(u)),banks:gone,sources:sources.filter(k=>!src.has(k))},note=[];
    if(gone.length)note.push('這些題庫現在沒有掛載：'+gone.join('、')+(gone.length===p.banks.length?'，先用現在有的題庫':''));
    if(lost.units.length)note.push('有 '+lost.units.length+' 個單元在現在的題庫裡找不到');
    if(lost.sources.length)note.push(f.sources.size?'有 '+lost.sources.length+' 項出處在現在的題庫裡找不到':'存的出處在現在的題庫裡都找不到，所以變成不限出處');
    if(fresh.length)note.push('存這組以後才有的題庫沒有勾選，要用請自己勾：'+fresh.join('、'));
    say('已帶入「'+p.name+'」。'+(note.length?note.join('；')+'。':''),gone.length+lost.units.length+lost.sources.length>0);
    return lost;
  }
  /** 建議的名稱就是實際範圍，不替老師猜是哪一次考試。 */
  const presetHint=()=>presetScope(presetNow(inUse)).slice(0,40);
  const drawPresets=presetBox(presets,{now:()=>scoped()&&all.length?presetNow(inUse):null,apply:presetApply,hint:presetHint,quick:()=>quick,say});
  let quick=null; // 現在的設定可以直接抽題時：{n 題數, run 抽題}
  function drawAuto(){quick=null;drawAutoBody();drawPresets();}
  function drawAutoBody(){
    if(!all.length){auto.replaceChildren();return;}
    if(!scoped()){auto.replaceChildren(step('4','自動挑題'),h('p',{class:'hint'},'選好範圍以後，就可以在這裡設定題數。'));return;}
    const pool=bankPool(all,f,BANK_HOST.used()),P=bankPlan;
    const avoid=avoidBox();
    if(!pool.length){auto.replaceChildren(step('4','自動挑題'),avoid,h('p',{class:'hint'},'勾選的題庫在這個範圍沒有'+(bankAvoid.on&&bankSeen.size?'還沒出過的':'')+(f.sources.size?'這些出處的':'')+'題目。'));return;}
    const go=h('button',{type:'button',class:'btn primary',id:'bankDraw',title:'抽出來先列在畫面上，看過再加入'}),direct=h('button',{type:'button',class:'btn',id:'bankDirect',title:'抽題後不看題目，直接放進'+BANK_HOST.doc},'不看題目，直接帶入'+BANK_HOST.doc);
    const {body,total,draw}=(P.on?autoPlan:autoGrid)(pool,()=>paint());
    const paint=()=>{const n=total();go.textContent=n?'抽 '+n+' 題來看':'抽題來看';go.disabled=direct.disabled=!n;quick=n?{n,run:()=>go.click()}:null;drawPresets();};
    go.onclick=()=>{
      const {got,note,goal}=draw();
      bankPicked.clear();got.forEach(x=>bankPicked.set(x.key,x));P.goal=goal||null;
      f.picked=true;f.page=0;drawFilters();drawList();drawFoot();
      say('抽到 '+got.length+' 題；不滿意可以按「換一題」，或再抽一次。'+note);
      toTop();
    };
    direct.onclick=()=>{const {got,note}=draw();put(got,note);};
    const mode=h('div',{class:'bkseg bkfull',id:'bankMode',role:'group','aria-label':'自動挑題的方式'},[[false,'直接填題數'],[true,'依比例分配']].map(([v,n])=>h('button',{type:'button','data-mode':v?'plan':'grid','aria-pressed':String(P.on===v),onclick:()=>{P.on=v;drawAuto();}},n)));
    auto.replaceChildren(step('4','自動挑題'),avoid,mode,...body,h('div',{class:'bkacts'},go,direct));
    paint();
  }
  /** 自動挑題兩種填法共用的「各單元的題數」：nodes 畫面、weight 單元比重、show(plan) 更新題數。 */
  function autoUnits(pool,paint){
    const P=bankPlan,name=unitNames(),list=byScope(pool.map(bankAt)),count=new Map(list.map(u=>[u,h('em',{})]));
    const how=h('div',{class:'bkseg bkfull',id:'bankSpread',role:'group','aria-label':'各單元的題數怎麼分'},[['even','平均'],['size','依題庫多寡'],['own','自己設比重']].map(([k,n])=>h('button',{type:'button','data-spread':k,'aria-pressed':String(P.units===k),onclick:()=>{P.units=k;drawAuto();}},n)));
    const own=u=>{const i=h('input',{type:'number',min:0,max:99,value:(P.own.has(u)?P.own.get(u):1)||'',placeholder:'0','aria-label':name(u)+'的比重',oninput:()=>{P.own.set(u,Math.max(0,Math.min(99,parseInt(i.value,10)||0)));paint();}});return h('div',{class:'bkcell'},i);};
    const units=h('div',{class:'bkrows bkspread',id:'bankPlanUnits'},list.map(u=>h('label',{},name.tag(u),P.units==='own'?own(u):null,count.get(u))));
    const few=h('p',{class:'hint',id:'bankFew'});
    return {nodes:[autoSub('各單元的題數',P.units==='own'?'比重 0＝不抽這個單元':'系統會從每個單元抽幾題'),how,units,few],
      weight:(u,n)=>P.units==='own'?(P.own.has(u)?P.own.get(u):1):P.units==='size'?n:1,
      show:plan=>{
        count.forEach((e,u)=>{const n=plan.units.get(u)||0;e.textContent=plan.n?n+' 題':'';e.classList.toggle('zero',!n);});
        few.textContent=P.units==='even'&&plan.n&&plan.n<list.length?'總共 '+plan.n+' 題，比單元數（'+list.length+' 個）少，所以有些單元是 0 題。':'';
      }};
  }
  const autoSub=(t,hint)=>h('div',{class:'bksub'},t,hint?h('span',{class:'hint'},hint):null);
  /** 題庫裡這種題型的名稱：只有一種寫法就照題庫的。 */
  const kindName=(pool,k)=>{const raw=[...new Set(pool.filter(x=>planKind(x)===k).map(x=>x.type))];return raw.length===1&&raw[0]?raw[0]:PLAN_KINDS[k];};
  /** 依比例分配：填各題型幾題，選難易度比例和單元怎麼分。 */
  function autoPlan(pool,changed){
    const P=bankPlan,part=autoUnits(pool,()=>paint()),weight=part.weight;
    let plan;
    const num=(v,max,on,attrs)=>{const i=h('input',{type:'number',min:0,max,value:v||'',placeholder:'0',...attrs,oninput:()=>{on(Math.max(0,Math.min(max,parseInt(i.value,10)||0)));paint();}});return i;};
    const kinds=Object.keys(PLAN_KINDS).filter(k=>pool.some(x=>planKind(x)===k)),typeRow=new Map();
    const types=h('div',{class:'bkrows',id:'bankPlanTypes'},kinds.map(k=>{
      const label=kindName(pool,k),most=new Set(pool.filter(x=>planKind(x)===k).map(bankFamily)).size;
      const i=num(P.types.get(k),most,n=>{if(n)P.types.set(k,n);else P.types.delete(k);},{'data-kind':k,'aria-label':label+'的題數，最多 '+most+' 題',onchange:()=>{i.value=P.types.get(k)||'';}});
      const box=h('div',{class:'bkcell'},i,h('span',{},'/ '+most));typeRow.set(k,box);
      return h('label',{},h('span',{},label),box);
    }));
    const preset=h('div',{class:'bkseg bkfull',id:'bankPreset',role:'group','aria-label':'難易度比例'},Object.entries(PLAN_PRESETS).map(([k,[n,r]])=>h('button',{type:'button','data-preset':k,onclick:()=>setRatio(r)},n)),
      h('button',{type:'button','data-preset':'own',onclick:()=>{if(P.mine)setRatio(P.mine);ratio[0].focus();ratio[0].select();}},'自己填'));
    const setRatio=r=>{P.ratio=r.slice();ratio.forEach((i,j)=>{i.value=r[j];});ratioSave();paint();},ratioSum=h('p',{class:'hint',id:'bankRatioSum',role:'status'});
    const isPreset=()=>Object.values(PLAN_PRESETS).some(([,r])=>r.join()===P.ratio.join());
    const lvCount=PLAN_LEVELS.map(()=>h('small',{})),ratio=PLAN_LEVELS.map((l,j)=>num(P.ratio[j],100,n=>{P.ratio[j]=n;if(ratioOk(P.ratio)&&!isPreset())P.mine=P.ratio.slice();ratioSave();},{'data-level':l,'aria-label':'難度'+l+'的比例'}));
    const levels=h('div',{class:'bkratio'},PLAN_LEVELS.map((l,j)=>h('label',{style:'--c:var(--bk-'+['easy','mid','hard'][j]+')'},h('b',{},l),h('div',{class:'bkcell'},ratio[j],h('span',{},'%')),lvCount[j])));
    const bar=h('div',{class:'bkbars','aria-hidden':'true'},['easy','mid','hard'].map(c=>h('i',{style:'background:var(--bk-'+c+')'})));
    const paint=()=>{
      plan=planMake(pool,{types:P.types,ratio:P.ratio,weight,seed:bankSeed});
      typeRow.forEach((b,k)=>b.classList.toggle('on',!!plan.want.get(k)));
      const sum=P.ratio.reduce((a,b)=>a+b,0);
      [...preset.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset==='own'?!isPreset():PLAN_PRESETS[b.dataset.preset][1].join()===P.ratio.join())));
      ratioSum.textContent=!sum?'三格都是 0，會平均分給易、中、難。':sum!==100?'合計 '+sum+'%，不是 100%；會照這個比例換算題數。':'';
      lvCount.forEach((e,j)=>{e.textContent=plan.n?plan.levels[j]+' 題':'';});
      [...bar.children].forEach((e,j)=>{e.style.flex=sum?String(P.ratio[j]):'1';});
      part.show(plan);
      changed();
    };
    const draw=()=>{
      const got=planDraw(plan),miss=[],short=PLAN_LEVELS.filter((l,j)=>got.filter(x=>planLevel(x)===j).length<plan.goal[j]);
      if(got.length<plan.n)miss.push('有 '+(plan.n-got.length)+' 題抽不到，因為同一道原題和它的改編只會抽一題。');
      if(short.length)miss.push('難度「'+short.join('、')+'」的題目不夠，改用其他難度補足。');
      return {got,note:miss.join(''),goal:{levels:plan.goal,units:[...plan.units.keys()].filter(u=>weight(u,1)>0)}};
    };
    return {body:[autoSub('題型與題數'),types,autoSub('難易度比例','可以直接改數字'),preset,bar,levels,ratioSum,...part.nodes],total:()=>{if(!plan)paint();return plan.n;},draw};
  }
  /** 直接填題數：每種題型的易、中、難各填幾題，再平均分到各單元。題目不夠的格子標出缺幾題，不拿別的題型或難度補。 */
  function autoGrid(pool,changed){
    const part=autoUnits(pool,()=>paint()),kinds=Object.keys(PLAN_KINDS).filter(k=>pool.some(x=>planKind(x)===k)),cols=[0,1,2].concat(pool.some(x=>planLevel(x)<0)?[-1]:[]);
    const lvName=l=>PLAN_LEVELS[l]||'未標示',boxes=new Map(),rowSum=new Map(),colSum=new Map(),keys=new Set();
    const cellName=k=>{const [t,l]=k.split('\u0001');return kindName(pool,t)+'「'+lvName(+l)+'」';};
    const list=L=>L.map(([k,n,m])=>cellName(k)+'要 '+n+' 題，只有 '+m+' 題，缺 '+(n-m)+' 題').join('；')+'。';
    let plan;
    const cell=(t,l)=>{
      const k=t+'\u0001'+l;keys.add(k);
      const of=h('span',{}),lack=h('small',{}),box=h('div',{class:'bkcell'}),i=h('input',{type:'number',min:0,max:99,value:bankWant.get(k)||'',placeholder:'0','data-cell':t+'|'+l,
        oninput:()=>{const n=Math.max(0,Math.min(99,parseInt(i.value,10)||0));if(n)bankWant.set(k,n);else bankWant.delete(k);paint();},onchange:()=>{i.value=bankWant.get(k)||'';}});
      box.append(i,of);boxes.set(k,{i,of,lack,box});return h('td',{},box,lack);
    };
    const sum=(m,k)=>{const e=h('td',{class:'sum'});m.set(k,e);return e;};
    const table=h('table',{class:'bktab',id:'bankGrid'},h('tr',{},h('th',{},'題型'),cols.map(l=>h('th',{class:l<0?'':'lv'+l},lvName(l))),h('th',{},'合計')),
      kinds.map(t=>h('tr',{},h('th',{},kindName(pool,t)),cols.map(l=>cell(t,l)),sum(rowSum,t))),h('tr',{class:'sum'},h('th',{},'合計'),cols.map(l=>sum(colSum,l)),sum(colSum,'all')));
    const warn=h('p',{class:'hint bklack',id:'bankLack',role:'status'});
    // 換了範圍或題庫以後，表上沒有的題型仍記著，但不算進來
    const asked=()=>[...bankWant].filter(([k,n])=>n&&keys.has(k));
    const paint=()=>{
      const A=asked(),add=f=>A.filter(([k])=>f(...k.split('\u0001'))).reduce((a,[,n])=>a+n,0)||'–';
      plan=planMake(pool,{cells:new Map(A),weight:part.weight,seed:bankSeed});
      boxes.forEach(({i,of,lack,box},k)=>{
        const n=bankWant.get(k)||0,m=plan.max(k),miss=Math.max(0,n-m);
        of.textContent='/ '+m;lack.textContent=miss?'缺 '+miss+' 題':'';box.classList.toggle('on',!!n&&!miss);box.classList.toggle('lack',!!miss);box.classList.toggle('none',!m&&!n);
        i.setAttribute('aria-label',cellName(k)+'的題數，題庫有 '+m+' 題'+(miss?'，缺 '+miss+' 題':''));
      });
      rowSum.forEach((e,t)=>{e.textContent=add(a=>a===t);});colSum.forEach((e,l)=>{e.textContent=add((_,b)=>l==='all'||b===String(l));});
      const L=A.map(([k,n])=>[k,n,plan.max(k)]).filter(([,n,m])=>n>m);
      warn.textContent=L.length?'題目不夠：'+list(L)+'可以改題數，或多選幾個單元。':'';
      part.show(plan);changed();
    };
    const draw=()=>{
      const got=planDraw(plan),num=k=>got.filter(x=>planCell(x)===k).length,A=asked(),L=A.map(([k,n])=>[k,n,num(k)]).filter(([,n,m])=>n>m),note=[];
      if(L.length)note.push('題目不夠：'+list(L)+'沒有用別的題型或難度補。');
      if(L.some(([k,n,m])=>m<Math.min(n,plan.max(k))))note.push('同一道原題和它的改編只會抽一題。');
      if([...plan.units].some(([u,n])=>got.filter(x=>bankUnit(x)===u).length!==n))note.push('有些單元沒有足夠的這類題目，各單元的題數和左邊列的不完全一樣。');
      return {got,note:note.join(''),goal:{levels:plan.goal,units:[...plan.units.keys()].filter(u=>part.weight(u,1)>0)}};
    };
    return {body:[autoSub('各題型的易、中、難題數','斜線後面是題庫有的題數'),table,warn,...part.nodes],total:()=>{if(!plan)paint();return plan.n;},draw};
  }
  /** 已選題目的分配表：各單元、各難度幾題。剛自動挑題過的話，也列出設定的題數和沒抽到的單元。 */
  function mixTable(L){
    const name=unitNames(),by=new Map(),kind=new Map(),sum=[0,0,0,0],g=bankPlan.goal;
    L.forEach(x=>{const l=planLevel(x),j=l<0?3:l;[[by,bankAt(x)],[kind,planKind(x)]].forEach(([m,k])=>{if(!m.has(k))m.set(k,[0,0,0,0]);m.get(k)[j]++;});sum[j]++;});
    const cols=[0,1,2].concat(sum[3]?[3]:[]),n=L.length,units=byScope(by.keys()),none=g?g.units.filter(u=>!by.has(u)).map(name):[];
    const row=(t,a,cls)=>h('tr',{class:cls||''},h('th',{},t),cols.map(j=>h('td',{},a[j]?String(a[j]):'–')),h('td',{},String(a.reduce((p,q)=>p+q,0))));
    return h('details',{id:'bankMixTable',class:'bkdist',open:true},h('summary',{},'題目分配'),h('table',{},
      h('tr',{},h('th',{},'單元'),cols.map(j=>h('th',{},PLAN_LEVELS[j]||'未標示')),h('th',{},'合計')),units.map(u=>row(name.tag(u),by.get(u))),row('合計',sum,'sum'),
      h('tr',{},h('th',{colspan:cols.length+2},'題型')),Object.keys(PLAN_KINDS).filter(k=>kind.has(k)).map(k=>row(kindName(L,k),kind.get(k))),
      h('tr',{class:'pct'},h('th',{},'比例'),cols.map(j=>h('td',{},Math.round(sum[j]/n*100)+'%')),h('td',{})),
      g?h('tr',{class:'pct'},h('th',{},'抽題時的設定'),cols.map(j=>h('td',{},j<3?g.levels[j]+' 題':'')),h('td',{})):null),
      none.length?h('p',{class:'hint'},'沒有抽到的單元：'+none.slice(0,8).join('、')+(none.length>8?' 等 '+none.length+' 個':'')):null);
  }
  // 換一題：先找同單元，沒有再找範圍裡的其他單元；同題型、同難度，而且不和其他已選的題目同一道原題（可以換成這一題自己的改編）
  function swap(x){
    const taken=new Set([...bankPicked.values()].filter(z=>z.key!==x.key).map(bankFamily)),L0=bankPool(all,f,BANK_HOST.used()).filter(z=>z.key!==x.key&&bankCell(z)===bankCell(x)),same=bankDraw(L0.filter(z=>bankAt(z)===bankAt(x)),1,taken)[0],y=same||bankDraw(L0,1,taken)[0];
    if(!y){say('這個範圍裡沒有其他'+x.type+(x.level?'、難度「'+x.level+'」':'')+'的題目可以換。',true);return;}
    const L=[...bankPicked.values()].map(z=>z.key===x.key?y:z);bankPicked.clear();L.forEach(z=>bankPicked.set(z.key,z));say(same?'已換一題。':'已換一題；同單元沒有其他題目，換成別的單元。');drawList();drawFoot();
  }
  function drawFilters(){
    if(!all.length){filters.replaceChildren();return;}
    const txt=h('input',{type:'text',id:'bankText',placeholder:'找題目、出處或題號',value:f.text,'aria-label':'找題目'});
    let t=0;txt.oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{f.text=txt.value.trim();if(netMe&&f.text)try{await netSearch(f.text);}catch(e){await netFail(e);return;}changedFilter();},250);};
    const only=h('input',{type:'checkbox',id:'bankOnly',checked:f.picked,onchange:()=>{f.picked=only.checked;changedFilter();}});
    const sol=h('input',{type:'checkbox',id:'bankSol',checked:f.sol,onchange:()=>{f.sol=sol.checked;drawList();}});
    filters.replaceChildren(h('div',{class:'bkbar'},txt,h('label',{class:'bksw'},only,'只看已選'),h('label',{class:'bksw'},sol,'顯示答案與詳解')),
      h('div',{class:'bkbar'},chips('難度',order(uniq('level'),BANK_LEVELS),f.levels),chips('題型',order(uniq('type'),TYPES),f.types)));
  }
  function drawNet(){
    if(!netMe)return [];
    const on=netMe.books.filter(b=>b.on),me=h('div',{class:'bkmount',id:'bankNetMe'},h('span',{},h('b',{},'線上題庫'),h('small',{},'授權給 '+netMe.name+(netMe.expires?'，可用到 '+netMe.expires.split('-').map(Number).join('/'):'')+'。使用情形會記錄。')),
      h('button',{type:'button',class:'btn small','data-act':'logout',onclick:async()=>{await netLogout();await reload();say('已登出線上題庫。');}},'登出'));
    if(!netMe.books.length)return [me];
    if(picking||!all.length)return [me,netPicker(netChoose,all.length?()=>{picking=false;draw();}:null)];
    return [me,h('div',{class:'bkmount',id:'bankNetOn'},h('span',{},h('b',{},on.length?'已打開 '+on.length+' 份':'還沒有選題庫'),h('small',{},on.map(b=>b.pub+' '+b.vol+(b.extra?' '+b.extra:'')).join('、'))),h('button',{type:'button',class:'btn small','data-act':'choose',onclick:()=>{picking=true;draw();}},on.length?'換題庫':'選題庫'))];
  }
  function drawMounts(){
    const none=!metas.length&&!netMe,drop=h('div',{class:'bkdrop'},h('b',{},'把題庫檔拖進來'),h('p',{},'也可以從電腦選檔，或貼上雲端的分享連結（.json 或加密的 .exambank）'),NET_ON?h('p',{},h('button',{type:'button',class:'btn primary',id:'bankNetGo',disabled:!!netWait,onclick:()=>netOpen()},netWait?'正在連線上題庫…':netTok?'開線上題庫…':'用密碼開線上題庫…')):null,h('button',{type:'button',class:'btn primary',onclick:()=>file.click()},'選題庫檔…'),' ',h('button',{type:'button',class:'btn',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'));
    // 每個題庫在範圍裡有幾題
    const hit=new Map(),total=new Map(),inc=(m,k)=>m.set(k,(m.get(k)||0)+1),want={...f,off:new Set(),levels:new Set(),types:new Set(),sources:new Set(),text:''};
    all.forEach(x=>{const k=bankOf(x);inc(total,k);if(bankMatch(x,want))inc(hit,k);});
    const tools=m=>[m.shut?h('button',{type:'button',class:'btn small primary','data-act':'unlock',onclick:async()=>{if(await bankUnlock(m)){await reload();say('已打開「'+m.name+'」。');}}},'輸入密碼'):null,
      BANK_MAKER&&stored&&!m.locked?h('button',{type:'button',class:'btn small','data-act':'lock',title:'用密碼加密，另存成 .exambank 檔',onclick:async()=>{if(await bankEncrypt(m))say('已下載「'+m.name+'」的加密檔。');}},'加密另存'):null,
      h('button',{type:'button',class:'btn small','data-act':'unmount',title:'從這個瀏覽器移除這份題庫；已經加進'+BANK_HOST.doc+'的題目不受影響',onclick:async()=>{
        try{if(stored)await bankDb('readwrite',(a,b)=>{a.delete(m.key);b.delete(m.key);});}catch(e){say('卸載失敗，題庫還留在這個瀏覽器裡，請再試一次。',true);return;}
        bankForget(m.key);metas=metas.filter(x=>x.key!==m.key);await reload();say('已卸載「'+m.name+'」。');}},'卸載')];
    const row=(key,name,note,acts)=>{
      const n=hit.get(key)||0,t=total.get(key)||0,cb=t&&scoped()?h('input',{type:'checkbox','data-use':name,checked:n>0&&!f.off.has(key),disabled:!n,onchange:()=>{if(cb.checked)f.off.delete(key);else f.off.add(key);drawMounts();drawAuto();changedFilter();}}):null;
      return h('div',{class:'bkmount'+(cb&&cb.checked?' on':'')},h('label',{},cb,h('span',{},h('b',{},name),h('small',{},!t?note:scoped()?[h('strong',{},n.toLocaleString('zh-TW')+' 題'),'在範圍內，共 '+t.toLocaleString('zh-TW')+' 題'+note]:'共 '+t.toLocaleString('zh-TW')+' 題'+note))),acts);
    };
    const rows=[...metas.map(m=>[m.key,m.name,m.locked?m.shut?'已上鎖，共 '+m.count.toLocaleString('zh-TW')+' 題':'，加密題庫':'',tools(m)]),
      ...(netMe?netMe.books.filter(b=>b.on).map(b=>[b.key,b.title,'，線上題庫',null]):[])];
    inUse={on:rows.filter(([k])=>hit.get(k)&&!f.off.has(k)).map(r=>r[1]),off:rows.filter(([k])=>f.off.has(k)).map(r=>r[1])};
    const live=rows.filter(([k])=>!scoped()||hit.get(k)||!total.get(k)),out=rows.filter(r=>!live.includes(r)),pickable=live.filter(([k])=>hit.get(k)).map(([k])=>k),every=pickable.every(k=>!f.off.has(k));
    const flip=scoped()&&pickable.length>1?h('button',{type:'button',class:'btn small',id:'bankUseAll',onclick:()=>{pickable.forEach(k=>every?f.off.add(k):f.off.delete(k));drawMounts();drawAuto();changedFilter();}},every?'全部不選':'全選'):null;
    const vr=h('div',{class:'bkseg',id:'bankVariant',role:'group','aria-label':'原題或改編題'},[['','原題和改編'],['orig','只用原題'],['var','只用改編']].map(([v,n])=>h('button',{type:'button','data-variant':v,'aria-pressed':String(f.variant===v),onclick:()=>{f.variant=v;drawMounts();drawAuto();changedFilter();}},n)));
    const choosing=picking&&!!netMe;
    mounts.replaceChildren(...(none?[drop]:choosing||!all.length?[...drawNet(),...rows.map(r=>row(...r))]:[
      step('2','選題庫',flip||h('span',{class:'hint'},scoped()?'':'選好範圍後，會列出各有幾題')),...live.map(r=>row(...r)),
      out.length?h('details',{class:'bkout',open:mounts.outOpen,ontoggle:e=>{mounts.outOpen=e.target.open;}},h('summary',{},'另外 '+out.length+' 份題庫在這個範圍沒有題目'),out.map(r=>row(...r))):'',
      all.some(x=>x.variant)?vr:'',...drawNet()]));
    const bare=!all.length||(picking&&!!netMe); // 還沒有題目，或正在選冊
    filters.parentElement.hidden=stats.hidden=presets.hidden=scope.hidden=sources.hidden=auto.hidden=bare;panes.classList.toggle('empty',bare);setStat(0,all.length);drawSources();
  }
  /** ③ 選出處：課本、習作、講義、段考…，點開再選各家的細項。題數是範圍內、勾選的題庫合計；不選就是不限。 */
  function drawSources(){
    if(!all.length){sources.replaceChildren();return;}
    if(!scoped()){sources.replaceChildren(step('3','選出處'),h('p',{class:'hint'},'選好範圍以後，可以只選課本、習作、講義或段考的題目。'));return;}
    const S=f.sources,L=all.filter(x=>bankMatch(x,{...f,levels:new Set(),types:new Set(),sources:new Set(),text:''})),lost=L.filter(x=>x.noSrc).length,tree=srcTree(L,S);
    if(!tree.length){sources.replaceChildren(step('3','選出處'),h('p',{class:'hint'},lost?'線上題庫的網站還沒更新，目前不能依出處選題。':'勾選的題庫在這個範圍沒有題目。'));return;}
    const kept=sources.querySelector('.bktree'),top=kept?kept.scrollTop:0,syncs=[],sum=h('span',{class:'hint',id:'bankSrcSum'});
    const sync=()=>{syncs.forEach(s=>s());sum.textContent=S.size?'只用：'+srcText(S):'不選就是不限';};
    const after=()=>{sync();drawAuto();changedFilter();};
    const keysOf=c=>[...new Set(all.flatMap(srcKeys))].filter(k=>srcCat(k)===c);
    const box=(k,attrs,state)=>{const b=h('input',{type:'checkbox',...attrs,onchange:()=>{srcSet(S,k,b.checked,keysOf(srcCat(k+'\u0001')));after();}});syncs.push(()=>{const v=state();b.checked=v===true;b.indeterminate=v===null;});return b;};
    const any=h('input',{type:'checkbox',id:'bankSrcAny',onchange:()=>{S.clear();after();}});syncs.push(()=>{any.checked=!S.size;});
    const cats=tree.map(g=>h('details',{class:'bkbook bksrc',open:srcOpen.has(g.cat),'data-src':g.cat,ontoggle:e=>{if(e.target.open)srcOpen.add(g.cat);else srcOpen.delete(g.cat);}},
      h('summary',{},box(g.cat,{'aria-label':g.name+'，整類'},()=>S.has(g.cat)||([...S].some(k=>k.startsWith(g.cat+'\u0001'))?null:false)),h('b',{},g.name),h('em',{},g.n.toLocaleString('zh-TW')+' 題')),
      g.pubs.map(([p,items])=>h('div',{class:'bksrcp',role:'group','aria-label':p||g.name},p?h('b',{},p):null,h('div',{},items.map(([k,t,n])=>h('label',{class:n?'':'zero'},box(k,{'data-src-item':k.split('\u0001').join('|')},()=>S.has(k)||S.has(g.cat)),h('span',{},t),h('em',{},n.toLocaleString('zh-TW')))))))));
    const list=h('div',{class:'bktree'},h('label',{class:'bkwhole'},any,h('span',{},'不限出處')),cats);
    sources.replaceChildren(step('3','選出處'),sum,list,lost?h('p',{class:'hint'},'有 '+lost.toLocaleString('zh-TW')+' 題線上題庫的題目還查不到出處，選了出處就不會列出來。'):'');
    sync();list.scrollTop=top;
  }
  const scopeOpen=new Map(); // 範圍清單裡，老師打開或收起過的冊別
  const srcOpen=new Set(); // 出處清單裡打開的大類
  let drawNo=0;
  function drawList(){
    const no=++drawNo;
    if(!all.length){list.replaceChildren();return;}
    if(!f.picked&&!scoped()){setStat(1,0);list.replaceChildren(h('div',{class:'bkask'},h('b',{},'先選範圍'),h('p',{},'在左邊勾選章節，例如三A 的平面向量；接著選題庫，這裡就會列出範圍內的題目。')));return;}
    const hit=f.picked?[...bankPicked.values()]:all.filter(x=>bankMatch(x,f)),pages=Math.max(1,Math.ceil(hit.length/BANK_PAGE));f.page=Math.min(f.page,pages-1);
    setStat(1,f.picked?all.filter(x=>bankMatch(x,f)).length:hit.length);
    const used=BANK_HOST.used(),go=d=>()=>{f.page+=d;drawList();toTop();};
    const pager=()=>pages>1?h('span',{class:'addrow'},h('button',{type:'button',class:'btn small',disabled:f.page===0,onclick:go(-1)},'上一頁'),h('span',{class:'hint'},(f.page+1)+' / '+pages),h('button',{type:'button',class:'btn small',disabled:f.page>=pages-1,onclick:go(1)},'下一頁')):null;
    const show=hit.slice(f.page*BANK_PAGE,(f.page+1)*BANK_PAGE),wait=show.some(x=>x.stub);
    // 線上題庫：先拿這一頁的題目，拿到再畫；這段時間換了頁或條件就不畫
    if(wait)netFill(show).then(()=>{if(no===drawNo&&ov.isConnected)drawList();},e=>{if(no===drawNo&&ov.isConnected){if(e.why==='offline'||e.why==='error'){cards.replaceChildren(h('div',{class:'hint'},e.message+'　'),h('button',{type:'button',class:'btn small',onclick:()=>drawList()},'再試一次'));}else netFail(e);}});
    const cards=h('div',{class:'bkcards'},wait?h('div',{class:'hint'},'讀取題目中…'):show.map(x=>bankCard(x,used,drawFoot,f.picked?swap:null)));
    list.replaceChildren(f.picked&&hit.length?mixTable(hit):'',h('div',{class:'bkcount'},h('b',{id:'bankCount'},f.picked?'已選 '+hit.length+' 題':hit.length?'符合 '+hit.length+' 題':'沒有符合的題目，請放寬條件，或多勾選幾個題庫。'),pager()),cards,h('div',{class:'bkcount'},h('span',{}),pager()||''));
    BANK_HOST.typeset(cards);
  }
  function drawFoot(){
    const n=bankPicked.size,by=new Map();bankPicked.forEach(x=>by.set(x.type,(by.get(x.type)||0)+1));
    add.textContent='加入'+BANK_HOST.doc+(n?'（'+n+' 題）':'');add.disabled=!n;clear.hidden=!n;setStat(2,n);stats.children[2].classList.toggle('on',n>0);
    const L=order([...by.keys()],TYPES),color=t=>'--c:'+bankTypeColor(t);
    if(n)mix.replaceChildren(h('div',{class:'bkmix','aria-hidden':'true'},L.map(t=>h('i',{style:color(t)+';flex:'+by.get(t)}))),h('div',{class:'bkkey'},L.map(t=>h('span',{style:color(t)},(t||'未標示題型')+' '+by.get(t)))));
    else mix.replaceChildren(all.length?'還沒有選題目。勾選右邊的題目，或用左邊的自動挑題。':'');
  }
  function draw(){drawScope();drawMounts();drawAuto();drawFilters();drawList();drawFoot();}
  const back=netTok&&(!netMe||netWait)?netResume():null; // 這台電腦記住了登入
  if(back)back.catch(()=>{}); // 錯誤在下面處理
  drawFoot();say(back?NET_WAITING:'讀取中…');await reload();
  if(back)try{await back;await reload();}catch(e){await netFail(e);}
  if(['讀取中…',NET_WAITING].includes(msg.textContent))say('');
}

return {version:'2.8.24',open(){document.documentElement.classList.toggle('bkdark',!!BANK_HOST.dark());return openBankDlg();}};
};
