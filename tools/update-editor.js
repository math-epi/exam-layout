#!/usr/bin/env node
// © math.epi
// 把頁面裡內嵌的數學式編輯器整段換成新版 math-editor.js（逐字放入，不改內容），並更新 APP_BUILD 讓已開著的頁面跳出「按這裡更新」。
// 用法：node tools/update-editor.js <頁面.html> <math-editor.js>
// 例如：node tools/update-editor.js staging/index.html ../math-editor/math-editor.js
'use strict';
const fs = require('fs');

const [page, editor] = process.argv.slice(2);
if (!page || !editor) {
  console.error('用法：node tools/update-editor.js <頁面.html> <math-editor.js>');
  process.exit(2);
}

const HEAD = '/*! 數學式編輯器 math-editor v';
const TAIL = "(function(){const go=()=>{if(!mmBox)initMM();};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();\n})();\n";

const html = fs.readFileSync(page, 'utf8');
let js = fs.readFileSync(editor, 'utf8');
if (!js.endsWith('\n')) js += '\n';

const verOf = s => (/^\/\*! 數學式編輯器 math-editor v([\d.]+)/.exec(s) || [])[1];
const newVer = verOf(js);
if (!newVer || !js.endsWith(TAIL)) {
  console.error('新的 math-editor.js 開頭或結尾和預期不同，不敢替換。');
  process.exit(1);
}

const start = html.indexOf(HEAD);
if (start < 0 || html.indexOf(HEAD, start + 1) >= 0) {
  console.error(page + '：找不到、或找到不只一段內嵌的編輯器。');
  process.exit(1);
}
const end = html.indexOf(TAIL, start);
if (end < 0) {
  console.error(page + '：找不到內嵌編輯器的結尾。');
  process.exit(1);
}
const oldVer = verOf(html.slice(start));

let out = html.slice(0, start) + js + html.slice(end + TAIL.length);

// APP_BUILD 用台北時間，格式 YYYY-MM-DD HH:MM
const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
}).formatToParts(new Date()).map(x => [x.type, x.value]));
const build = `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
const re = /\nconst APP_BUILD='[\d: -]+';/;
if (!re.test(out)) {
  console.error(page + '：找不到 APP_BUILD。');
  process.exit(1);
}
out = out.replace(re, `\nconst APP_BUILD='${build}';`);

fs.writeFileSync(page, out);
console.log(`${page}：編輯器 v${oldVer} → v${newVer}，APP_BUILD=${build}`);
