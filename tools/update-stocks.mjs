// 주가 데이터 갱신 스크립트
// 실행: node hangsu-homepage/tools/update-stocks.mjs
// 네이버 금융 차트 데이터(일봉, 수정주가)를 받아 js/stocks-prices.js 를 다시 만듭니다.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const CODES = ["010140", "020560", "032640", "120110", "004990", "376300", "256440"];
const COUNT = 260; // 약 1년치 거래일

const out = {};
for (const code of CODES) {
  const url = `https://fchart.stock.naver.com/sise.nhn?symbol=${code}&timeframe=day&count=${COUNT}&requestType=0`;
  const buf = await (await fetch(url)).arrayBuffer();
  const xml = new TextDecoder("euc-kr").decode(buf);
  const name = (xml.match(/name="([^"]+)"/) || [])[1] || code;
  const rows = [...xml.matchAll(/data="(\d{8})\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)"/g)].map((m) => [
    `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6)}`, +m[2], +m[3], +m[4], +m[5], +m[6]
  ]);
  out[code] = { name, rows }; // [날짜, 시가, 고가, 저가, 종가, 거래량]
  console.log(code, name, rows.length, rows.at(-1)?.[0], rows.at(-1)?.[4]);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "..", "js", "stocks-prices.js");
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 16) + " KST";
await writeFile(
  file,
  `/* 자동 생성 파일 — tools/update-stocks.mjs (${stamp} 기준, 출처: 네이버 금융 일봉) */\n` +
    `window.EGO_PRICES = ${JSON.stringify({ updated: stamp, items: out })};\n`,
  "utf8"
);
console.log("saved", file);
