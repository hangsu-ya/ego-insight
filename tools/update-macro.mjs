// 금리·환율·수출 데이터 갱신 스크립트
// 실행: node hangsu-homepage/tools/update-macro.mjs
// 한국은행 ECOS(공개 sample 키, 호출당 10행)와 네이버 환율 일별 시세를 받아 js/macro-data.js 를 다시 만듭니다.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ECOS = "https://ecos.bok.or.kr/api/StatisticSearch/sample/json/kr";
const ym = (d) => d.toISOString().slice(0, 7).replace("-", "");
const END = ym(new Date());

async function ecos(table, item, start, end = END) {
  const rows = [];
  let total = Infinity;
  for (let i = 1; i <= total; i += 10) {
    const j = await (await fetch(`${ECOS}/${i}/${i + 9}/${table}/M/${start}/${end}/${item}`)).json();
    const s = j.StatisticSearch;
    if (!s) break;
    total = s.list_total_count;
    rows.push(...s.row.map((r) => [`${r.TIME.slice(0, 4)}-${r.TIME.slice(4)}`, +r.DATA_VALUE]));
  }
  console.log(table, item, rows.length, rows.at(-1));
  return rows;
}

async function naverFx(days = 260) {
  const out = [];
  for (let p = 1; out.length < days && p < 20; p++) {
    const arr = await (await fetch(`https://api.stock.naver.com/marketindex/exchange/FX_USDKRW/prices?page=${p}&pageSize=60`, { headers: { "User-Agent": "Mozilla/5.0" } })).json();
    if (!Array.isArray(arr) || !arr.length) break;
    out.push(...arr.map((x) => [x.localTradedAt, +x.closePrice.replace(/,/g, "")]));
  }
  const seen = new Set();
  const rows = out.filter(([d]) => !seen.has(d) && seen.add(d)).slice(0, days).reverse();
  console.log("USDKRW daily", rows.length, rows.at(-1));
  return rows;
}

const data = {
  base:    await ecos("722Y001", "0101000", "202301"),          // 한국은행 기준금리 (연%)
  us:      await ecos("902Y006", "US", "202301"),               // 미국 정책금리 (연%)
  kr3y:    await ecos("721Y001", "5020000", "202301"),          // 국고채 3년 (월평균, 연%)
  fxM:     await ecos("731Y004", "0000001/0000100", "202301"),  // 원/달러 월평균 매매기준율
  cpi:     await ecos("901Y009", "0", "202201"),                // 소비자물가지수 총지수 (2020=100)
  exp:     await ecos("901Y118", "T002", "202401"),             // 수출금액 (천달러)
  imp:     await ecos("901Y118", "T004", "202401"),             // 수입금액 (천달러)
  idxAll:  await ecos("403Y001", "*AA", "202401"),              // 수출금액지수 총지수 (2020=100)
  idxSemi: await ecos("403Y001", "3091AA", "202401"),           // 수출금액지수 반도체
  idxComp: await ecos("403Y001", "3094AA", "202401"),           // 수출금액지수 컴퓨터및주변기기
  fxD:     await naverFx()                                       // 원/달러 일별 종가
};

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "..", "js", "macro-data.js");
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 16) + " KST";
await writeFile(
  file,
  `/* 자동 생성 파일 — tools/update-macro.mjs (${stamp} 기준, 출처: 한국은행 ECOS, 네이버 환율) */\n` +
    `window.EGO_MACRO = ${JSON.stringify({ updated: stamp, ...data })};\n`,
  "utf8"
);
console.log("saved", file);
