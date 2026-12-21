// 版型登錄表：每種版型自己宣告名稱、特性與進入／離開時的動作；引擎只問特性，不再比對版型名字。
// 新增版型＝新增一個 layouts/xxx.js（裡面放該版型的資料、版頭繪製、設定面板與一筆 LAYOUT_XXX 宣告），再到下面的 LAYOUTS 登錄一行，不必到處改 if。
// 每個版型各一個檔：three／title／exam2／custom／quiz／gsat（學測兩種共用一檔）。
const LAYOUTS={three:LAYOUT_THREE,title:LAYOUT_TITLE,exam2:LAYOUT_EXAM2,custom:LAYOUT_CUSTOM,quiz:LAYOUT_QUIZ,gsatc:LAYOUT_GSATC,gsat:LAYOUT_GSAT};
// 目前用哪個版型：存檔欄位沿用舊名 hdStyle（改名會讓舊檔讀不到），程式一律透過這個函式讀，不直接碰欄位名。
const layoutKeyOf=C=>((C||S.cfg)||{}).hdStyle;
const LAY=C=>LAYOUTS[(C&&layoutKeyOf(C))||(S.cfg&&layoutKeyOf())]||{};
// 下拉選單用的 [版型代號, 顯示名稱] 清單
const LAYOUT_OPTIONS=Object.keys(LAYOUTS).map(k=>[k,LAYOUTS[k].name]);