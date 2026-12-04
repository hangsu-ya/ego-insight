// 국회 법률안 통계 갱신 스크립트
// 실행: node hangsu-homepage/tools/update-bills.mjs
// 국회 의안정보시스템 '한눈에 보는 통계'(likms)에서 22대 국회 법률안 통계를 받아
// js/policy-data.js 의 bills 블록만 다시 씁니다. (budget 블록은 건드리지 않음)
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BASE = "https://likms.assembly.go.kr";
const PAGE = BASE + "/bill/bi/stats/visual/visualMstPage.do";
const UA = "Mozilla/5.0";

// [약칭, 위원회 ID들] — 개편 전 위원회(기재위·환노위·여가위) 실적은 후속 위원회에 합산
const COMMITTEES = [
  ["행안위", ["9700480"]],
  ["기후노동위", ["9700585", "9700038"]],
  ["재경위", ["9700590", "9700300"]],
  ["법사위", ["9700006"]],
  ["복지위", ["9700341"]],
  ["국토위", ["9700407"]],
  ["정무위", ["9700008"]],
  ["농해수위", ["9700408"]],
  ["산자중기위", ["9700481"]],
  ["교육위", ["9700512"]],
  ["과방위", ["9700479"]],
  ["문체위", ["9700513"]],
  ["국방위", ["9700019"]],
  ["운영위", ["9700005"]],
  ["성평등가족위", ["9700586", "9700342"]],
  ["외통위", ["9700409"]],
];

const r0 = await fetch(PAGE, { headers: { "User-Agent": UA } });
if (!r0.ok) throw new Error(`likms page ${r0.status}`);
const html = await r0.text();
const cookie = (r0.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
const csrf = (html.match(/name="_csrf"\s+content="([^"]+)"/) || html.match(/name="_csrf"[^>]*value="([^"]+)"/) || [])[1];
if (!csrf) throw new Error("csrf token not found");

async function post(p, extra) {
  const r = await fetch(BASE + p, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      "User-Agent": UA,
      Referer: PAGE,
      Cookie: cookie,
    },
    body: `_csrf=${csrf}&age=22&tabGbn=BSS&proposerKindOrd=${encodeURIComponent("전체")}${extra}`,
  });
  const t = await r.text();
  const d = JSON.parse(t).data;
  if (!Array.isArray(d)) throw new Error(`unexpected response from ${p}: ${t.slice(0, 200)}`);
  return d;
}

const ORDER = ["전체", "의원", "위원장", "정부"];
const kindsRaw = await post("/bill/bi/stats/visual/searchBillSummaryStat.do", "&typeCd=&currCmtId=9700005");
const byKind = ORDER.map((k) => {
  const x = kindsRaw.find((r) => r.proposerKindCd === k);
  if (!x) throw new Error(`kind ${k} missing`);
  return [k, x.nowPrpsCnt, x.nowRfltCnt, x.beforPrpsCnt, x.beforRfltCnt];
});

const byCommittee = [];
for (const [name, ids] of COMMITTEES) {
  let p = 0, f = 0;
  for (const id of ids) {
    const d = (await post("/bill/bi/stats/visual/searchBillCommitteeSummaryStat.do", `&typeCd=currCmtId&currCmtId=${id}`))[0];
    p += d.proposeCnt;
    f += d.rfltCnt;
  }
  byCommittee.push([name, p, f]);
}
byCommittee.sort((a, b) => b[1] - a[1]);

const top = (await post("/bill/bi/stats/visual/searchTopBillUnitSgstPaging.do", "&typeCd=&currCmtId=9700005"))
  .slice(0, 5)
  .map((t) => [t.billName, t.proposeCnt]);

// 통계는 전날 기준으로 집계됨 (KST)
const kstNow = new Date(Date.now() + 9 * 3600e3);
const asOf = new Date(kstNow.getTime() - 86400e3).toISOString().slice(0, 10);
const today = kstNow.toISOString().slice(0, 10);

const j = (a) => JSON.stringify(a).replace(/,/g, ", ");
const block =
  `  bills: {\n` +
  `    asOf: "${asOf}",\n` +
  `    // [구분, 22대 제안, 22대 반영, 21대 동기간 제안, 21대 동기간 반영]\n` +
  `    byKind: [\n${byKind.map((r) => "      " + j(r)).join(",\n")}\n    ],\n` +
  `    // [위원회(약칭), 제안, 반영] — 개편 전 위원회(기재위·환노위·여가위) 실적은 후속 위원회에 합산\n` +
  `    byCommittee: [\n${byCommittee.map((r) => "      " + j(r)).join(",\n")}\n    ],\n` +
  `    // [법률안명, 제안 건수]\n` +
  `    top: [\n${top.map((r) => "      " + j(r)).join(",\n")}\n    ]\n` +
  `  },\n`;

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "..", "js", "policy-data.js");
let src = await readFile(file, "utf8");
const start = src.indexOf("  bills: {");
const end = src.indexOf("  budget: {");
if (start < 0 || end < 0 || end < start) throw new Error("bills/budget block not found in policy-data.js");
const eol = src.includes("\r\n") ? "\r\n" : "\n"; // 파일의 줄바꿈 방식 유지
src = src.slice(0, start) + block.replace(/\n/g, eol) + src.slice(end);
src = src
  .replace(/\(\d{4}-\d{2}-\d{2} 수집 스냅샷\)/, `(${today} 수집 스냅샷)`)
  .replace(/'한눈에 보는 통계' \(기준일 \d{4}-\d{2}-\d{2}\)/, `'한눈에 보는 통계' (기준일 ${asOf})`);
await writeFile(file, src, "utf8");

console.log("asOf", asOf);
console.log("byKind", JSON.stringify(byKind));
console.log("top committee", JSON.stringify(byCommittee.slice(0, 3)));
console.log("saved", file);
