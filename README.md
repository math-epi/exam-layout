# 考卷排版工作台

© 2026 math.epi　版權所有

幫助數學老師更有效率地編寫與排版考卷的網頁工具。歡迎老師教學上免費使用。

## 使用聲明

- 本工作台中 math.epi 依法享有權利的內容，未經同意請勿複製、改作、散布、另行架站發布、販售，或用於營利、商業用途，亦請勿複製後當作自己的作品。
- GitHub 服務條款所允許的站內瀏覽與 fork 除外。
- 老師用本工作台編寫的試題，本工作台不主張任何權利；匯出的考卷檔可由老師自行運用。
- 第三方元件（MathJax、MathLive、BusyTeX 編譯引擎、字型等）著作權屬原作者，依各自授權條款，詳見 [third-party.html](third-party.html) 與 `licenses/`。瀏覽器內編譯頁（`wasm/compile.html`）依 AGPL-3.0-or-later 提供。

聯絡信箱：mathepi@mathedu.tw

## 開發：原始檔與建置（測試站 staging）

`staging/index.html` 是**建置產物**（老師拿到的仍是單一檔案，免安裝）。原始碼在 `staging-src/`：

- `staging-src/index.src.html`：主程式。裡面的 `/*@include layouts/xxx.js*/` 會在建置時換成對應檔案。
- `staging-src/layouts/`：每個版型一個檔（`three.js`、`title.js`、`exam2.js`、`custom.js`、`quiz.js`、`gsat.js`），檔內放該版型的資料、版頭繪製、設定面板與一筆 `LAYOUT_XXX` 宣告；`registry.js` 只負責把它們登錄成 `LAYOUTS`。
- `staging-src/layouts/pack.js`：版型包 v2 格式、匯入過濾、版型存取與套用。
- `staging-src/output/tex.js`：LaTeX 產生（`genTex` 與它呼叫的 `texContext`、`texClassOptions`、`texPreamble`、`texBody`、`texTail`、`texQuizColumns` 等，一個函式管一件事）。
- 選取文字的格式（粗體、底線、外框…）碰到數學式：預覽靠 `.tb`、`uldeep`、`ulwave` 的樣式和 `ulMath()`，PDF 靠類別檔的 `\textbf`、`\UL@putbox`、`bold` 版數學字型，Word 靠 `wxMathFmt()`，三邊要一起改。數學式的顏色存成 `\textcolor{#C00000}{…}`，輸出 LaTeX 時由 `texColors()` 換成 `\ExamColor`。編輯器的改色按鈕由 `MathEditorConfig.color` 打開。
- 文字顏色（`ui/fmtcolor.js`）：存成 `\ExamCa{…}`～`\ExamCi{…}`，九種顏色和講義排版工作台、數學式編輯器相同，要改時 `TX_COL` 和類別檔的 `\ExamCa`～`\ExamCi` 一起改。預覽樣式要接在第一個 `<style>` 後面，列印檔只抄那一個。底線裡包顏色時，`texUlInside()` 把底線移到顏色裡面，線才會跟著變色、也能換行。
- `staging-src/output/mathbreak.js`：行內數學式的換行位置（在 =、＋、− 前面放 `\opbrk`，讓 PDF 的換行和預覽一致）。
- `staging-src/import/`：匯入 Word。`doc.js` 把舊版 .doc 拆成和 .docx 一樣的零件，`wmf.js` 把 WMF 圖轉成 PNG，`review.js`（樣式 `review.css`）是匯入前確認題型的總表。
- `staging-src/output/printkey.js`：⌘P／Ctrl+P 打開「列印 / 存檔」；從瀏覽器選單列印時，改印預覽的複本，不印操作用的標籤。
- `staging-src/output/savefile.js`：存考卷檔（`examSaveFile`）和 ⌘S／Ctrl+S。同一份考卷再存時直接寫回原檔：檔案代號放在 `DOC.fh`（`core/docname.js`），跟著暫存格存進 IndexedDB，重新整理後用 `fid` 對照接回來。換成另一份考卷一定要用 `docNew()`，不然會寫到原來的檔案。
- 第一次存檔前的說明（`SAVE_NOTE`，在 `index.src.html` 的 `anchorSave` 上面；編譯頁 `staging/wasm/compile.html` 另有一份）：解釋「另存新檔」視窗上 Chrome 自己加的警告。瀏覽器名稱照實際的寫（Edge；Opera、Vivaldi 寫「瀏覽器」）。看過就記在 `exam-save-note`，兩頁共用。第一次直接存回原檔時，瀏覽器問的是另一句，說明是 `WRITE_NOTE`，另外記在 `exam-write-note`。文字和講義排版工作台一致，要改時兩邊一起改。
- `staging-src/output/word/`：Word 匯出，依功能分六檔（`math.js` 數學式、`text.js` 文字段落、`image.js` 圖片、`flow.js` 版面流程、`exam.js` 考卷結構、`package.js` 封裝成 .docx）。
- `staging-src/output/examlock.js`：考卷檔的密碼保護（格式寫在檔頭），密碼視窗與金鑰共用 `bank/lock.js`。
- `staging-src/layouts/preset.js`：版型「進入設定」的通用套用與還原（`presetApply`／`presetRestore`）；目前段考版型使用。
- `staging-src/checks/`：檢查提醒模組。`index.js` 是入口與流程（單題→大題→全卷），`question.js`、`section.js`、`figure.js`、`document.js` 依檢查來源分類；新增檢查寫一個 `chkXxx(rep,c)` 再加進 `index.js` 的清單。
- `staging-src/bank/bank.js`：「掛載題庫」：題庫檔格式（寫在檔頭）、瀏覽器內儲存、篩選、自動挑題（依比例分配的計算在 `plan.js`）、加進考卷；視窗樣式在 `bank.css`；加密題庫檔（`.exambank`）的格式與加解密在 `lock.js`；從雲端分享連結載入在 `cloud.js`；線上題庫的登入與逐頁讀題在 `net.js`（`NET_OPEN` 控制登入按鈕要不要顯示）。「加密另存」只給製作題庫的人用，老師的畫面不會出現。題庫檔本身不放進這個 repo。
- `server/mathedu-bank/`：線上題庫的 WordPress 外掛，和工作台分開安裝；說明在 [docs/bank-online.md](docs/bank-online.md)。
- `staging-src/core/numbering.js`：版面計算核心 `compute()`。`computeEnv` 決定作答方式旗標，`beginSection` 開大題，`numberChoice`／`numberFill`／`numberOpen` 依題型編號，`finalLabel` 決定最後印出的題號。
- `staging-src/header/`：版頭相關程式，依作用分檔（`style.js` 線條樣式、`cells.js` 儲存格內容、`render.js` 繪製與 LaTeX、`title.js` 大標題與校名、`float.js` 浮動工具列）。
- `staging-src/core/docname.js`：標題右邊顯示的考卷檔名。`DOC` 記檔名和改過沒有，換成另一份考卷時要呼叫 `docNew()`，存成考卷檔後呼叫 `docSaved()`；只放在瀏覽器暫存，不進 `S`。
- `staging-src/core/adopt.js`、`staging-src/ui/keepcards.js`：上一步／下一步只重畫有變的部分。`adoptSections` 把還原的內容放進現在的 `S`，沒變的題目沿用原來的物件；`keepSecCards` 只替換過物件的題目重做題目卡。題目卡的欄位記著自己是哪一個物件，所以還原時不可以直接把 `S` 換掉又留著舊卡片，否則之後的修改存不進考卷。
- `staging-src/core/speech.js`：算式的螢幕報讀說明。MathJax 預設會等每個算式的說明做好才算排完，題目多時要好幾秒，所以改成預覽先換好，停下來再補。
- `staging-src/ui/mathhost.js`：[數學式編輯器](https://github.com/math-epi/math-editor)由網址載入，不包在網頁裡。順序是編輯器公開頁的最新版、jsDelivr、這個瀏覽器留著的上一份（Cache `math-editor-last`）。考卷先用替身 `mathStandIn` 開好，編輯器到了再由 `mathAttach` 接上，所以考卷要用編輯器的新介面時，替身也要加。只接受 v1.x。編輯器一發布，測試站和正式站就跟著換；編輯器有問題時由編輯器專案退版；來不及時，把考卷退回 v2.8.61 會換回內嵌的 v1.8.1。中文輸入提醒在編輯器裡由它自己跳（`MathEditor.hasImeTip`），其他欄位由 `initImeHint` 跳。v2.8.62 起；v2.8.61 以前是內嵌。
- `staging-src/ui/mathclick.js`：輸入欄位裡點算式的操作：點一下放游標、點兩下或按「∑ 編輯」開編輯器、算式上下插入一行文字。操作方式和講義排版工作台一致，要改時兩邊一起改。
- `staging-src/core/mathfig.js`、`staging-src/ui/mathfig.js`：[數學繪圖工具](https://github.com/math-epi/math-figure)的圖怎麼存、怎麼輸出，以及打開工具的視窗。工具網址 `MATHFIG_URL` 在測試站用工具的 `test/`，在正式站由 `FEATURES.mathFig` 決定（v2.8.50 起是 `true`，用工具的 `stable/`）。`stable/` 不帶版號，工具一發布，正式站就跟著換，所以工具發布前要先在考卷測試站試過；`stable/` 也不可以退到比已經畫好的圖更舊的版本，否則那些圖不能再改（1.8.1 以前還會被當成別的圖蓋掉）。要關掉時把 `mathFig` 改回 `false`，並在 `manual.html` 的 `mathfig-sec` 加上 `hidden`；已經畫好的圖照樣能看、能印。
- `staging/manual.html`（使用手冊）：正式站關閉的功能，手冊裡用 `hidden` 藏起來，發布時照常整份複製，不用另外拿掉。「指令面板」（`FEATURES.cmdp`，目前 `false`）那一條是 `id="cmdp-li"`，開放功能時拿掉它的 `hidden`。
- `node tools/build-bank.js`：把掛載題庫的共用程式打包成 `shared/bank-picker.js`，給[講義排版工作台](https://github.com/math-epi/handout)用；加 `--check` 只檢查。和考卷有關的部分在 `staging-src/bank/exam.js`，不會打包進去。
- `node tools/build.js`：產生 `staging/index.html`；`node tools/build.js --check`：確認產物與原始檔一致。

修改時改 `staging-src/`，再建置，兩者一起提交。正式站（根目錄 `index.html`）仍由使用者同意發布時才從 `staging/index.html` 複製。

## 修改紀錄
- [掛載題庫與密碼保護（v2.6.61～v2.6.70）](docs/bank-changes.md)：由「書商題庫光碟轉換」專案修改，已隨 v2.6.71 發布到正式站（2026-12-23）。發布時的注意事項見[交接檔](docs/bank-release-handoff.md)。
- [線上題庫（v2.6.74 起正式站有登入按鈕）](docs/bank-online.md)：老師用密碼登入，題目由網站一頁一頁送出。
- [交接：正式站加上線上題庫的登入按鈕](docs/bank-net-release-handoff.md)：已隨 v2.6.74 發布，留作參考。

## 備份與退回正式站
- 正式站每一版就是 main 歷史裡的一個提交，不會被覆蓋。目前正式站 v2.8.62（編輯器從網址載入，不固定版號）＝ 標題是「發布正式版 v2.8.62」的提交；上一版 v2.8.61（內嵌編輯器 v1.8.1）＝ `a728d60`；再上一版 v2.8.54（編輯器 v1.7.1）＝ `b838a43`。每次發布都要把這個對應記在發布紀錄裡。
- 發布後出問題、短時間修不好：`sh tools/rollback.sh a728d60 push`（退回 v2.8.61、內嵌編輯器 v1.8.1）。它只還原正式站檔案（根目錄頁面、wasm、thumbs…），不動測試站與原始碼，並新增一個還原的提交（不改寫歷史）。推送後 GitHub Pages 約 1～2 分鐘換回舊版；頁面是「先連網」，老師重新整理就會拿到舊版。
- GitHub 上有備份分支 `release-v2.8.62`（目前正式站）、`release-v2.8.61`（＝`a728d60`，最後一版內嵌編輯器）、`release-v2.8.54-editor-v1.7.1`（＝`b838a43`，編輯器 v1.7.1）、`release-v2.8.54`（＝`84500d9`，編輯器 v1.7.0）、`release-v2.8.53`（＝`1807a07`）、`release-v2.8.50`（＝`d8d0ea5`）、`release-v2.8.48`（＝`ff5300f`）、`release-v2.8.18`（＝`9413b73`）、`release-v2.8.15`（＝`80de024`）、`release-v2.8.10`（＝`075fbac`）、`release-v2.6.75`（＝`09ca6de`）、`release-v2.6.74`（＝`76d6880`）、`release-v2.6.71`（＝`f9ec961`）、`release-v2.6.34`（＝`ab29876`）、`release-v2.6.5`（＝`ca921ba`），只當標記用，不要在上面開發。標記（tag）在這個環境推不上去，所以用分支。每次發布正式站，就替新版多推一個 `release-vX.Y.Z` 分支，並更新這份清單；以前各版正式站的分支都保留，不刪除（小恆 2026-12-28 決定）。
