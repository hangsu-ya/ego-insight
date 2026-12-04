/* =========================================================
   행수의 인사이트 — 앱 (라우팅 · 카테고리 버튼 · 실데이터 글 생성)
   ========================================================= */
(function () {
  const CATS = window.EGO_CATEGORIES;
  const catOf = (id) => CATS.find((c) => c.id === id) || CATS[0];
  const STORE = "ego-insight-v2";
  const CAT_DESC = {
    all: "흩어진 경제·사회 흐름을 주제별 버튼으로 골라 보세요.",
    logistics: "IT·로봇·AI로 바뀌는 물류 시스템을 그림으로 정리합니다.",
    realestate: "용인·수원·성남, 20평대 이상(전용 59㎡·84㎡) 아파트 매매 실거래 흐름을 봅니다.",
    stock: "관심 종목의 주가 흐름과 증권사 애널리스트 시각을 정리합니다. (투자 권유 아님)",
    politics: "국회 의안 통계와 정부 예산안을 숫자로 정리합니다. 특정 진영 평가는 다루지 않습니다.",
    macro: "한국은행 통계로 기준금리·시장금리·환율·물가 흐름을 봅니다.",
    industry: "반도체 수출 호황과 무역수지 변화를 통계로 봅니다."
  };

  /* ---------- 유틸 ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const won = (n) => (n == null ? "-" : Math.round(n).toLocaleString("ko-KR") + "원");
  const num = (n, d = 0) => Number(n).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (n, d = 1) => (n == null || !isFinite(n) ? "-" : (n > 0 ? "+" : "") + n.toFixed(d) + "%");
  const tone = (n) => (n == null ? "" : n > 0 ? "up" : n < 0 ? "down" : "");
  const dateDot = (d) => d.replace(/-/g, ". ") + ".";
  const eok = (manwon) => {
    const e = Math.floor(manwon / 10000), r = Math.round(manwon % 10000);
    return (e ? e + "억" : "") + (r ? " " + num(r) : "") || "0";
  };

  /* =========================================================
     주식 글 만들기
     ========================================================= */
  function stockPosts() {
    const P = window.EGO_PRICES, S = window.EGO_STOCKS;
    if (!P || !S) return [];
    const stockColor = catOf("stock").color;
    const stat = (s) => {
      const rows = P.items[s.code].rows;
      const cl = rows.map((r) => r[4]);
      const last = cl.at(-1), prev = cl.at(-2);
      const ch = (n) => (cl.length > n ? (last / cl.at(-1 - n) - 1) * 100 : null);
      const hi = rows.reduce((a, r) => (r[2] > a[2] ? r : a)), lo = rows.reduce((a, r) => (r[3] < a[3] ? r : a));
      const ma = (n) => cl.map((_, i) => (i < n - 1 ? null : Math.round(cl.slice(i - n + 1, i + 1).reduce((a, b) => a + b) / n)));
      return { rows, cl, last, prev, day: (last / prev - 1) * 100, m1: ch(21), m3: ch(63), m6: ch(126), y1: ch(cl.length - 1), hi, lo, ma60: ma(60), date: rows.at(-1)[0] };
    };

    const posts = S.map((s) => {
      const st = stat(s);
      const upside = s.consensus ? (s.consensus.target / st.last - 1) * 100 : null;
      const labels = st.rows.map((r) => r[0].slice(2, 7).replace("-", "."));
      const refs = [];
      if (s.consensus) refs.push({ value: s.consensus.target, label: `컨센서스 목표가 ${won(s.consensus.target)}`, color: "#e03131" });
      let implied = null;
      if (s.merger) {
        implied = Math.round(s.merger.partnerPrice * s.merger.ratio);
        refs.push({ value: implied, label: `합병 이론가 ${won(implied)}`, color: "#1c7ed6" });
      }
      const chart = {
        type: "line",
        title: `${s.name} 최근 1년 주가 (일봉 종가 · 60일 이동평균)`,
        labels,
        series: [
          { name: "종가", values: st.cl },
          { name: "60일 평균", values: st.ma60, width: 1.8, noLabel: true }
        ],
        colors: [stockColor, "#adb5bd"],
        refs,
        suffix: "원",
        maxLabels: 7,
        note: `출처: 네이버페이 증권 일봉(수정주가) · ${P.updated} 기준`
      };
      const candle = {
        type: "candles",
        title: `${s.name} 최근 40거래일 캔들`,
        data: st.rows.slice(-40).map((r) => [r[1], r[2], r[3], r[4]]),
        note: "빨강: 상승 / 파랑: 하락 / 주황: 5일 평균"
      };
      const tiles = [
        { label: "현재가", value: won(st.last), sub: `${pct(st.day, 2)} · ${st.date.slice(5).replace("-", ".")} 기준`, tone: tone(st.day) },
        { label: "1개월 / 3개월", value: `${pct(st.m1)} / ${pct(st.m3)}`, tone: tone(st.m3) },
        { label: "1년 수익률", value: pct(st.y1), tone: tone(st.y1) },
        { label: "52주 최고 / 최저", value: `${num(st.hi[2])} / ${num(st.lo[3])}`, sub: `고점 대비 ${pct((st.last / st.hi[2] - 1) * 100)}` }
      ];
      if (s.consensus) tiles.push({ label: `컨센서스 (${s.consensus.opinion})`, value: won(s.consensus.target), sub: `현재가 대비 ${pct(upside)}`, tone: tone(upside) });
      if (s.merger) tiles.push({ label: "합병 이론가", value: won(implied), sub: `현재가 대비 ${pct((implied / st.last - 1) * 100)}`, tone: "up" });
      const f = s.fund;
      const fundTxt = [f.per && `PER ${f.per}배`, f.pbr && `PBR ${f.pbr}배`, f.div && `배당 ${f.div}%`].filter(Boolean).join(" · ");
      if (fundTxt) tiles.push({ label: "밸류에이션", value: fundTxt, small: true });

      const body = [
        { t: "stats", v: tiles },
        { t: "p", v: s.summary },
        { t: "chart" }
      ];
      if (s.merger) {
        const m = s.merger;
        body.push({ t: "h", v: "합병 일정 정리" });
        body.push({ t: "table", head: ["항목", "내용"], rows: [
          ["합병 방식", `${m.partnerName}이 아시아나항공을 흡수합병 (아시아나 소멸)`],
          ["합병 비율", `아시아나 1주 → ${m.partnerName} ${m.ratio}주`],
          ["합병기일", dateDot(m.mergeDate)],
          ["매매거래 정지", `${dateDot(m.haltFrom)} ~ ${dateDot(m.haltTo)} (예정)`],
          ["신주 상장", `${dateDot(m.listDate)} (예정)`],
          ["이론가 계산", `${m.partnerName} ${won(m.partnerPrice)} × ${m.ratio} ≈ ${won(implied)}`]
        ]});
        body.push({ t: "note", v: "일정은 2026년 5~8월 보도와 공시 기준입니다. 최종 일정은 DART 공시로 다시 확인하세요." });
      }
      body.push({ t: "h", v: s.etf ? "시장은 이렇게 본다 (언론 보도 요약)" : "애널리스트는 이렇게 본다" });
      if (!s.etf) {
        body.push({ t: "table", head: ["날짜", "증권사", "의견", "목표가", "현재가 대비"], rows: s.analysts.map((a) => [
          a.date.slice(2).replace(/-/g, "."), a.broker, a.opinion, a.target ? num(a.target) : "-", a.target ? pct((a.target / st.last - 1) * 100) : "-"
        ]), cls: "tbl-sm" });
      }
      body.push({ t: "quotes", v: s.analysts.map((a) => ({ who: `${a.broker} · ${a.date.slice(2).replace(/-/g, ".")}`, text: a.gist })) });
      body.push({ t: "chart", i: 0 });
      body.push({ t: "h", v: "행수 정리: 체크할 점" });
      body.push({ t: "pm", plus: s.points.plus, minus: s.points.minus });
      body.push({ t: "note", v: "본 글은 공개된 리포트·시세를 정리한 정보이며 투자 권유가 아닙니다. 투자 판단과 책임은 본인에게 있습니다." });

      const sources = [
        [`네이버페이 증권 — ${s.name} 종목 정보`, `https://stock.naver.com/domestic/stock/${s.code}/total`],
        ...(s.etf ? [] : [[`네이버페이 증권 — ${s.name} 리서치 리포트 목록`, `https://stock.naver.com/domestic/stock/${s.code}/research`]]),
        ...(s.sources || []),
        ...(s.merger ? window.EGO_STOCK_SOURCES.asiana : [])
      ];
      const key = [
        `현재가 ${won(st.last)}(${st.date.slice(5).replace("-", ".")}) · 1년 ${pct(st.y1)} · 52주 고점 대비 ${pct((st.last / st.hi[2] - 1) * 100)}`,
        s.consensus ? `증권사 평균 의견 '${s.consensus.opinion}', 목표가 ${won(s.consensus.target)} (현재가 대비 ${pct(upside)})`
          : s.merger ? `${+s.merger.mergeDate.slice(5, 7)}월 ${+s.merger.mergeDate.slice(8)}일 ${s.merger.partnerName}에 흡수합병 예정, 이론가 ≈ ${won(implied)} (현재가 대비 ${pct((implied / st.last - 1) * 100)})`
          : `긍정: ${s.points.plus[0]}`,
        `체크할 점: ${s.points.minus[0]}`
      ];
      return {
        id: "st-" + s.code, cat: "stock", date: st.date, title: `${s.name}: ${s.headline}`,
        summary: s.summary, key, likes: 0, comments: s.analysts.length, real: true,
        chart, charts: [candle], body, sources, tag: s.sector
      };
    });

    // 한눈에 보기
    const stats = S.map((s) => ({ s, st: stat(s) }));
    const byY1 = stats.slice().sort((a, b) => b.st.y1 - a.st.y1);
    const withTgt = stats.filter(({ s }) => s.consensus).map(({ s, st }) => ({ s, up: (s.consensus.target / st.last - 1) * 100 })).sort((a, b) => b.up - a.up);
    const ov = {
      id: "st-overview", cat: "stock", date: stats[0].st.date, real: true, pin: true,
      key: [
        `${((n) => (n === stats.length ? `${n}종목 모두` : `${stats.length}종목 중 ${n}종목이`))(stats.filter(({ st }) => st.y1 < 0).length)} 1년 수익률 마이너스 (가장 선방 ${byY1[0].s.name} ${pct(byY1[0].st.y1)}, 가장 부진 ${byY1.at(-1).s.name} ${pct(byY1.at(-1).st.y1)})`,
        `목표가와 거리가 가장 먼 종목은 ${withTgt[0].s.name}(${pct(withTgt[0].up)}), 그다음 ${withTgt[1].s.name}(${pct(withTgt[1].up)})`,
        "롯데지주·LG유플러스·코오롱인더는 PBR 1배 미만·배당 4~5%대, 아시아나는 12월 16일 합병"
      ],
      title: "관심 7종목 한눈에: 1년 수익률과 증권사 목표가",
      summary: "삼성중공업·아시아나항공·LG유플러스·코오롱인더·롯데지주·디어유·ACE MSCI인도네시아(합성)의 주가 흐름과 애널리스트 시각을 한 장에 정리했습니다.",
      likes: 0, comments: 0, tag: "종합",
      chart: {
        type: "bars", title: "종목별 최근 1년 수익률 (%)",
        labels: stats.map(({ s }) => s.name.replace("ACE MSCI인도네시아(합성)", "ACE 인니").replace("아시아나항공", "아시아나")),
        series: [{ name: "1년 수익률", values: stats.map(({ st }) => +st.y1.toFixed(1)) }],
        posColor: "#e03131", negColor: "#1c7ed6", suffix: "%", dec: 1,
        note: `출처: 네이버페이 증권 일봉 · ${P.updated} 기준`
      },
      charts: [{
        type: "bars", title: "컨센서스 목표가 대비 상승 여력 (%)",
        labels: stats.filter(({ s }) => s.consensus).map(({ s }) => s.name),
        series: [{ name: "괴리율", values: stats.filter(({ s }) => s.consensus).map(({ s, st }) => +((s.consensus.target / st.last - 1) * 100).toFixed(1)) }],
        posColor: "#f08c00", suffix: "%", dec: 1,
        note: "컨센서스: 에프앤가이드, 최근 3개월 증권사 전망 평균 (2026.12.01)"
      }],
      body: [
        { t: "p", v: "관심 종목 7개를 같은 잣대로 놓고 봤습니다. 1년 동안 오른 종목이 하나도 없고, 대부분 고점에서 크게 내려와 있습니다. 반대로 증권사 목표가와의 거리는 벌어져 있습니다." },
        { t: "chart" },
        { t: "table", head: ["종목", "현재가", "1년", "고점 대비", "의견", "목표가", "괴리율"], cls: "tbl-sm", rows: stats.map(({ s, st }) => [
          s.name, num(st.last), pct(st.y1), pct((st.last / st.hi[2] - 1) * 100),
          s.consensus ? s.consensus.opinion : s.merger ? "합병 진행" : "ETF",
          s.consensus ? num(s.consensus.target) : "-",
          s.consensus ? pct((s.consensus.target / st.last - 1) * 100) : "-"
        ]) },
        { t: "h", v: "목표가와의 거리" },
        { t: "chart", i: 0 },
        { t: "hl", v: "괴리율이 크다는 것은 '싸다'는 뜻일 수도, 증권사 목표가가 아직 늦게 따라오고 있다는 뜻일 수도 있습니다. 코오롱인더처럼 최근 리포트만 보면 목표가가 크게 낮아진 경우도 있습니다." },
        { t: "list", v: [
          "아시아나항공: 12월 16일 대한항공에 흡수합병 예정 → 대한항공 주가 × 0.2736으로 움직임",
          "ACE MSCI인도네시아(합성): 증권사 목표가가 없는 ETF, MSCI 시장 재분류 이슈가 핵심 변수",
          "롯데지주·LG유플러스·코오롱인더: PBR 1배 미만, 배당수익률 4~5%대"
        ]},
        { t: "note", v: "종목별 자세한 내용은 아래 글을 확인하세요. 투자 권유가 아닌 정보 정리입니다." }
      ],
      sources: [["네이버페이 증권", "https://stock.naver.com/"]]
    };
    return [ov, ...posts];
  }

  /* =========================================================
     부동산 글 만들기 (용인·수원·성남, 전용 59·84㎡)
     ========================================================= */
  function realEstatePosts() {
    const RE = window.EGO_RE;
    if (!RE) return [];
    const Q = [];
    for (let y = 2024; y <= 2026; y++) for (let q = 1; q <= 4; q++) Q.push(`${y}Q${q}`);
    const qLabel = (k) => `${k.slice(2, 4)}.${k.slice(5)}Q`;
    const C = RE.complexes;
    const val = (c, a, k) => (c.areas[a] && c.areas[a].q[k] ? c.areas[a].q[k][0] : null);
    const yoy = (c, a, k) => {
      const prev = `${+k.slice(0, 4) - 1}Q${k.slice(5)}`;
      const v = val(c, a, k), p = val(c, a, prev);
      return v && p ? (v / p - 1) * 100 : null;
    };
    const cities = ["성남", "용인", "수원"];
    const cityColor = { 성남: "#7b1fa2", 용인: "#f57c00", 수원: "#1e88e5" };
    const reSrc = [
      ["국토교통부 실거래가 공개시스템", "https://rt.molit.go.kr/"],
      ["네이버페이 부동산 (단지별 실거래 화면)", "https://new.land.naver.com/"],
      ["분당·수지·영통, 가격 상승세...부동산 시장 주도 (파이낸셜뉴스, 2026.11.06)", "https://www.fnnews.com/news/202611061431437527"],
      ["“이틀 새 6000만원 올랐다”…서울 주춤한 사이 경기 남부 ‘불장’ (2026.11.27)", "https://m.news.nate.com/view/20261127n07727"]
    ];
    const SHORT = { "서현 시범현대": "시범현대", "수내 양지마을 금호1단지": "양지금호1단지", "산성역 포레스티아": "산성역포레스티아", "동수원자이 1차": "동수원자이1차", "화서역 파크푸르지오": "화서역푸르지오", "성복역 롯데캐슬 골드타운": "성복롯데캐슬", "e편한세상 수지": "e편한세상수지", "기흥역 더샵": "기흥역더샵" };
    const short = (c) => SHORT[c.name] || c.name;
    const note84 = "전용 84㎡ ≈ 공급 33~35평, 전용 59㎡ ≈ 공급 22~25평 (단지별 상이)";

    // 도시 지수 (84㎡, 단지별 첫 분기=100 → 평균)
    const cityIndex = (city) => Q.map((k) => {
      const xs = C.filter((c) => c.city === city && c.areas["84"]).map((c) => {
        const base = Q.map((kk) => val(c, "84", kk)).find((v) => v);
        const v = val(c, "84", k);
        return v && base ? (v / base) * 100 : null;
      }).filter((v) => v != null);
      return xs.length ? +(xs.reduce((a, b) => a + b) / xs.length).toFixed(1) : null;
    });
    const idx = Object.fromEntries(cities.map((c) => [c, cityIndex(c)]));
    const iOf = (k) => Q.indexOf(k);
    const cityYoY = (city) => {
      const a = idx[city][iOf("2026Q4")], b = idx[city][iOf("2025Q4")];
      return a && b ? (a / b - 1) * 100 : null;
    };

    const complexRows = (list) => list.flatMap((c) => Object.entries(c.areas).map(([a, d]) => [
      `${c.name}`, `${c.gu} ${c.dong}`, `${a}㎡ (${d.pyeong}평)`,
      val(c, a, "2025Q4") ? eok(val(c, a, "2025Q4")) : "-",
      yoy(c, a, "2026Q4") != null ? pct(yoy(c, a, "2026Q4")) : "-",
      `${eok(d.last.p)} (${d.last.date.slice(2).replace(/-/g, ".")})`,
      ...(d.max.date === d.last.date ? ["최고"] : [])
    ]));

    const overview = {
      id: "re-overview", cat: "realestate", date: "2026-12-02", real: true,
      title: "용인·수원·성남 20평대 이상 아파트, 2년 새 얼마나 올랐나",
      summary: "8개 대표 단지의 전용 84㎡·59㎡ 실거래를 분기별로 묶었습니다. 2024년 초를 100으로 놓고 세 도시의 흐름을 비교합니다.",
      likes: 0, comments: 0, tag: "종합",
      key: [
        `84㎡ 지수 1년 전 대비: ${cities.map((c) => `${c} ${pct(cityYoY(c))}`).join(" · ")}`,
        "한국부동산원 기준 2026년 누적 상승률도 영통·수지·분당·기흥 모두 17~20%대",
        "11월 들어 분당은 상승폭이 줄고 수지는 커지는 등 지역별 온도 차가 생기는 중"
      ],
      chart: {
        type: "line", title: "도시별 84㎡ 실거래가 지수 (2024년 1분기 = 100)",
        labels: Q.map(qLabel), connect: true, dec: 0,
        series: cities.map((c) => ({ name: c, values: idx[c] })),
        colors: cities.map((c) => cityColor[c]),
        note: `출처: 국토교통부 실거래가(네이버페이 부동산) 단지별 분기 평균 · 26.4Q는 10~11월 신고분 · ${RE.collected} 수집`
      },
      charts: [{
        type: "bars", title: "2026년 누적 아파트 매매가 상승률 (한국부동산원, %)",
        labels: ["수원 영통", "용인 수지", "성남 분당", "용인 기흥"],
        series: [{ name: "누적 상승률", values: [19.78, 17.99, 17.80, 17.58] }],
        posColor: "#f57c00", suffix: "%", dec: 2,
        note: "출처: 한국부동산원 주간 아파트가격동향(11월 말 기준) 인용 언론 보도"
      }],
      body: [
        { t: "stats", v: cities.map((c) => ({ label: `${c} 84㎡ 지수`, value: num(idx[c][iOf("2026Q4")], 1), sub: `1년 전 대비 ${pct(cityYoY(c))}`, tone: tone(cityYoY(c)) })) },
        { t: "p", v: "경기 남부 핵심 생활권인 성남(분당·수정), 용인(수지·기흥), 수원(영통·장안)에서 단지 규모가 크고 거래가 꾸준한 8개 단지를 골랐습니다. 면적은 20평대 이상인 전용 59㎡와 84㎡만 봤습니다." },
        { t: "chart" },
        { t: "hl", v: "2025년 하반기부터 세 도시 모두 기울기가 가팔라졌고, 성남(분당)과 용인(수지)의 상승 폭이 가장 큽니다." },
        { t: "h", v: "공식 통계로 보면" },
        { t: "chart", i: 0 },
        { t: "p", v: "한국부동산원 집계로도 2026년 누적 상승률은 수원 영통, 용인 수지, 성남 분당, 용인 기흥이 모두 17~20%대로 경기도 상위권입니다. 다만 11월 들어 분당은 주간 상승폭이 줄고(0.13%), 수지는 오히려 커지는(0.43%) 등 온도 차가 생기고 있습니다." },
        { t: "h", v: "단지별 요약" },
        { t: "table", head: ["단지", "위치", "면적", "25년 4Q 평균", "1년 변동", "최근 거래"], rows: complexRows(C), cls: "tbl-sm" },
        { t: "note", v: `${note84}. '1년 변동'은 26년 4Q(10~11월) 평균을 25년 4Q 평균과 비교한 값입니다. 거래 건수가 적은 분기는 한두 건에 평균이 크게 흔들릴 수 있습니다.` }
      ],
      sources: reSrc
    };

    const byCity = {
      성남: { id: "re-seongnam", title: "성남 분당·수정 84㎡, 20억 시대를 지나 25억까지", gus: "분당구·수정구" },
      용인: { id: "re-yongin", title: "용인 수지·기흥 84㎡, 1년 새 25~35% 뛴 흐름", gus: "수지구·기흥구" },
      수원: { id: "re-suwon", title: "수원 영통·장안, 뒤늦게 붙은 상승세 읽기", gus: "영통구·장안구" }
    };
    const palette = ["#e8590c", "#7048e8", "#1c7ed6", "#2b8a3e", "#c2255c"];
    const cityPosts = cities.map((city, ci) => {
      const list = C.filter((c) => c.city === city);
      const series = list.flatMap((c) => Object.keys(c.areas).sort().reverse().map((a) => ({
        name: `${short(c)} ${a}㎡`,
        values: Q.map((k) => { const v = val(c, a, k); return v ? +(v / 10000).toFixed(2) : null; })
      })));
      const best = list.flatMap((c) => Object.entries(c.areas).map(([a, d]) => ({ c, a, d, y: yoy(c, a, "2026Q4") }))).sort((x, y) => (y.y ?? -99) - (x.y ?? -99));
      const tiles = best.slice(0, 4).map(({ c, a, d, y }) => ({ label: `${short(c)} ${a}㎡`, value: eok(d.last.p), sub: `1년 ${pct(y)} · 최고 ${eok(d.max.p)}`, tone: tone(y) }));
      const qRows = list.flatMap((c) => Object.keys(c.areas).sort().reverse().map((a) => [
        `${c.name} ${a}㎡`, ...["2024Q4", "2025Q2", "2025Q4", "2026Q2", "2026Q4"].map((k) => (val(c, a, k) ? (val(c, a, k) / 10000).toFixed(2) : "-"))
      ]));
      return {
        id: byCity[city].id, cat: "realestate", date: `2026-12-0${2 - (ci > 0 ? 1 : 0)}`, real: true, tag: city,
        title: byCity[city].title,
        summary: `${city} ${byCity[city].gus} 대표 단지의 전용 84㎡·59㎡ 매매 실거래를 분기 평균으로 정리했습니다.`,
        key: (() => {
          const top = best[0], pricey = best.slice().sort((x, y) => y.d.last.p - x.d.last.p)[0];
          return [
            `${city} 84㎡ 지수는 1년 전보다 ${pct(cityYoY(city))} (대표 ${list.length}개 단지 평균)`,
            `1년 상승률 1위: ${short(top.c)} ${top.a}㎡ ${pct(top.y)}, 최근 ${eok(top.d.last.p)}`,
            `최근 거래가 가장 높은 곳: ${short(pricey.c)} ${pricey.a}㎡ ${eok(pricey.d.last.p)} (${pricey.d.last.date.slice(2).replace(/-/g, ".")})`
          ];
        })(),
        likes: 0, comments: 0,
        chart: {
          type: "line", title: `${city} 대표 단지 분기 평균 실거래가 (억원)`,
          labels: Q.map(qLabel), connect: true, dec: 2, suffix: "억",
          series, colors: palette,
          note: `출처: 국토교통부 실거래가(네이버페이 부동산) · 26.4Q는 10~11월 신고분 · ${RE.collected} 수집`
        },
        body: [
          { t: "stats", v: tiles },
          { t: "p", v: `${list.map((c) => `${c.name}(${c.gu} ${c.dong}, ${c.approve}년 입주, ${num(c.households)}세대)`).join(", ")}의 거래를 분기별로 평균 냈습니다.` },
          { t: "chart" },
          { t: "h", v: "분기 평균 거래가 (억원)" },
          { t: "table", head: ["단지·면적", "24.4Q", "25.2Q", "25.4Q", "26.2Q", "26.4Q"], rows: qRows, cls: "tbl-sm" },
          { t: "h", v: "최근 거래와 최고가" },
          { t: "table", head: ["단지", "위치", "면적", "25년 4Q 평균", "1년 변동", "최근 거래"], rows: complexRows(list), cls: "tbl-sm" },
          { t: "note", v: `${note84}. 분기 평균은 해당 분기에 신고된 거래의 단순 평균이며, 층·향에 따라 같은 단지라도 가격 차이가 큽니다.` }
        ],
        sources: reSrc
      };
    });

    const HQ = Q.filter((k) => k >= "2025Q1");
    const heat = {
      id: "re-heatmap", cat: "realestate", date: "2026-11-30", real: true, tag: "히트맵",
      title: "단지별 1년 상승률 히트맵: 어디가 먼저 달아올랐나",
      summary: "같은 분기의 1년 전 평균과 비교한 상승률을 색으로 표시했습니다. 색이 진할수록 많이 오른 구간입니다.",
      key: [
        "분당 재건축 기대 단지(시범현대·양지금호)가 2025년 2분기부터 가장 먼저 올랐습니다.",
        "2026년엔 수지·수정 신축급, 4분기엔 영통 동수원자이까지 상승이 번졌습니다.",
        "거래가 적은 분기는 한두 건에 숫자가 크게 흔들리니 색만 보고 단정하지 마세요."
      ],
      likes: 0, comments: 0,
      chart: {
        type: "heatmap", title: "전용 84㎡ 분기 평균가 전년 동기 대비 변동률 (%)",
        cols: HQ.map(qLabel),
        rows: C.filter((c) => c.areas["84"]).map((c) => [`${short(c)}`, HQ.map((k) => { const v = yoy(c, "84", k); return v == null ? null : +v.toFixed(1); })]),
        note: "빈칸(–): 해당 분기 또는 1년 전 같은 분기 거래 없음"
      },
      body: [
        { t: "p", v: "분당 재건축 기대 단지(시범현대·양지금호)가 2025년 2분기부터 먼저 달아올랐고, 수지·수정의 신축급 단지가 2026년에 뒤따랐습니다. 수원 영통 동수원자이는 2026년 4분기에 상승률이 크게 높아졌습니다." },
        { t: "chart" },
        { t: "hl", v: "온기가 '분당 → 수지·수정 → 영통·기흥' 순으로 번지는 모습이 보입니다. 다만 거래가 적은 분기는 한두 건으로 숫자가 크게 움직입니다." },
        { t: "note", v: "26.4Q는 10~11월 신고분까지만 반영되어 있습니다. 실거래 신고 기한(계약 후 30일)을 고려하면 12월 이후 값이 바뀔 수 있습니다." }
      ],
      sources: reSrc
    };
    return [overview, ...cityPosts, heat];
  }

  /* =========================================================
     금리·환율 글 만들기 (한국은행 ECOS · 네이버 환율)
     ========================================================= */
  const mLab = (k) => k.slice(2).replace("-", ".");
  const mapOf = (rows) => Object.fromEntries(rows);
  const ECOS_SRC = ["한국은행 경제통계시스템(ECOS)", "https://ecos.bok.or.kr/"];

  function macroPosts() {
    const M = window.EGO_MACRO;
    if (!M) return [];
    const color = catOf("macro").color;
    const us = mapOf(M.us), k3 = mapOf(M.kr3y), cpi = mapOf(M.cpi);
    const months = M.base.map((r) => r[0]);
    const cpiYoY = (k) => {
      const p = cpi[`${+k.slice(0, 4) - 1}${k.slice(4)}`];
      return cpi[k] && p ? +((cpi[k] / p - 1) * 100).toFixed(1) : null;
    };
    const lastBase = M.base.at(-1), lastUs = M.us.at(-1), lastK3 = M.kr3y.at(-1);
    const lastCpiK = M.cpi.at(-1)[0];
    const yStart = M.base.find((r) => r[0] === "2026-01")[1];
    const changes = [];
    M.base.forEach((r, i) => { if (i && r[1] !== M.base[i - 1][1]) changes.push(r.concat(M.base[i - 1][1])); });
    const gap = lastBase[1] - us[lastUs[0]];
    const src = [ECOS_SRC, ["ECOS 722Y001 한국은행 기준금리 · 902Y006 주요국 정책금리 · 721Y001 시장금리 · 901Y009 소비자물가", "https://ecos.bok.or.kr/#/SearchStat"]];

    const rate = {
      id: "mac-rate", cat: "macro", date: "2026-12-02", real: true, tag: "기준금리",
      title: `한국은행, 다시 올리기 시작했다: 기준금리 ${yStart.toFixed(2)}% → ${lastBase[1].toFixed(2)}%`,
      summary: `1년 넘게 2.50%에 머물던 기준금리가 2026년 하반기 들어 세 번 올라 ${lastBase[1].toFixed(2)}%가 됐습니다. 미국 정책금리, 국고채 3년물, 물가와 함께 한국은행 통계로 정리했습니다.`,
      key: [
        `기준금리 ${yStart.toFixed(2)}% → ${lastBase[1].toFixed(2)}%: 2026년 ${changes.filter(([k, v, p]) => k >= "2026-01" && v > p).map(([k]) => +k.slice(5) + "월").join("·")} 인상`,
        `미국 ${lastUs[1].toFixed(3)}%와의 금리차 ${(gap > 0 ? "+" : "") + gap.toFixed(3)}%p, 국고채 3년 ${lastK3[1].toFixed(2)}%`,
        `물가 상승률 ${pct(cpiYoY(lastCpiK))}(${mLab(lastCpiK)}), 시장금리가 기준금리보다 먼저 움직였습니다.`
      ],
      likes: 0, comments: 0,
      chart: {
        type: "line", title: "기준금리 · 미국 정책금리 · 국고채 3년 (월별, 연%)",
        labels: months.map(mLab),
        series: [
          { name: "한국 기준금리", values: M.base.map((r) => r[1]), width: 3.2 },
          { name: "미국 정책금리", values: months.map((k) => us[k] ?? null) },
          { name: "국고채 3년", values: months.map((k) => k3[k] ?? null), width: 1.8 }
        ],
        colors: [color, "#868e96", "#f59f00"], suffix: "%", dec: 2, maxLabels: 8,
        note: `출처: 한국은행 ECOS · ${M.updated} 수집 (미국은 ECOS 주요국 정책금리 기준)`
      },
      charts: [{
        type: "line", title: "소비자물가 상승률과 기준금리 (전년 동월 대비 %, 연%)",
        labels: months.filter((k) => k >= "2024-01" && k <= lastCpiK).map(mLab),
        series: [
          { name: "물가 상승률", values: months.filter((k) => k >= "2024-01" && k <= lastCpiK).map(cpiYoY) },
          { name: "기준금리", values: months.filter((k) => k >= "2024-01" && k <= lastCpiK).map((k) => mapOf(M.base)[k]) }
        ],
        colors: ["#e03131", color], suffix: "%", dec: 1, maxLabels: 8,
        note: "물가 상승률은 소비자물가지수(2020=100)로 행수가 계산 · 출처: 한국은행 ECOS"
      }],
      body: [
        { t: "stats", v: [
          { label: "한국 기준금리", value: lastBase[1].toFixed(2) + "%", sub: `${mLab(lastBase[0])} 기준 · 올해 ${pct((lastBase[1] - yStart) * 100, 0).replace("%", "bp")}`, tone: "up" },
          { label: "미국 정책금리", value: lastUs[1].toFixed(3) + "%", sub: `${mLab(lastUs[0])} 기준` },
          { label: "한미 금리차", value: (gap > 0 ? "+" : "") + gap.toFixed(3) + "%p", sub: gap < 0 ? "미국이 더 높음" : "한국이 더 높음", tone: tone(gap) },
          { label: "국고채 3년", value: lastK3[1].toFixed(2) + "%", sub: `${mLab(lastK3[0])} 월평균` },
          { label: "소비자물가 상승률", value: pct(cpiYoY(lastCpiK)), sub: `${mLab(lastCpiK)} 전년 동월 대비`, tone: "up" }
        ]},
        { t: "p", v: "한국은행 기준금리는 2024년 10월부터 2025년 5월까지 3.50%에서 2.50%로 내려온 뒤 1년 넘게 그대로였습니다. 2026년 7월부터 방향이 바뀌어 7월, 8월, 11월 세 차례 올랐습니다." },
        { t: "chart" },
        { t: "hl", v: "시장금리가 먼저 움직였습니다. 국고채 3년물은 2025년 5월 2.33%가 바닥이었고, 기준금리를 올리기 전인 2026년 5월 이미 3.68%까지 올라 있었습니다." },
        { t: "h", v: "기준금리 변경 이력 (월말 기준)" },
        { t: "table", cls: "tbl-sm", head: ["반영 월", "이전", "변경 후", "변화"], rows: changes.slice().reverse().map(([k, v, p]) => [mLab(k), p.toFixed(2) + "%", v.toFixed(2) + "%", (v > p ? "+" : "") + Math.round((v - p) * 100) + "bp"]) },
        { t: "h", v: "물가가 3%대로 올라온 시점" },
        { t: "p", v: "소비자물가 상승률은 2025년 내내 2% 안팎이었지만 2026년 5~6월 3%를 넘었습니다. 기준금리 인상은 그 직후인 7월에 시작됐습니다." },
        { t: "chart", i: 0 },
        { t: "note", v: "월별 값은 ECOS 월간 통계(월말 금리, 국고채는 월평균)입니다. 금리 결정일과 한 달 정도 차이가 날 수 있습니다. 금리차의 원인과 영향은 여러 요인이 겹치므로 그림만으로 인과를 단정할 수 없습니다." }
      ],
      sources: src
    };

    // 환율
    const d = M.fxD, last = d.at(-1);
    const hi = d.reduce((a, b) => (b[1] > a[1] ? b : a)), lo = d.reduce((a, b) => (b[1] < a[1] ? b : a));
    const avg = d.reduce((a, b) => a + b[1], 0) / d.length;
    const fxM = M.fxM;
    const fx = {
      id: "mac-fx", cat: "macro", date: "2026-12-02", real: true, tag: "원/달러",
      title: `원/달러 ${num(hi[1], 1)}원 → ${num(last[1], 1)}원: 반년 새 ${Math.abs((last[1] / hi[1] - 1) * 100).toFixed(1)}% 원화 강세`,
      summary: `6월 초 ${num(hi[1], 1)}원까지 올랐던 원/달러 환율이 하반기 빠르게 내려와 1,320원대에 머물고 있습니다. 최근 1년 일별 종가와 3년 월평균으로 봅니다.`,
      key: [
        `현재 ${num(last[1], 1)}원(${dateDot(last[0])}), 1년 최고 ${num(hi[1], 1)}원보다 ${pct((last[1] / hi[1] - 1) * 100)}`,
        `1년 전(${num(d[0][1], 1)}원)과 비교하면 ${pct((last[1] / d[0][1] - 1) * 100)}, 원화 가치가 올랐습니다.`,
        "수출 호황으로 달러 유입이 늘어난 시기와 원화 강세가 겹칩니다."
      ],
      likes: 0, comments: 0,
      chart: {
        type: "line", title: "원/달러 환율 최근 1년 (일별 종가, 원)",
        labels: d.map((r) => r[0].slice(2).replace(/-/g, ".")),
        series: [{ name: "원/달러", values: d.map((r) => r[1]) }],
        colors: [color], refs: [{ value: Math.round(avg), label: `1년 평균 ${num(avg, 0)}원`, color: "#868e96" }],
        suffix: "원", dec: 1, maxLabels: 6,
        note: `출처: 네이버페이 증권 환율(하나은행 고시 매매기준율 종가) · ${M.updated} 수집`
      },
      charts: [{
        type: "line", title: "원/달러 월평균 (2023.01~, 원)",
        labels: fxM.map((r) => mLab(r[0])),
        series: [{ name: "월평균", values: fxM.map((r) => r[1]) }],
        colors: ["#495057"], suffix: "원", dec: 1, maxLabels: 8,
        note: "출처: 한국은행 ECOS 731Y004 (원/달러 매매기준율 월평균)"
      }],
      body: [
        { t: "stats", v: [
          { label: "현재", value: num(last[1], 1) + "원", sub: dateDot(last[0]) + " 종가" },
          { label: "1년 최고", value: num(hi[1], 1) + "원", sub: dateDot(hi[0]) },
          { label: "1년 최저", value: num(lo[1], 1) + "원", sub: dateDot(lo[0]) },
          { label: "고점 대비", value: pct((last[1] / hi[1] - 1) * 100), tone: "down" },
          { label: "1년 전 대비", value: pct((last[1] / d[0][1] - 1) * 100), sub: dateDot(d[0][0]) + " " + num(d[0][1], 1) + "원", tone: tone(last[1] - d[0][1]) }
        ]},
        { t: "p", v: "환율 숫자가 내려가면 원화 가치가 올라간 것입니다. 2026년 상반기 1,500원대까지 올랐던 환율이 7월 이후 빠르게 내려왔습니다." },
        { t: "chart" },
        { t: "h", v: "3년 흐름으로 보면" },
        { t: "chart", i: 0 },
        { t: "list", v: [
          `월평균 기준 최고는 ${mLab(fxM.reduce((a, b) => (b[1] > a[1] ? b : a))[0])} ${num(Math.max(...fxM.map((r) => r[1])), 1)}원, 최근(${mLab(fxM.at(-1)[0])})은 ${num(fxM.at(-1)[1], 1)}원입니다.`,
          "같은 시기 한국은 수출이 월 1,000억 달러를 넘고(산업·기술 글 참고), 기준금리를 올리기 시작했습니다.",
          "미국 정책금리는 9월 3.875%로 다시 올라 한미 금리차는 여전히 미국이 높습니다."
        ]},
        { t: "hl", v: "수출 호황으로 달러가 많이 들어오는 시기와 원화 강세가 겹쳐 있습니다. 다만 환율은 글로벌 달러 흐름과 수급의 영향을 함께 받습니다." },
        { t: "note", v: "일별 값은 은행 고시 매매기준율 종가로, 장중 시세와 다를 수 있습니다." }
      ],
      sources: [["네이버페이 증권 — 미국 USD 환율", "https://m.stock.naver.com/marketindex/exchange/FX_USDKRW"], ECOS_SRC]
    };
    return [rate, fx];
  }

  /* =========================================================
     산업·기술 글 만들기 (통관 수출입 · 수출금액지수)
     ========================================================= */
  function industryPosts() {
    const M = window.EGO_MACRO;
    if (!M) return [];
    const color = catOf("industry").color;
    const all = M.idxAll, semi = mapOf(M.idxSemi), comp = mapOf(M.idxComp);
    const ks = all.map((r) => r[0]);
    const yoy = (m, k) => { const p = m[`${+k.slice(0, 4) - 1}${k.slice(4)}`]; return m[k] && p ? (m[k] / p - 1) * 100 : null; };
    const lastK = ks.at(-1);
    const allM = mapOf(all), exp = mapOf(M.exp), imp = mapOf(M.imp);
    const eok$ = (v) => v / 1e5; // 천달러 → 억달러
    const k26 = ks.filter((k) => k >= "2026-01");
    const sum26 = k26.reduce((a, k) => a + exp[k], 0);
    const bal26 = k26.reduce((a, k) => a + exp[k] - imp[k], 0);
    const src = [ECOS_SRC, ["ECOS 403Y001 수출금액지수(2020=100) · 901Y118 수출입 총괄(통관 기준)", "https://ecos.bok.or.kr/#/SearchStat"]];

    const semiPost = {
      id: "ind-semi", cat: "industry", date: "2026-12-01", real: true, tag: "반도체",
      title: `반도체 수출 금액, 2년 전의 ${(semi[lastK] / semi[`${+lastK.slice(0, 4) - 2}${lastK.slice(4)}`]).toFixed(1)}배: 수출금액지수 ${num(semi[lastK], 0)}`,
      summary: "한국은행 수출금액지수로 보면 반도체 수출 금액은 2020년의 6~7배 수준입니다. 2026년 들어서는 매달 전년 같은 달의 2배를 넘었습니다.",
      key: [
        `반도체 수출금액지수 ${num(semi[lastK], 0)}(${mLab(lastK)}): 2020년의 ${(semi[lastK] / 100).toFixed(1)}배, 전년 동월 대비 ${pct(yoy(semi, lastK), 0)}`,
        `2026년 1~${+lastK.slice(5)}월 중 ${k26.filter((k) => yoy(semi, k) >= 100).length}개월이 전년 같은 달의 2배 이상`,
        "반도체가 전체 수출을 끌어올리고 있지만, 지수는 금액 기준이라 가격 상승 효과가 큽니다."
      ],
      likes: 0, comments: 0,
      chart: {
        type: "line", title: "수출금액지수: 전체 · 반도체 · 컴퓨터 (2020=100, 월별)",
        labels: ks.map(mLab),
        series: [
          { name: "반도체", values: ks.map((k) => semi[k]), width: 3.4 },
          { name: "컴퓨터·주변기기", values: ks.map((k) => comp[k]) },
          { name: "전체 수출", values: ks.map((k) => allM[k]) }
        ],
        colors: [color, "#f59f00", "#868e96"], dec: 0, maxLabels: 8,
        note: `출처: 한국은행 ECOS 수출금액지수(달러 기준) · ${M.updated} 수집`
      },
      charts: [{
        type: "bars", title: "반도체 수출금액지수 전년 동월 대비 증가율 (2026년, %)",
        labels: k26.map((k) => +k.slice(5) + "월"),
        series: [{ name: "증가율", values: k26.map((k) => Math.round(yoy(semi, k))) }],
        posColor: color, suffix: "%", dec: 0,
        note: "행수 계산: (해당 월 지수 ÷ 전년 같은 달 지수 − 1)"
      }],
      body: [
        { t: "stats", v: [
          { label: `반도체 지수 (${mLab(lastK)})`, value: num(semi[lastK], 1), sub: `전년 동월 대비 ${pct(yoy(semi, lastK), 0)}`, tone: "up" },
          { label: "전체 수출 지수", value: num(allM[lastK], 1), sub: `전년 동월 대비 ${pct(yoy(allM, lastK), 0)}`, tone: "up" },
          { label: `${+lastK.slice(5)}월 수출액`, value: num(eok$(exp[lastK]), 0) + "억 달러", sub: `전년 동월 대비 ${pct(yoy(exp, lastK), 1)}`, tone: "up" },
          { label: `2026년 1~${+lastK.slice(5)}월 누적`, value: num(eok$(sum26), 0) + "억 달러", sub: "통관 기준 수출" }
        ]},
        { t: "p", v: "수출금액지수는 2020년 수출 금액을 100으로 놓은 값입니다. 전체 수출은 2.8배, 반도체는 6.9배가 됐습니다. 컴퓨터·주변기기(서버용 저장장치 등 포함)도 함께 뛰었습니다." },
        { t: "chart" },
        { t: "h", v: "2026년 달마다 얼마나 늘었나" },
        { t: "chart", i: 0 },
        { t: "hl", v: "반도체 지수가 뛴 시점과 전체 수출 지수가 뛴 시점이 거의 겹칩니다. 반도체가 전체 수출을 끌어올리는 모습이 숫자로 보입니다." },
        { t: "list", v: [
          "반도체 지수는 2024년 평균 140 안팎 → 2025년 말 250 → 2026년 9월 733으로 올랐습니다.",
          "지수는 금액(달러) 기준이라 가격 상승 효과가 크게 들어 있습니다. 물량 기준(수출물량지수)과는 다를 수 있습니다."
        ]},
        { t: "note", v: "산업통상부 월간 수출입동향의 품목별 증가율(관세청 통관 금액 기준)과는 집계 방식이 달라 숫자가 조금 다를 수 있습니다." }
      ],
      sources: src
    };

    const k25 = ks.filter((k) => k >= "2025-01");
    const trade = {
      id: "ind-trade", cat: "industry", date: "2026-11-30", real: true, tag: "수출입",
      title: `월 수출 1,000억 달러 시대: 2026년 1~${+lastK.slice(5)}월 무역흑자 ${num(eok$(bal26), 0)}억 달러`,
      summary: "2025년까지 월 500~600억 달러이던 수출이 2026년 6월부터 1,000억 달러를 넘나듭니다. 수입도 늘었지만 수출이 훨씬 빨리 늘어 흑자 폭이 커졌습니다.",
      key: [
        `${+lastK.slice(5)}월 수출 ${num(eok$(exp[lastK]), 0)}억 달러, 전년 동월 대비 ${pct(yoy(exp, lastK), 1)}`,
        `2026년 1~${+lastK.slice(5)}월 무역흑자 ${num(eok$(bal26), 0)}억 달러 (수출 누적 ${num(eok$(sum26), 0)}억 달러)`,
        "흑자로 달러가 많이 들어오면서 원화 강세 흐름과 맞물려 있습니다."
      ],
      likes: 0, comments: 0,
      chart: {
        type: "line", title: "월별 수출 · 수입 (억 달러, 통관 기준)",
        labels: ks.map(mLab),
        series: [
          { name: "수출", values: ks.map((k) => Math.round(eok$(exp[k]))) },
          { name: "수입", values: ks.map((k) => Math.round(eok$(imp[k]))) }
        ],
        colors: [color, "#adb5bd"], dec: 0, maxLabels: 8,
        note: `출처: 한국은행 ECOS 901Y118 수출입 총괄 · ${M.updated} 수집`
      },
      charts: [{
        type: "bars", title: "월별 무역수지 (2026년, 억 달러)",
        labels: k26.map((k) => +k.slice(5) + "월"),
        series: [{ name: "무역수지", values: k26.map((k) => Math.round(eok$(exp[k] - imp[k]))) }],
        posColor: "#e03131", negColor: "#1c7ed6", dec: 0,
        note: "수출액 − 수입액 (통관 기준)"
      }],
      body: [
        { t: "stats", v: [
          { label: `${+lastK.slice(5)}월 수출`, value: num(eok$(exp[lastK]), 0) + "억 달러", sub: `전년 동월 대비 ${pct(yoy(exp, lastK), 1)}`, tone: "up" },
          { label: `${+lastK.slice(5)}월 수입`, value: num(eok$(imp[lastK]), 0) + "억 달러", sub: `전년 동월 대비 ${pct(yoy(imp, lastK), 1)}`, tone: tone(yoy(imp, lastK)) },
          { label: `${+lastK.slice(5)}월 무역수지`, value: num(eok$(exp[lastK] - imp[lastK]), 0) + "억 달러", tone: "up" },
          { label: `1~${+lastK.slice(5)}월 무역수지`, value: num(eok$(bal26), 0) + "억 달러", sub: `수출 누적 ${num(eok$(sum26), 0)}억 달러` }
        ]},
        { t: "p", v: "수출이 늘어나는 속도가 수입보다 훨씬 빠릅니다. 2025년 평균 월 수출은 600억 달러 안팎이었는데, 2026년 9월에는 1,213억 달러로 두 배가 됐습니다." },
        { t: "chart" },
        { t: "h", v: "2026년 달마다 남긴 흑자" },
        { t: "chart", i: 0 },
        { t: "table", cls: "tbl-sm", head: ["월", "수출(억$)", "수입(억$)", "무역수지", "수출 증가율"], rows: k25.slice(-12).reverse().map((k) => [
          mLab(k), num(eok$(exp[k]), 0), num(eok$(imp[k]), 0), num(eok$(exp[k] - imp[k]), 0), pct(yoy(exp, k), 1)
        ]) },
        { t: "hl", v: "흑자가 커지면 달러가 많이 들어옵니다. 같은 시기 원/달러 환율이 내려간(원화 강세) 흐름과 함께 볼 만합니다." },
        { t: "note", v: "통관 기준 수출입 통계입니다. 국제수지 기준 상품수지와는 다릅니다." }
      ],
      sources: src
    };
    return [semiPost, trade];
  }

  /* =========================================================
     정치·정책 글 만들기 (국회 의안 통계 · 2027 예산안)
     ========================================================= */
  function politicsPosts() {
    const P = window.EGO_POLICY;
    if (!P) return [];
    const color = catOf("politics").color;
    const B = P.bills;
    const [, nowP, nowR, befP, befR] = B.byKind[0];
    const rr = (p, r) => +(r / p * 100).toFixed(1);
    const cm = B.byCommittee;
    const top10 = cm.slice(0, 10);

    const bills = {
      id: "pol-bills", cat: "politics", date: "2026-12-04", real: true, tag: "국회",
      title: `22대 국회 법률안 ${num(nowP)}건, 국회 문턱 넘은 건 ${rr(nowP, nowR)}%`,
      summary: `21대 국회 같은 기간보다 법안은 ${pct((nowP / befP - 1) * 100)} 더 많이 나왔지만, 반영률은 ${rr(befP, befR)}%에서 ${rr(nowP, nowR)}%로 낮아졌습니다. 국회 의안정보시스템 통계로 정리했습니다.`,
      key: [
        `22대 국회 법률안 ${num(nowP)}건, 21대 같은 기간보다 ${pct((nowP / befP - 1) * 100)}`,
        `반영률은 ${rr(befP, befR)}% → ${rr(nowP, nowR)}%로 하락 (의원 발의 ${rr(B.byKind[1][1], B.byKind[1][2]).toFixed(1)}%)`,
        `가장 많이 발의된 법은 ${B.top[0][0]}(${num(B.top[0][1])}건)`
      ],
      likes: 0, comments: 0,
      chart: {
        type: "bars", title: "발의 주체별 반영률: 22대 vs 21대 같은 기간 (%)",
        labels: B.byKind.map((r) => r[0]),
        series: [
          { name: "22대", values: B.byKind.map((r) => rr(r[1], r[2])) },
          { name: "21대 동기간", values: B.byKind.map((r) => rr(r[3], r[4])) }
        ],
        dec: 1, suffix: "%",
        note: `출처: 국회 의안정보시스템 '한눈에 보는 통계' · 기준일 ${B.asOf}`
      },
      charts: [{
        type: "bars", title: "법안이 많은 상위 10개 위원회의 반영률 (%)",
        labels: top10.map((r) => r[0].replace(/위$/, "")),
        series: [{ name: "반영률", values: top10.map((r) => rr(r[1], r[2])) }],
        posColor: color, suffix: "%", dec: 1,
        note: "개편 전 위원회(기획재정위·환경노동위·여성가족위) 실적은 후속 위원회에 합산"
      }],
      body: [
        { t: "stats", v: [
          { label: "22대 법률안 제안", value: num(nowP) + "건", sub: `21대 동기간 ${num(befP)}건 (${pct((nowP / befP - 1) * 100)})`, tone: "up" },
          { label: "반영", value: num(nowR) + "건", sub: `21대 동기간 ${num(befR)}건` },
          { label: "반영률", value: rr(nowP, nowR) + "%", sub: `21대 동기간 ${rr(befP, befR)}%`, tone: "down" },
          { label: "의원 발의 비중", value: rr(nowP, B.byKind[1][1]) + "%", sub: `${num(B.byKind[1][1])}건` }
        ]},
        { t: "p", v: "'반영'은 법안이 원안·수정안으로 가결됐거나, 위원회 대안에 내용이 흡수(대안반영)된 경우를 말합니다. 반영률은 제안된 법안 중 반영된 비율입니다." },
        { t: "chart" },
        { t: "hl", v: `의원 발의 법안의 반영률은 ${rr(B.byKind[1][1], B.byKind[1][2])}%로 21대 같은 기간(${rr(B.byKind[1][3], B.byKind[1][4])}%)보다 ${(rr(B.byKind[1][3], B.byKind[1][4]) - rr(B.byKind[1][1], B.byKind[1][2])).toFixed(1)}%p 낮습니다. 정부 제출 법안도 ${rr(B.byKind[3][3], B.byKind[3][4])}%에서 ${rr(B.byKind[3][1], B.byKind[3][2])}%로 낮아졌습니다.` },
        { t: "h", v: "위원회별로 보면" },
        { t: "chart", i: 0 },
        { t: "table", cls: "tbl-sm", head: ["위원회", "제안", "반영", "반영률"], rows: cm.map((r) => [r[0], num(r[1]), num(r[2]), rr(r[1], r[2]) + "%"]) },
        { t: "h", v: "가장 많이 발의된 법률 Top 5" },
        { t: "table", cls: "tbl-sm", head: ["순위", "법률안", "제안 건수"], rows: B.top.map((r, i) => [String(i + 1), r[0], num(r[1]) + "건"]) },
        { t: "p", v: `세금 감면을 다루는 조세특례제한법 개정안이 ${num(B.top[0][1])}건으로 압도적으로 많습니다. 같은 법을 고치는 법안은 대개 위원회에서 하나의 대안으로 묶여 처리됩니다. 12월 2일 예산 부수 법안이 함께 처리되면서 재경위 반영 건수가 크게 늘었습니다.` },
        { t: "list", v: ["특정 정당·의원에 대한 평가는 다루지 않습니다.", "위원회 합계는 소관 위원회가 정해지지 않은 법안 등이 빠져 전체와 다릅니다."] }
      ],
      sources: [["국회 의안정보시스템 — 한눈에 보는 통계", "https://likms.assembly.go.kr/bill/bi/stats/visual/visualMstPage.do"]]
    };

    const G = P.budget;
    const PS = G.passed;
    const sec = G.sectors;
    const shortName = { "보건·복지·고용": "복지", "일반·지방행정": "행정", "교육": "교육", "국방": "국방", "산업·중기·에너지": "산업", "R&D": "R&D", "농림·수산·식품": "농림", "SOC": "SOC", "공공질서·안전": "안전", "환경": "환경", "문화·체육·관광": "문화", "외교·통일": "외교" };
    const g = (r) => +((r[2] / r[1] - 1) * 100).toFixed(1);
    const top4 = sec.slice(0, 4);
    const rest = sec.slice(4).reduce((a, r) => a + r[2], 0);
    const byGrowth = sec.slice().sort((a, b) => g(b) - g(a));
    const budget = {
      id: "pol-budget", cat: "politics", date: "2026-12-04", real: true, tag: "예산",
      title: `2027년 예산 ${PS.total}조 국회 통과: 어디에 얼마나 늘렸나`,
      summary: `국회가 12월 2일 2027년 예산을 총지출 ${PS.total}조 원으로 확정했습니다. 정부안보다 ${PS.net}조 원 늘었고, 올해보다 ${PS.growth}% 많습니다. 12개 분야별 금액과 증가율도 정리했습니다.`,
      key: [
        `12월 2일 국회 통과: 총지출 ${PS.total}조 원(+${PS.growth}%), 정부안보다 ${PS.net}조 순증`,
        `증가율 1위 산업·중기·에너지(${pct(g(sec[4]))}), 금액 1위 보건·복지·고용(${sec[0][2]}조)`,
        "미래대응기금 법도 함께 통과, 정부가 국회 동의 없이 바꿀 수 있는 범위는 30% → 20%로 축소"
      ],
      likes: 0, comments: 0,
      chart: {
        type: "donut", title: "2027년 예산 분야별 배분 (조 원, 정부안 기준)",
        items: [...top4.map((r) => [r[0], r[2]]), ["나머지 8개 분야", +rest.toFixed(1)]], unit: "조",
        note: "분야별 금액 합계는 분야 간 중복 때문에 총지출과 다릅니다."
      },
      charts: [{
        type: "bars", title: "분야별 증가율 (2026 본예산 → 2027 정부안, %)",
        labels: byGrowth.map((r) => shortName[r[0]] || r[0]),
        series: [{ name: "증가율", values: byGrowth.map(g) }],
        posColor: color, suffix: "%", dec: 1,
        note: "행수 계산: 보도된 분야별 금액(조 원, 소수점 첫째 자리)으로 계산"
      }],
      body: [
        { t: "stats", v: [
          { label: "총지출 (국회 확정)", value: PS.total + "조", sub: `2026년 ${G.total.y2026}조 대비 +${PS.growth}%`, tone: "up" },
          { label: "국회 심사 결과", value: `+${PS.net}조`, sub: `정부안 ${G.total.y2027}조에서 ${PS.cut}조 감액, ${PS.add}조 증액`, tone: "up" },
          { label: "총수입", value: G.revenue + "조", sub: `국세 ${G.taxRevenue.y2027}조 (2026년 ${G.taxRevenue.y2026}조)` },
          { label: "관리재정수지", value: G.balance.y2027 + "조", sub: `2026년 ${G.balance.y2026}조` },
          { label: "국가채무", value: num(G.debt.y2027, 1) + "조", sub: `GDP 대비 ${G.debt.ratio2026}% → ${G.debt.ratio2027}%` },
          { label: "미래대응기금", value: G.futureFund + "조", sub: "정부안 기준 · 관련 법 통과" }
        ]},
        { t: "p", v: `국회는 12월 2일 밤 본회의에서 2027년 예산을 재석 ${PS.vote[0]}명 중 찬성 ${PS.vote[1]}명(반대 ${PS.vote[2]}명, 기권 ${PS.vote[3]}명)으로 의결했습니다. 법정 처리 시한(12월 2일)을 지켰고, 정부안보다 총액이 늘어난 것은 5년 만입니다.` },
        { t: "p", v: "반도체 호황으로 세금이 크게 늘어 국세수입이 1년 새 약 194조 원 많아지는 것으로 잡혔습니다. 지출도 역대 최대 폭으로 늘었지만, 관리재정수지 적자는 오히려 크게 줄어듭니다." },
        { t: "chart" },
        { t: "h", v: "어디가 가장 많이 늘었나" },
        { t: "chart", i: 0 },
        { t: "table", cls: "tbl-sm", head: ["분야", "2026 본예산", "2027 정부안", "증감", "증가율"], rows: sec.map((r) => [r[0], r[1].toFixed(1) + "조", r[2].toFixed(1) + "조", "+" + (r[2] - r[1]).toFixed(1) + "조", pct(g(r))]) },
        { t: "hl", v: `증가율 1위는 산업·중소기업·에너지(${pct(g(sec[4]))}), 2위는 일반·지방행정(${pct(g(sec[1]))})입니다. 금액으로는 보건·복지·고용이 ${sec[0][2]}조 원으로 전체의 3분의 1을 넘습니다.` },
        { t: "h", v: "국회 심사에서 바뀐 점" },
        { t: "p", v: "심사 과정에서 추가 세수를 어디에 쓸지를 두고 여야 입장이 달랐습니다. 더불어민주당은 162조 원 규모의 미래대응기금 신설을, 국민의힘은 국채 상환 우선을 주장했습니다. 최종적으로 미래대응기금 관련 법이 함께 통과됐고, 정부가 국회 동의 없이 기금 운용을 바꿀 수 있는 범위는 30%에서 20%로 줄었습니다." },
        { t: "list", v: [`정부안 ${G.total.y2027}조 → ${PS.cut}조 감액, ${PS.add}조 증액 → 확정 ${PS.total}조`, "정부는 12월 8일 국무회의에서 배정 계획을 확정하고 2027년 1월 1일부터 집행할 예정입니다."] },
        { t: "note", v: "총지출은 국회 확정치입니다. 분야별 금액과 증가율, 총수입·재정수지·국가채무는 9월 3일 정부안 기준이며, 분야별 확정치는 정부 발표 후 다시 반영해야 합니다." }
      ],
      sources: [
        ["821조 슈퍼예산…세수 194조 늘어도 나랏빚 106조↑ (서울경제, 2026.09.01)", "https://www.sedaily.com/article/20085691"],
        ["820조 9천억원, 내년 돈의 강물 어디로 흐르나 (조달경제신문, 2026.09.04)", "https://www.jodaleconomy.com/news/articleView.html?idxno=3104"],
        ["2027년도 예산안 시정연설 (대한민국 정책브리핑, 2026.11.03)", "https://www.korea.kr/multi/visualNewsView.do?newsId=148974831"],
        ["국회, 2027년도 예산안 부처별 심사 착수 (경북매일, 2026.11.08)", "https://www.kbmaeil.com/article/20261108500005"],
        ["역대 최대 825조 예산 국회 통과…정부안보다 4.1조 순증 (2026.12.03)", "https://m.news.nate.com/view/20261203n03287"],
        ["2027년도 예산안 국회 통과...총지출 825조원 넘어 전년보다 13.3%↑ (시사뉴스)", "https://www.sisa-news.com/news/article.html?no=280527"]
      ]
    };
    return [bills, budget];
  }

  /* ---------- 전체 글 목록 ---------- */
  const ALL = [...window.EGO_POSTS, ...realEstatePosts(), ...stockPosts(), ...macroPosts(), ...industryPosts(), ...politicsPosts()];

  /* ---------- 상태 (공감만 저장) ---------- */
  const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
  const state = { liked: saved.liked || {}, search: "" };
  const persist = () => localStorage.setItem(STORE, JSON.stringify({ liked: state.liked }));
  const byId = (id) => ALL.find((p) => p.id === id);
  const sorted = (list) => list.slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.date.localeCompare(a.date) || (b.real ? 1 : 0) - (a.real ? 1 : 0));

  /* ---------- 공통 UI ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const view = $("#view");

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  function renderTicker() {
    const P = window.EGO_PRICES;
    if (!P) return;
    const items = Object.values(P.items).map((it) => {
      const r = it.rows, last = r.at(-1)[4], prev = r.at(-2)[4], ch = (last / prev - 1) * 100;
      return `<span class="tk"><b>${esc(it.name)}</b> ${num(last)} <em class="${ch >= 0 ? "up" : "down"}">${ch >= 0 ? "▲" : "▼"} ${Math.abs(ch).toFixed(2)}%</em></span>`;
    }).join("");
    $("#tickerTrack").innerHTML = items + items + `<span class="tk sample">네이버페이 증권 · ${esc(P.updated)} 기준</span>`;
  }

  function renderChrome(activeCat) {
    const count = (id) => (id === "all" ? ALL.length : ALL.filter((p) => p.cat === id).length);
    $("#catBar").innerHTML = CATS.map((c) => `
      <a href="#/cat/${c.id}" role="tab" class="cat-btn ${c.id === activeCat ? "active" : ""}" style="--c:${c.color}" aria-selected="${c.id === activeCat}">
        <span class="cat-ic">${c.icon}</span>${esc(c.name)}<span class="cat-n">${count(c.id)}</span>
      </a>`).join("");
    $("#sideCatList").innerHTML = CATS.map((c) => `
      <li><a href="#/cat/${c.id}" class="${c.id === activeCat ? "on" : ""}"><i style="background:${c.color}"></i>${esc(c.name)}<span>(${count(c.id)})</span></a></li>`).join("");
    $("#statPosts").textContent = ALL.length;
    $("#statCats").textContent = CATS.length - 1;
    $("#statReal").textContent = ALL.filter((p) => p.real).length;
  }

  function card(p, i) {
    const c = catOf(p.cat);
    return `
      <article class="post-card" style="--c:${c.color};--i:${i}">
        <a href="#/post/${p.id}" class="thumb">${Charts.html(p.chart, c.color, { mini: true })}
          ${p.real ? `<span class="wm real">실데이터</span>` : p.sample ? `<span class="wm">예시</span>` : ""}
        </a>
        <div class="pc-body">
          <div class="pc-meta"><span class="pc-cat" style="color:${c.color}">${esc(c.name)}</span>${p.tag ? `<span class="pc-tag">${esc(p.tag)}</span>` : ""}</div>
          <a href="#/post/${p.id}" class="pc-title">${esc(p.title)} <span class="cm">[${p.comments}]</span></a>
          ${p.key ? `<ol class="pc-key">${p.key.map((k) => `<li>${esc(k)}</li>`).join("")}</ol>` : `<p class="pc-sum">${esc(p.summary)}</p>`}
          <div class="pc-foot"><span>${dateDot(p.date)}</span><span>♡ ${p.likes + (state.liked[p.id] ? 1 : 0)}</span></div>
        </div>
      </article>`;
  }

  /* ---------- 목록 화면 ---------- */
  function listView(catId) {
    const c = catOf(catId);
    let posts = ALL.filter((p) => catId === "all" || p.cat === catId);
    if (state.search) {
      const q = state.search.toLowerCase();
      posts = posts.filter((p) => (p.title + p.summary + (p.key || []).join(" ") + (p.tag || "")).toLowerCase().includes(q));
    }
    posts = sorted(posts);
    const feat = posts[0];
    const fc = feat ? catOf(feat.cat).color : c.color;

    const hero = feat ? `
      <section class="hero card" style="--c:${fc}">
        <div class="hero-text">
          <p class="hero-kicker"><span class="cat-ic sm" style="background:${c.color}">${c.icon}</span>${esc(c.name)} ${catId === "all" ? "· 오늘의 정리" : ""}</p>
          <h1>${catId === "all" ? "흐름을 한 장의 그림으로" : esc(c.name) + " 한눈에 보기"}</h1>
          <p class="hero-desc">${esc(CAT_DESC[catId] || "")}</p>
          <a href="#/post/${feat.id}" class="hero-feat">
            <span class="hf-label">대표 글</span>
            <b>${esc(feat.title)}</b>
          </a>
        </div>
        <div class="hero-visual">${Charts.html(feat.chart, fc)}
          <button class="replay" data-replay title="애니메이션 다시 보기">↻ 다시 재생</button>
        </div>
      </section>` : "";

    view.innerHTML = `
      ${hero}
      <div class="list-head">
        <h2>${esc(c.name)} <span>${posts.length}개의 글</span></h2>
        ${state.search ? `<button class="chip" data-clear-search>“${esc(state.search)}” 검색 지우기 ✕</button>` : ""}
      </div>
      ${posts.length ? `<div class="grid">${posts.map(card).join("")}</div>` : `<div class="empty card">이 주제에는 아직 글이 없습니다.</div>`}
    `;
    Charts.play(view);
  }

  /* ---------- 상세 화면 ---------- */
  function figure(spec, color, sample) {
    return `<figure class="fig">
      <figcaption>${esc(spec.title)}</figcaption>
      ${Charts.html(spec, color)}
      <div class="fig-foot"><span>${esc(spec.note || (sample ? "※ 예시 데이터" : ""))}</span><button class="replay inline" data-replay>↻ 다시 재생</button></div>
    </figure>`;
  }

  function block(b, p, color) {
    switch (b.t) {
      case "p": return `<p>${esc(b.v)}</p>`;
      case "h": return `<h3>${esc(b.v)}</h3>`;
      case "hl": return `<p class="hl"><mark>${esc(b.v)}</mark></p>`;
      case "note": return `<p class="note">${esc(b.v)}</p>`;
      case "list": return `<ul class="pts">${b.v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
      case "chart": return figure(b.i == null ? p.chart : p.charts[b.i], color, p.sample);
      case "stats": return `<div class="stats">${b.v.map((s, i) => `
          <div class="stat ${s.tone || ""} ${s.small ? "small" : ""}" style="--i:${i}"><span>${esc(s.label)}</span><b>${esc(s.value)}</b>${s.sub ? `<small>${esc(s.sub)}</small>` : ""}</div>`).join("")}</div>`;
      case "quotes": return `<div class="quotes">${b.v.map((q, i) => `<blockquote style="--i:${i}"><cite>${esc(q.who)}</cite>${esc(q.text)}</blockquote>`).join("")}</div>`;
      case "pm": return `<div class="pm"><div class="plus"><h4>긍정 요인</h4><ul>${b.plus.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="minus"><h4>부담 요인</h4><ul>${b.minus.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></div>`;
      case "table": return `<div class="tbl-wrap"><table class="tbl ${b.cls || ""}"><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${
        b.rows.map((r) => {
          const badge = r.length > b.head.length ? r[r.length - 1] : null;
          const cells = r.slice(0, b.head.length);
          return `<tr class="${badge ? "top" : ""}">${cells.map((x, i) => {
            const t = String(x);
            const cls = /^\+\d/.test(t) ? "up" : /^-\d/.test(t) ? "down" : "";
            return `<td class="${cls}">${i === cells.length - 1 && badge ? `<span class="best">${esc(badge)}</span>` : ""}${esc(x)}</td>`;
          }).join("")}</tr>`;
        }).join("")}</tbody></table></div>`;
    }
    return "";
  }

  function postView(id) {
    const p = byId(id);
    if (!p) {
      view.innerHTML = `<div class="empty card"><h2>글을 찾을 수 없습니다</h2><a href="#/" class="btn">홈으로</a></div>`;
      return;
    }
    const c = catOf(p.cat);
    const liked = !!state.liked[p.id];
    const sameCat = sorted(ALL.filter((x) => x.cat === p.cat && x.id !== p.id)).slice(0, 3);
    const src = (p.sources || []).map((s) => (Array.isArray(s) ? `<li><a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])} ↗</a></li>` : `<li>${esc(s)}</li>`)).join("");
    view.innerHTML = `
      <article class="post card" style="--c:${c.color}">
        <header class="post-head">
          <a href="#/cat/${c.id}" class="post-cat" style="color:${c.color}">${esc(c.name)}</a>${p.real ? `<span class="pc-tag real">실데이터</span>` : p.sample ? `<span class="pc-tag">예시 데이터</span>` : ""}
          <h1>${esc(p.title)}</h1>
          <div class="post-meta"><span class="mini-avatar">행</span> 행수의 인사이트 · ${dateDot(p.date)}</div>
        </header>
        <div class="post-body">
          ${p.key ? `<section class="keybox"><h4>핵심 3줄 요약</h4><ol>${p.key.map((k, i) => `<li style="--i:${i}">${esc(k)}</li>`).join("")}</ol></section>` : ""}
          ${p.body.map((b) => block(b, p, c.color)).join("")}
          ${src ? `<div class="sources"><b>출처·참고</b><ul>${src}</ul></div>` : ""}
        </div>
        <div class="post-bar">
          <button class="like ${liked ? "on" : ""}" data-like="${p.id}"><span class="heart">${liked ? "♥" : "♡"}</span> 공감 <b>${p.likes + (liked ? 1 : 0)}</b></button>
          <span class="cmt">💬 댓글 <b>${p.comments}</b></span>
          <button class="share" data-share>공유</button>
        </div>
      </article>
      ${sameCat.length ? `<div class="list-head"><h2>‘${esc(c.name)}’ 다른 글</h2></div><div class="grid">${sameCat.map(card).join("")}</div>` : ""}
    `;
    Charts.play(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- 라우터 ---------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [a, b] = h.split("/");
    let active = "all";
    if (a === "post") { const p = byId(b); active = p ? p.cat : "all"; postView(b); }
    else { active = a === "cat" && b ? b : "all"; listView(active); }
    renderChrome(active);
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-replay]");
    if (r) { const ch = r.parentElement.querySelector(".chart") || r.closest("figure").querySelector(".chart"); Charts.replay(ch); return; }
    const like = e.target.closest("[data-like]");
    if (like) {
      const id = like.dataset.like;
      state.liked[id] = !state.liked[id];
      persist();
      const p = byId(id);
      like.classList.toggle("on", state.liked[id]);
      like.querySelector(".heart").textContent = state.liked[id] ? "♥" : "♡";
      like.querySelector("b").textContent = p.likes + (state.liked[id] ? 1 : 0);
      like.classList.remove("pop"); void like.offsetWidth; like.classList.add("pop");
      return;
    }
    if (e.target.closest("[data-share]")) {
      navigator.clipboard?.writeText(location.href).then(() => toast("링크를 복사했습니다."), () => toast(location.href));
      return;
    }
    if (e.target.closest("[data-clear-search]")) { state.search = ""; $("#searchInput").value = ""; route(); return; }
    if (e.target.closest(".btn-neighbor")) toast("이웃추가 기능은 블로그 연동 후 사용할 수 있습니다.");
  });

  let st;
  $("#searchInput").addEventListener("input", (e) => {
    clearTimeout(st);
    st = setTimeout(() => {
      state.search = e.target.value.trim();
      if (!/^#\/(cat\/.*)?$/.test(location.hash) && location.hash) location.hash = "#/";
      else route();
    }, 200);
  });

  window.addEventListener("hashchange", route);
  renderTicker();
  route();
})();
