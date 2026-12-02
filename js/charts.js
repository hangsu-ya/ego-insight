/* =========================================================
   EGO 인사이트 — 모션 그래픽 차트 (의존성 없음, 순수 SVG)
   Charts.html(spec, color, {mini}) → SVG 문자열
   Charts.play(rootEl)             → 화면에 들어올 때 애니메이션 시작
   ========================================================= */
(function () {
  const W = 600, H = 300;
  const PAD = { l: 48, r: 24, t: 28, b: 40 };

  /* ---------- 유틸 ---------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n, d = 0) => Number(n).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });

  function hexToRgb(h) {
    const n = parseInt(h.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(hex, t, to = "#ffffff") {
    const a = hexToRgb(hex), b = hexToRgb(to);
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  const palette = (c) => [c, "#f59f00", "#868e96", mix(c, 0.55)];

  function niceRange(min, max) {
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const step = Math.pow(10, Math.floor(Math.log10(span / 4)));
    const err = (span / 4) / step;
    const s = step * (err >= 5 ? 10 : err >= 2 ? 5 : err >= 1.5 ? 2 : 1);
    return { min: Math.floor(min / s) * s, max: Math.ceil(max / s) * s, step: s };
  }

  function grid(r, y, labelFn) {
    let out = "";
    for (let v = r.min; v <= r.max + 1e-9; v += r.step) {
      const yy = y(v);
      out += `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${yy}" y2="${yy}"/>`;
      out += `<text class="lbl axis" x="${PAD.l - 8}" y="${yy + 4}" text-anchor="end">${labelFn(v)}</text>`;
    }
    return out;
  }

  function legend(names, colors) {
    let x = PAD.l;
    return names.map((n, i) => {
      const g = `<g class="lbl legend" transform="translate(${x},12)"><rect width="10" height="10" rx="2" fill="${colors[i]}"/><text x="15" y="9">${esc(n)}</text></g>`;
      x += 26 + n.length * 12;
      return g;
    }).join("");
  }

  const svg = (inner, cls = "") =>
    `<svg class="ego-chart ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img">${inner}</svg>`;

  /* ---------- 1. 라인 (실데이터: 결측값·다수 포인트·기준선 지원) ---------- */
  function line(spec, color) {
    const cols = spec.colors || palette(color);
    const refs = spec.refs || [];
    const all = spec.series.flatMap((s) => s.values).filter((v) => v != null).concat(refs.map((r) => r.value));
    const r = niceRange(Math.min(...all), Math.max(...all));
    const n = spec.labels.length;
    const dec = spec.dec ?? (r.step < 1 ? 1 : 0);
    const many = n > 30;
    const x = (i) => PAD.l + (i * (W - PAD.l - PAD.r)) / (n - 1);
    const y = (v) => PAD.t + ((r.max - v) / (r.max - r.min)) * (H - PAD.t - PAD.b);
    let out = grid(r, y, (v) => fmt(v, r.step < 1 ? 1 : 0));
    const every = Math.max(1, Math.ceil(n / (spec.maxLabels || 7)));
    spec.labels.forEach((l, i) => {
      if (i % every && i !== n - 1) return;
      if (i !== n - 1 && n - 1 - i < every * 0.6) return;
      out += `<text class="lbl axis" x="${x(i)}" y="${H - PAD.b + 18}" text-anchor="middle">${esc(l)}</text>`;
    });
    (spec.events || []).forEach((e, k) => {
      const xx = x(e.i);
      out += `<g class="evt" style="--d:${1400 + k * 250}ms"><line x1="${xx}" x2="${xx}" y1="${PAD.t}" y2="${H - PAD.b}"/><text class="lbl" x="${xx + 5}" y="${PAD.t + 12}">${esc(e.text)}</text></g>`;
    });
    refs.forEach((rf, k) => {
      const yy = y(rf.value);
      out += `<g class="evt ref" style="--d:${1500 + k * 200}ms"><line x1="${PAD.l}" x2="${W - PAD.r}" y1="${yy}" y2="${yy}" stroke="${rf.color || "#e03131"}"/><text class="lbl ref-t" x="${PAD.l + 6}" y="${yy - 6}" fill="${rf.color || "#e03131"}">${esc(rf.label)}</text></g>`;
    });
    const ends = [];
    spec.series.forEach((s, si) => {
      const c = cols[si % cols.length];
      const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(v), v, i]));
      let d = "", pen = false;
      pts.forEach((p) => {
        if (!p) { if (!spec.connect) pen = false; return; }
        d += (pen ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1) + " ";
        pen = true;
      });
      const valid = pts.filter(Boolean);
      if (spec.series.length === 1 && valid.length) {
        const area = d + `L ${valid.at(-1)[0]} ${H - PAD.b} L ${valid[0][0]} ${H - PAD.b} Z`;
        out += `<defs><linearGradient id="g-${color.slice(1)}-${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>`;
        out += `<path class="area" d="${area}" fill="url(#g-${color.slice(1)}-${si})"/>`;
      }
      const sw = s.width || (many ? 2.2 : 3);
      out += `<path class="draw" pathLength="1" d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" ${s.dash ? 'stroke-dasharray="1"' : ""} stroke-linejoin="round" stroke-linecap="round" style="--d:${si * 300}ms;${s.dash ? "opacity:.75" : ""}"/>`;
      if (!many) {
        valid.forEach((p) => {
          out += `<circle class="pop" cx="${p[0]}" cy="${p[1]}" r="${p[3] === n - 1 ? 5.5 : 3.2}" fill="#fff" stroke="${c}" stroke-width="2.4" style="--d:${300 + (p[3] / (n - 1)) * 1200 + si * 300}ms"/>`;
        });
      } else if (valid.length) {
        const lp = valid.at(-1);
        out += `<circle class="pop" cx="${lp[0]}" cy="${lp[1]}" r="5" fill="#fff" stroke="${c}" stroke-width="2.6" style="--d:1700ms"/>`;
      }
      if (valid.length && !s.noLabel) { const lp = valid.at(-1); ends.push({ x: lp[0] - 6, y: lp[1] - 12, c, v: lp[2] }); }
    });
    // 끝값 라벨이 겹치지 않도록 위아래로 밀어냄
    ends.sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 18) ends[k].y = ends[k - 1].y + 18;
    ends.forEach((e) => (out += `<text class="lbl val" x="${e.x}" y="${e.y}" text-anchor="end" fill="${e.c}" data-count="${e.v}" data-dec="${dec}" data-suffix="${spec.suffix || ""}">0</text>`));
    if (spec.series.length > 1) out += legend(spec.series.map((s) => s.name), cols);
    return svg(out);
  }

  /* ---------- 2. 막대 ---------- */
  function bars(spec, color) {
    const cols = palette(color);
    const all = spec.series.flatMap((s) => s.values).concat(0);
    const r = niceRange(Math.min(...all), Math.max(...all));
    const n = spec.labels.length, m = spec.series.length;
    const band = (W - PAD.l - PAD.r) / n;
    const bw = Math.min(42, (band * 0.7) / m);
    const y = (v) => PAD.t + ((r.max - v) / (r.max - r.min)) * (H - PAD.t - PAD.b);
    let out = grid(r, y, (v) => fmt(v, r.step < 1 ? 1 : 0));
    out += `<line class="base" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(0)}" y2="${y(0)}"/>`;
    spec.labels.forEach((l, i) => {
      const cx = PAD.l + band * i + band / 2;
      out += `<text class="lbl axis" x="${cx}" y="${H - PAD.b + 18}" text-anchor="middle">${esc(l)}</text>`;
      spec.series.forEach((s, si) => {
        const v = s.values[i];
        if (v === 0 && m > 1) return;
        const bx = cx - (bw * m) / 2 + si * bw + 2;
        const top = Math.min(y(v), y(0)), h = Math.abs(y(v) - y(0));
        const neg = v < 0;
        const c = m === 1 ? (neg ? (spec.negColor || "#1c7ed6") : (spec.posColor || cols[0])) : cols[si];
        out += `<rect class="grow ${neg ? "neg" : ""}" x="${bx}" y="${top}" width="${bw - 4}" height="${Math.max(h, 1)}" rx="4" fill="${c}" style="--d:${i * 110 + si * 60}ms"/>`;
        out += `<text class="lbl val sm" x="${bx + (bw - 4) / 2}" y="${neg ? top + h + 14 : top - 6}" text-anchor="middle" fill="${c}" data-count="${v}" data-dec="${spec.dec ?? (Number.isInteger(v) ? 0 : 1)}" data-suffix="${spec.suffix || ""}" style="--d:${i * 110 + 500}ms">0</text>`;
      });
    });
    if (m > 1) out += legend(spec.series.map((s) => s.name), cols);
    return svg(out);
  }

  /* ---------- 3. 캔들 ---------- */
  function candles(spec) {
    const data = spec.data;
    const r = niceRange(Math.min(...data.map((d) => d[2])), Math.max(...data.map((d) => d[1])));
    const n = data.length;
    const band = (W - PAD.l - PAD.r) / n;
    const y = (v) => PAD.t + ((r.max - v) / (r.max - r.min)) * (H - PAD.t - PAD.b);
    let out = grid(r, y, (v) => fmt(v));
    // 5일 이동평균
    const ma = data.map((_, i) => (i < 4 ? null : data.slice(i - 4, i + 1).reduce((a, d) => a + d[3], 0) / 5));
    data.forEach(([o, h, l, c], i) => {
      const cx = PAD.l + band * i + band / 2;
      const up = c >= o;
      const col = up ? "#e03131" : "#1c7ed6";
      out += `<g class="candle" style="--d:${i * 70}ms"><line x1="${cx}" x2="${cx}" y1="${y(h)}" y2="${y(l)}" stroke="${col}" stroke-width="1.6"/><rect x="${cx - band * 0.32}" y="${y(Math.max(o, c))}" width="${band * 0.64}" height="${Math.max(2, Math.abs(y(o) - y(c)))}" rx="1.5" fill="${up ? col : col}" fill-opacity="${up ? 1 : 0.9}"/></g>`;
    });
    const md = ma.map((v, i) => (v == null ? null : [PAD.l + band * i + band / 2, y(v)])).filter(Boolean)
      .map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    out += `<path class="draw" pathLength="1" d="${md}" fill="none" stroke="#f59f00" stroke-width="2.4" style="--d:1500ms"/>`;
    out += legend(["상승", "하락", "5일 평균"], ["#e03131", "#1c7ed6", "#f59f00"]);
    const last = data[n - 1][3];
    out += `<text class="lbl val" x="${W - PAD.r}" y="${y(last) - 14}" text-anchor="end" fill="#e03131" data-count="${last}" style="--d:1500ms">0</text>`;
    return svg(out);
  }

  /* ---------- 4. 도넛 ---------- */
  function donut(spec, color) {
    const total = spec.items.reduce((a, it) => a + it[1], 0);
    const R = 92, C = 2 * Math.PI * R, cx = 170, cy = 152;
    const shades = spec.items.map((_, i) => (i === 0 ? color : mix(color, 0.22 + i * 0.2)));
    let acc = 0, out = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#f1f3f5" stroke-width="34"/>`;
    spec.items.forEach(([name, v], i) => {
      const len = (v / total) * C;
      const rot = (acc / total) * 360 - 90;
      out += `<circle class="seg" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${shades[i]}" stroke-width="34" transform="rotate(${rot} ${cx} ${cy})" style="--len:${len - 2};--C:${C};--d:${i * 260}ms"/>`;
      acc += v;
      const ly = 70 + i * 42;
      out += `<g class="lbl legend-row" style="--d:${400 + i * 160}ms" transform="translate(330,${ly})"><rect width="14" height="14" rx="3" fill="${shades[i]}"/><text x="24" y="12">${esc(name)}</text><text class="num" x="250" y="12" text-anchor="end" data-count="${v}" data-suffix="${spec.unit || ""}">0</text></g>`;
    });
    out += `<text class="center-big" x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${color}" data-count="${spec.items[0][1]}" data-suffix="${spec.unit || ""}">0</text>`;
    out += `<text class="lbl center-sub" x="${cx}" y="${cy + 26}" text-anchor="middle">${esc(spec.items[0][0])}</text>`;
    return svg(out, "donut");
  }

  /* ---------- 5. 히트맵 ---------- */
  function heatmap(spec, color) {
    const vals = spec.rows.flatMap((r) => r[1]).filter((v) => v != null);
    const maxAbs = Math.max(...vals.map(Math.abs)) || 1;
    const left = 110, top = 34, cw = (W - left - 20) / spec.cols.length, ch = (H - top - 30) / spec.rows.length;
    let out = "";
    spec.cols.forEach((c, j) => (out += `<text class="lbl axis" x="${left + cw * j + cw / 2}" y="${top - 10}" text-anchor="middle">${esc(c)}</text>`));
    spec.rows.forEach(([name, row], i) => {
      out += `<text class="lbl axis strong" x="${left - 10}" y="${top + ch * i + ch / 2 + 4}" text-anchor="end">${esc(name)}</text>`;
      row.forEach((v, j) => {
        if (v == null) { out += `<g class="cell" style="--d:${(i + j) * 70}ms"><rect x="${left + cw * j + 2}" y="${top + ch * i + 2}" width="${cw - 4}" height="${ch - 4}" rx="6" fill="#f8f9fa"/><text class="lbl cell-t" x="${left + cw * j + cw / 2}" y="${top + ch * i + ch / 2 + 4}" text-anchor="middle" fill="#adb5bd">–</text></g>`; return; }
        const t = Math.abs(v) / maxAbs;
        const fill = v >= 0 ? mix(color, 1 - (0.15 + t * 0.85)) : mix("#1c7ed6", 1 - (0.15 + t * 0.7));
        const dark = t > 0.55;
        out += `<g class="cell" style="--d:${(i + j) * 70}ms"><rect x="${left + cw * j + 2}" y="${top + ch * i + 2}" width="${cw - 4}" height="${ch - 4}" rx="6" fill="${fill}"/><text class="lbl cell-t" x="${left + cw * j + cw / 2}" y="${top + ch * i + ch / 2 + 4}" text-anchor="middle" fill="${dark ? "#fff" : "#343a40"}">${v > 0 ? "+" : ""}${v.toFixed(1)}</text></g>`;
      });
    });
    return svg(out);
  }

  /* ---------- 6. 항로(지도형 흐름) ---------- */
  function routes(spec) {
    const lvl = { 1: "#12b886", 2: "#f59f00", 3: "#e03131" };
    const X = (p) => 20 + (p / 100) * (W - 40), Y = (p) => 14 + (p / 100) * (H - 40);
    const node = Object.fromEntries(spec.nodes.map((n) => [n.id, n]));
    // 대륙 실루엣 대신 점 격자 배경
    let out = `<g class="dots-bg">`;
    for (let gx = 0; gx < 40; gx++) for (let gy = 0; gy < 18; gy++) {
      out += `<circle cx="${20 + gx * 14.5}" cy="${16 + gy * 15}" r="1.2"/>`;
    }
    out += `</g>`;
    spec.routes.forEach((r, i) => {
      const a = node[r.from], b = node[r.to];
      const x1 = X(a.x), y1 = Y(a.y), x2 = X(b.x), y2 = Y(b.y);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.18 - 10;
      const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
      const c = lvl[r.level];
      const pid = `rt-${spec.nodes.length}-${i}-${r.from}${r.to}`;
      out += `<path id="${pid}" class="draw route" pathLength="1" d="${d}" fill="none" stroke="${c}" stroke-width="${r.level === 3 ? 3.4 : 2.6}" ${r.dashed ? 'stroke-dasharray="6 6"' : ""} style="--d:${i * 220}ms"/>`;
      const dur = r.level === 3 ? 6 : r.level === 2 ? 4.5 : 3;
      for (let k = 0; k < 3; k++) {
        out += `<circle class="ship" r="3.6" fill="${c}"><animateMotion dur="${dur}s" begin="${(k * dur) / 3}s" repeatCount="indefinite" rotate="auto"><mpath href="#${pid}"/></animateMotion></circle>`;
      }
      if (r.label) out += `<text class="lbl route-l" x="${mx}" y="${my + 8}" text-anchor="middle" fill="${c}">${esc(r.label)}</text>`;
    });
    spec.nodes.forEach((n, i) => {
      const hot = spec.routes.some((r) => r.level === 3 && (r.from === n.id || r.to === n.id));
      out += `<g class="pop-g" style="--d:${600 + i * 90}ms">`;
      if (hot) out += `<circle class="pulse" cx="${X(n.x)}" cy="${Y(n.y)}" r="8" fill="none" stroke="#e03131" stroke-width="2"/>`;
      out += `<circle cx="${X(n.x)}" cy="${Y(n.y)}" r="6" fill="#fff" stroke="#212529" stroke-width="2.4"/>`;
      out += `<text class="lbl node-l" x="${X(n.x)}" y="${Y(n.y) + 22}" text-anchor="middle">${esc(n.name)}</text></g>`;
    });
    out += `<g class="lbl" transform="translate(24,${H - 14})">` + (spec.legend || []).map(([t, l], i) =>
      `<g transform="translate(${i * 70},0)"><line x1="0" x2="18" y1="-4" y2="-4" stroke="${lvl[l]}" stroke-width="3"/><text x="24" y="0">${t}</text></g>`).join("") + `</g>`;
    return svg(out, "routes");
  }

  /* ---------- 7. 입법 파이프라인 ---------- */
  function pipeline(spec, color) {
    const n = spec.stages.length, max = spec.stages[0][1];
    const gap = (W - 60) / n, bw = 54, mid = 150, maxH = 190;
    let out = "";
    const geo = spec.stages.map(([name, v], i) => {
      const h = Math.max(10, (v / max) * maxH);
      return { name, v, x: 30 + gap * i + (gap - bw) / 2, h, top: mid - h / 2 };
    });
    geo.forEach((g, i) => {
      if (i < n - 1) {
        const nx = geo[i + 1];
        out += `<path class="flow" d="M${g.x + bw} ${g.top} L${nx.x} ${nx.top} L${nx.x} ${nx.top + nx.h} L${g.x + bw} ${g.top + g.h} Z" fill="${mix(color, 0.82)}" style="--d:${300 + i * 200}ms"/>`;
      }
    });
    geo.forEach((g, i) => {
      const c = mix(color, i * 0.12);
      out += `<rect class="grow mid" x="${g.x}" y="${g.top}" width="${bw}" height="${g.h}" rx="8" fill="${c}" style="--d:${i * 200}ms"/>`;
      out += `<text class="lbl axis strong" x="${g.x + bw / 2}" y="${H - 34}" text-anchor="middle">${esc(g.name)}</text>`;
      out += `<text class="lbl val sm" x="${g.x + bw / 2}" y="${H - 16}" text-anchor="middle" fill="${color}" data-count="${g.v}" data-suffix="건" style="--d:${i * 200 + 300}ms">0</text>`;
      if (i > 0) {
        const rate = Math.round((g.v / spec.stages[i - 1][1]) * 100);
        out += `<text class="lbl rate" x="${g.x - (gap - bw) / 2}" y="${mid - geo[i - 1].h / 2 - 8}" text-anchor="middle">${rate}%</text>`;
      }
    });
    // 흐르는 입자 (단계가 진행될수록 일부가 멈춤)
    const pathD = `M${geo[0].x} ${mid} L${geo[n - 1].x + bw} ${mid}`;
    out += `<path id="pp-${color.slice(1)}" d="${pathD}" fill="none" stroke="none"/>`;
    for (let k = 0; k < 14; k++) {
      const stopAt = k % 5 === 0 ? 1 : k % 3 === 0 ? 0.62 : k % 2 === 0 ? 0.35 : 0.2;
      const yoff = ((k * 37) % 60) - 30;
      out += `<circle class="particle" r="3" fill="#fff" transform="translate(0,${yoff * 0.6})"><animateMotion dur="5s" begin="${k * 0.36}s" repeatCount="indefinite" keyPoints="0;${stopAt};${stopAt}" keyTimes="0;${0.25 + stopAt * 0.6};1" calcMode="linear"><mpath href="#pp-${color.slice(1)}"/></animateMotion><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.08;${0.25 + stopAt * 0.6};1" dur="5s" begin="${k * 0.36}s" repeatCount="indefinite"/></circle>`;
    }
    return svg(out, "pipeline");
  }

  /* ---------- 8. 게이지 ---------- */
  function gauge(spec, color) {
    const n = spec.items.length, cw = W / n, R = Math.min(cw * 0.36, 92), cy = 180;
    let out = "";
    spec.items.forEach(([name, v], i) => {
      const cx = cw * i + cw / 2;
      const d = `M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy}`;
      const c = v >= 75 ? "#e03131" : v >= 55 ? "#f59f00" : color;
      out += `<path d="${d}" fill="none" stroke="#f1f3f5" stroke-width="16" stroke-linecap="round"/>`;
      out += `<path class="gauge-arc" pathLength="100" d="${d}" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round" style="--v:${v};--d:${i * 200}ms"/>`;
      out += `<g class="needle" style="--rot:${-90 + (v / 100) * 180}deg;--d:${i * 200}ms;transform-origin:${cx}px ${cy}px"><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - R + 18}" stroke="#343a40" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="6" fill="#343a40"/></g>`;
      out += `<text class="gauge-num" x="${cx}" y="${cy + 38}" text-anchor="middle" fill="${c}" data-count="${v}">0</text>`;
      out += `<text class="lbl axis strong" x="${cx}" y="${cy + 60}" text-anchor="middle">${esc(name)}</text>`;
    });
    return svg(out, "gauge");
  }

  const R = { line, bars, candles, donut, heatmap, routes, pipeline, gauge };

  let uid = 0;
  function html(spec, color, opts = {}) {
    const fn = R[spec.type];
    if (!fn) return `<div class="chart-missing">차트 유형 없음: ${esc(spec.type)}</div>`;
    // 같은 차트가 한 화면에 여러 번 나와도 id가 겹치지 않도록 고유 접미사 부여
    const u = "u" + ++uid;
    const body = fn(spec, color)
      .replace(/id="([^"]+)"/g, `id="$1-${u}"`)
      .replace(/href="#([^"]+)"/g, `href="#$1-${u}"`)
      .replace(/url\(#([^)]+)\)/g, `url(#$1-${u})`);
    return `<div class="chart ${opts.mini ? "mini" : ""}" data-type="${spec.type}">${body}</div>`;
  }

  /* ---------- 숫자 카운트업 ---------- */
  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    const dec = el.dataset.dec != null ? +el.dataset.dec : Number.isInteger(target) ? 0 : 1;
    const suf = el.dataset.suffix || "";
    const delay = parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 0;
    const dur = 1100;
    setTimeout(() => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(target * e, dec) + suf;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, delay);
  }

  /* ---------- 뷰포트 진입 시 재생 ---------- */
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          start(en.target);
          io.unobserve(en.target);
        });
      }, { threshold: 0.25 })
    : null;

  function start(chart) {
    if (chart.classList.contains("play")) return;
    chart.classList.add("play");
    chart.querySelectorAll("[data-count]").forEach((el) => {
      if (reduce) {
        const t = parseFloat(el.dataset.count);
        const dec = el.dataset.dec != null ? +el.dataset.dec : Number.isInteger(t) ? 0 : 1;
        el.textContent = fmt(t, dec) + (el.dataset.suffix || "");
      } else countUp(el);
    });
  }

  function play(root) {
    root.querySelectorAll(".chart").forEach((c) => (io && !reduce ? io.observe(c) : start(c)));
  }

  function replay(chart) {
    chart.classList.remove("play");
    void chart.offsetWidth;
    start(chart);
  }

  const register = (more) => Object.assign(R, more);
  window.Charts = { html, play, replay, mix, register };
})();
