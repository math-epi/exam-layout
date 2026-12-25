# 修改紀錄：掛載題庫與密碼保護（v2.6.61～v2.6.85）

2026-12-22 由「書商題庫光碟轉換」專案修改，給「考卷排版工作台」專案接手時參考。
**v2.6.70 以前已隨 v2.6.71 發布到正式站（2026-12-23，提交 `f9ec961`）。**

| 版本 | PR | 內容 |
|---|---|---|
| 2.6.61 | [#3](https://github.com/math-epi/exam-layout/pull/3) | 新增「掛載題庫」；詳解可以附圖；修正欄數多的表格超出紙張 |
| 2.6.62 | [#4](https://github.com/math-epi/exam-layout/pull/4) | 掛載題庫視窗重新設計；題庫檔可加密；附圖可以是圖片、可有多張 |
| 2.6.63 | [#5](https://github.com/math-epi/exam-layout/pull/5) | 出版社篩選；相同單元合併；不同出版社的同一題只抽一題 |
| 2.6.64 | [#6](https://github.com/math-epi/exam-layout/pull/6) | 考卷檔可設密碼；老師的畫面不再有「加密另存」 |
| 2.6.65 | [#8](https://github.com/math-epi/exam-layout/pull/8) | 修正圖上的算式標籤在運算符號處被截斷（`mathSvg`：MathJax 4 會把行內算式拆成好幾個 svg，轉圖上標籤時先關掉折行）。不只題庫的圖，所有 TikZ 圖的預覽都受影響 |
| 2.6.66 | [#9](https://github.com/math-epi/exam-layout/pull/9) | 修正兩個原本就有的問題：①填充題以外的題目（混合題、選擇題與選項、計算題、題幹敘述）裡的 `\blank`，預覽和 Word 不顯示，畫卡考卷的 PDF 還會編譯失敗，現在都印空白底線（`plainBlank`、`plainBlankTex`，在 `layouts/quiz.js`）；②畫卡的填充題，某一格的答案沒有數字或正負號時（例如 π、無解），學生版會把答案印在空格上，現在只印空白底線（預覽在 `buildPreview`，PDF 在 `examsheet.cls` 的 `\exam_std_blank:`） |
| 2.6.67 | [#10](https://github.com/math-epi/exam-layout/pull/10) | 掛載題庫可以從雲端載入（Google 雲端硬碟、Dropbox、iCloud 雲碟的分享連結，或從自己的 Google 雲端硬碟選檔）；修正題目列表裡，寫在數學式中的空格顯示成程式碼 |
| 2.6.68 | [#11](https://github.com/math-epi/exam-layout/pull/11) | 掛載題庫的混合題加入考卷時，拆成題幹敘述＋小題（單選、多選、填充、非選擇）；指數、下標裡的分數不再印得跟內文一樣大（`fracInMath`，所有考卷的預覽、PDF、Word 都受影響） |
| 2.6.69 | [#12](https://github.com/math-epi/exam-layout/pull/12) | 數學卡、一般卡的考卷，混合題裡的非選擇題、計算題題號接著前面的字母編（J 之後是 K、L；Z 之後是 AA、AB），不再跳回 1、2。學測版、附答案卷、不畫卡的考卷仍用數字；自訂題號不受影響。改在 `core/numbering.js` 的 `numberOpen`，以及 `EXAM_CLS` 的 `\exam_open_step:`、`\exam_open_label:`（兩邊要一致，畫卡時 PDF 的題號由 cls 自己數） |
| 2.6.70 | [#13](https://github.com/math-epi/exam-layout/pull/13) | 混合題的小題可以一鍵改題型（單選、多選、選填、非選擇） |
| 2.6.72 | 見 [bank-online.md](bank-online.md) | 線上題庫：老師用密碼登入，題目由 WordPress 外掛一頁一頁送出。**尚未開放**，一般網址的畫面和操作不變 |
| 2.6.73 | 同上 | 線上題庫：登入後先在表格選出版社和冊別（`netPicker`），只打開選到的，下次記得；登入說明改寫。尚未開放 |
| 2.6.74 | 同上 | 登入按鈕對所有老師顯示（`NET_OPEN=true`）；手冊補「線上題庫」；隱私權說明更正連線時機（按「線上題庫…」就會讀取版權提醒，登入後才讀題）。已發布到正式站（2026-12-24）。能不能登入仍由網站後台的「開放給老師」決定 |
| 2.6.75 | 同上 | 只改文字：登入視窗的說明（`NET_NOTE`）改成「為了保護題庫版權，系統會保留使用紀錄…」；隱私權說明寫明紀錄只有題庫管理者看得到、保留 90 天。已發布到正式站（2026-12-24） |
| 2.6.76 | 見 [講義的交接說明](https://github.com/math-epi/handout/blob/main/docs/bank-handoff.md) | 讓講義排版工作台讀同一份題庫。`bank.js` 裡和考卷有關的部分移到 `bank/exam.js`（`BANK_HOST`），其餘改成兩個工作台共用；新增 `tools/build-bank.js`，打包成 `shared/bank-picker.js` 給講義用。考卷工作台的畫面、操作、放進考卷的內容都沒有變。**只在測試站** |
| 2.6.81 | | 自動挑題新增「依比例分配」（`bank/plan.js`）：填各題型的題數，選難易度比例和各單元怎麼分，程式算出各單元、各難度的題數再抽；難易度比例可以自己填，記在瀏覽器（`exam-bank-ratio`）；原本的「逐格填題數」保留。已選題目上方多一張「題目分配」表。「換一題」先找同單元。考卷、講義共用。**只在測試站** |
| 2.6.84 | 見 [bank-online.md](bank-online.md) | 線上題庫（要搭配外掛 0.4.0）：①勾「在這台電腦記住」改成到使用期限、停用或換密碼為止，不再固定 30 天。②登入改成 email＋自己設的密碼；沒有 email 的帳號把 email 空著，照舊輸入系統產生的密碼（`lockAsk` 的 `mail`）。③新增「忘記密碼？」（`netForgot`）：輸入管理者登記的 email，收信用一次性連結重新設定密碼。游標先停在 email 格：有老師在 Mac 的 Chrome 用自動填入時，電腦密碼視窗要多點一次才能打字，推測和游標停在密碼欄有關（[類似回報](https://developer.apple.com/forums/thread/741701)），還要在 Mac 上確認有沒有改善。題庫檔的密碼視窗也有帳號格（`who`），不用填，讓瀏覽器把兩種密碼分開記。④修正 2.6.81 起測試站不會提示新版本（檢查更新的 `APP_BUILD` 比對式被改成固定日期）。**只在測試站** |
| 2.6.85 | [#33](https://github.com/math-epi/exam-layout/pull/33) | 修正 PDF 裡寫在文字中的 ∴ ∵ ○ ① ↗ ℉ 等符號變成空白（預覽正常）：西文字型沒有的符號改用中文字型印（`EXAM_CLS` 的 `\exam_symbol_range:nn`）。所有考卷都受影響，不只題庫的題目。兩種字型都沒有的（ℝ ℤ ℕ ℚ ❶ ₂ 等）仍是空白，要寫在數學式裡。另修正選填題答案是矩陣時：行距 `\\[6pt]` 的 6 被當成要填的數字、編譯失敗；換列、換欄後的負號前面多出一個「+」（`normAns`） |
| 2.6.88 | | 自動挑題的「逐格填題數」改成「直接填題數」，並作為預設：難度合併成易、中、難三欄（中偏易、中偏難算中），有合計，總題數平均分到各單元（和「依比例分配」共用 `autoUnits`）；可以填超過題庫有的題數，不夠的格子標出缺幾題，抽題後也列出來，不拿別的題型或難度補。「題目分配」表多列各題型的題數。考卷、講義共用。**只在測試站** |
| 版號待定 | | 題庫的平行符號統一：各家的 `//`、`\parallel`、`∥`，讀進來時（`bankParse`）一律換成 `\mathrel{/\!/}`（和數學式編輯器相同，`bankParallel`）；「不平行」（`\cancel{//}`、`\not\parallel`、`\nparallel`、`∦`）一律換成 `\mathrel{\mkern2mu/\mkern-9.25mu{\diagdown}\mkern-9.25mu/\mkern2mu}`（斜的 // 加一撇長反斜線，`BANK_NPAR`；預覽的 `\diagdown` 改用和 PDF 相同的字形，匯出 Word 時改用 `∦`）。題庫檔不改，考卷、講義、電腦裡的題庫檔、線上題庫都一樣。只換數學式裡的，網址不動；圖上單獨的 `∥` 是直的等號，不換；`\parallel` 後面直接接數字的是光碟印壞的分數線，也不換。`mathbreak.js` 把 `\mathrel{…}` 整個當成一個符號：只在它前面換行，後面的負號不會被拆到下一行 |

## 改了什麼
- **掛載題庫**：老師從自己的電腦選題庫檔，依範圍、題型、難易度抽題或自己勾選，加進考卷。題目、答案、詳解、出處、難易度填進每題原有的欄位，圖和表格放進圖庫。題庫只存在瀏覽器（IndexedDB `exam_bank`），不會上傳。
- **混合題拆成小題**（`mixSplit`、`bankMixed`）：題庫檔的混合題是一整段文字，加入考卷時才拆，題庫檔不用改。小題編號、選項、答案三者都對得上才拆；有一項對不上就整題放成一題非選擇題，並提示老師有幾題要自己調整，不猜題型。有選項＝單選或多選；標註填充，或沒有標註但有 `\blank`＝填充；其他＝非選擇題（用 `open`，不用 `calc`）。附圖和附表放在題幹敘述；出處與難易度只印在第一小題；「承(1)」改成「承第 1 小題」，因為考卷會重新編號。
- **小題一鍵改題型**（`switchKind`）：混合題每個小題的題目卡有「題型」按鈕。改成選填題時，題目沒有空格就在最後加一個，再從題庫答案（`q.ansText`）或詳解開頭的「答：」帶入解答；答案不是單一數值、畫卡會出錯的（例如含文字、變數、log），解答留空並提醒老師填。改回原題型時內容都會還原，中間改過的欄位以新的為準。
- **從雲端載入**：瀏覽器直接向雲端讀檔，不經過第三方，也不會記住連結。讀到以後和從電腦選檔走同一段程式（`mountFiles`），所以加密檔一樣會詢問密碼；從分享連結載入沒加密的檔會提醒。
- **詳解附圖**：預覽、PDF、Word 的詳解版印在詳解下方。
- **題庫密碼**：密碼由製作題庫的人設定，老師只能輸入密碼使用。瀏覽器裡存的也是密文；老師可以選擇「在這台電腦記住」。
- **考卷檔密碼**：「列印 / 存檔」和「存到 Google 雲端硬碟」可以勾「用密碼保護這個考卷檔」。加密考卷開啟後再存，預設仍然加密。考卷裡有加密題庫的題目時，存檔視窗會提醒設密碼。

## 相關檔案
- `staging-src/bank/exam.js`：把題目放進考卷（`bankToQ`、`bankAdd`）和共用程式需要的考卷功能（`BANK_HOST`）。
- `shared/bank-picker.js`：建置產物，講義排版工作台用的掛載題庫。改了 `lock.js`、`cloud.js`、`net.js`、`plan.js`、`bank.js`、`bank.css` 後要執行 `node tools/build-bank.js`，再把檔案複製到 math-epi/handout。
- `staging-src/bank/bank.js`、`bank.css`：掛載題庫（考卷、講義共用）；題庫檔欄位寫在 `bank.js` 檔頭。
- `staging-src/bank/plan.js`：自動挑題「依比例分配」的計算（`planMake` 算題數、`planDraw` 抽題）。題型的題數一定照填的，單元和難度盡量接近，題目不夠才用別的補。
- `staging-src/bank/mixed.js`：混合題拆小題的規則（純文字處理，不碰考卷）。
- `staging-src/core/switchkind.js`：小題改題型。
- `staging-src/bank/cloud.js`：從雲端載入（`cloudParse` 看懂連結、`cloudRead` 讀檔、`openBankCloud` 視窗）。各家雲端的做法和實測結果寫在交接檔。
- `staging-src/bank/net.js`：線上題庫的登入、目錄、逐頁讀題；伺服器端是 `server/mathedu-bank/`。
- `staging-src/bank/lock.js`：加密題庫檔格式、金鑰計算（`lockKey`）、共用的密碼視窗（`lockAsk`）。
- `staging-src/output/examlock.js`：加密考卷檔。
- `staging-src/index.src.html`：入口按鈕、存檔與開啟流程、詳解附圖的編輯與預覽。
- `staging-src/output/tex.js`、`staging-src/output/word/exam.js`：詳解附圖的 PDF 與 Word 輸出。

## 資料格式
- **考卷檔新增的欄位**（都可以沒有，舊考卷檔照常開啟）：`q.solFigs` 詳解附圖的圖庫編號陣列；`q.bank` `{id,section,locked}` 題目來自哪個題庫題；`q.ansText` 非選擇題在題庫裡的答案；`q.alts`、`q.swOut`、`q.swTail` 改題型時記住的舊內容；最外層 `locked:true` 這份考卷要加密存檔。
- **題庫檔** `.json`：`{type:'exam-bank',v:1,title,items}`。
- **加密題庫檔** `.exambank`：檔頭加密文。題庫名稱和題數不用密碼就看得到，題目看不到。
- **加密考卷檔** `.json`：`{type:'exam-locked',v:1,iter,salt,iv,data}`，檔名結尾加「_加密」。
- 兩種加密都是先 gzip，再用 AES-256-GCM；金鑰由密碼經 PBKDF2-SHA-256（60 萬次）算出。

## 修改存檔功能時請注意
- 存考卷檔請用 `examSaveFile()`；要另外處理內容（例如上傳雲端）就用 `examFileData()`，它在老師取消時回傳 `null`。直接呼叫 `saveFile(…,projectFile())` 會略過加密。
- 改了加密格式，要保留讀取版本 1 的能力，否則老師的舊檔會打不開。

## 已知限制
- 正式站若退回 v2.6.34，就打不開加密考卷檔。
- 只加密存出去的考卷檔；瀏覽器自動暫存與留底、PDF、Word、zip、main.tex 都是明文。
- 密碼忘了無法救回；知道密碼的人仍可以把密碼或題目傳出去。
- 約 2% 的混合題分不出小題（小題編號不是行首的「(1)」、選項用數字編號、選項是圖或後面還接著文字），會整題放成一題非選擇題。
- 原本就有、還沒修：混合題大題裡的「計算證明題」，預覽和 Word 不顯示題幹（PDF 正常）。
- 不同出版社的同一題，用字或數字寫法略有不同就認不出來。
- 沒有測過 Safari、Firefox、Microsoft Word；加密考卷存到 Google 雲端硬碟只用模擬上傳測過。

## 規則
這是公開的 repo：題庫檔、書商題目和密碼都不要放進來。
