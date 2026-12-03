/* =========================================================
   행수의 인사이트 — 물류 일러스트 (직접 제작 SVG 애니메이션)
   charts.js 뒤에 로드되어 Charts.register()로 차트 유형을 추가합니다.
   ========================================================= */
(function () {
  const W = 600, H = 300;
  const mix = Charts.mix;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const svg = (inner, cls = "") =>
    `<svg class="ego-chart ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img">${inner}</svg>`;
  const dark = "#343a40";

  /* ---------- 물류센터 단면: WMS → AMR → 로봇 피킹 → 비전 검수 → 소터 ---------- */
  function warehouse(spec, c) {
    let out = `<rect x="0" y="252" width="600" height="48" fill="#f1f3f5"/>`;
    for (let i = 0; i < 20; i++) out += `<rect x="${12 + i * 30}" y="266" width="8" height="8" rx="1" fill="#dee2e6"/>`;
    // WMS·AI 관제와 데이터 신호
    out += `<g class="pop-g" style="--d:200ms"><rect x="225" y="8" width="150" height="40" rx="20" fill="${mix(c, 0.85)}" stroke="${c}" stroke-width="1.5"/><text class="strong-t" x="300" y="33" text-anchor="middle" fill="${c}">WMS · AI 관제</text></g>`;
    [[177, 140], [372, 96], [509, 146]].forEach(([tx, ty], i) => {
      out += `<path d="M300 48 Q ${(300 + tx) / 2} ${ty - 50} ${tx} ${ty}" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="4 6"><animate attributeName="stroke-dashoffset" from="20" to="0" dur="${0.8 + i * 0.2}s" repeatCount="indefinite"/></path>`;
    });
    // 자동 랙
    for (let r = 0; r < 2; r++) {
      const rx = 14 + r * 66;
      out += `<g class="pop-g" style="--d:${300 + r * 120}ms"><rect x="${rx}" y="116" width="56" height="136" fill="none" stroke="#adb5bd" stroke-width="3"/>`;
      for (let k = 0; k < 4; k++) {
        out += `<line x1="${rx}" x2="${rx + 56}" y1="${150 + k * 34}" y2="${150 + k * 34}" stroke="#adb5bd" stroke-width="3"/>`;
        out += `<rect x="${rx + 6}" y="${128 + k * 34}" width="20" height="20" rx="2" fill="${k % 2 ? "#e9c46a" : "#d4a373"}"/><rect x="${rx + 30}" y="${132 + k * 34}" width="20" height="16" rx="2" fill="#d4a373"/>`;
      }
      out += `</g>`;
    }
    out += `<text class="lbl" x="75" y="108" text-anchor="middle">자동 랙 보관</text>`;
    // AMR: 선반째 들고 작업자/로봇에게 이동 (Goods-to-Person)
    out += `<g><animateTransform attributeName="transform" type="translate" values="0 0;150 0;150 0;0 0;0 0" keyTimes="0;.35;.55;.9;1" dur="7s" repeatCount="indefinite"/>
      <rect x="150" y="156" width="54" height="78" fill="none" stroke="${dark}" stroke-width="2.5"/>
      <rect x="156" y="164" width="18" height="16" rx="2" fill="#e9c46a"/><rect x="178" y="164" width="20" height="16" rx="2" fill="#d4a373"/>
      <rect x="156" y="188" width="42" height="16" rx="2" fill="#d4a373"/><rect x="156" y="212" width="20" height="16" rx="2" fill="#e9c46a"/>
      <rect x="146" y="234" width="62" height="16" rx="6" fill="${c}"/><circle cx="160" cy="252" r="5" fill="${dark}"/><circle cx="194" cy="252" r="5" fill="${dark}"/>
      <circle cx="200" cy="242" r="2.5" fill="#fff"><animate attributeName="opacity" values="1;.2;1" dur="1s" repeatCount="indefinite"/></circle>
      <text class="strong-t" x="177" y="148" text-anchor="middle" fill="${c}">AMR</text>
    </g>`;
    // 로봇 팔
    out += `<g class="pop-g" style="--d:500ms"><rect x="352" y="220" width="40" height="32" rx="4" fill="${dark}"/>
      <g><animateTransform attributeName="transform" type="rotate" values="-35 372 220;25 372 220;25 372 220;-35 372 220" keyTimes="0;.4;.6;1" dur="3.5s" repeatCount="indefinite"/>
        <rect x="366" y="156" width="12" height="66" rx="6" fill="${c}"/>
        <g><animateTransform attributeName="transform" type="rotate" values="40 372 162;-30 372 162;-30 372 162;40 372 162" keyTimes="0;.4;.6;1" dur="3.5s" repeatCount="indefinite"/>
          <rect x="367" y="110" width="10" height="56" rx="5" fill="${mix(c, 0.3)}"/>
          <path d="M366 112 l-6 -12 M378 112 l6 -12" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>
        </g>
      </g></g>`;
    out += `<text class="lbl" x="372" y="290" text-anchor="middle">로봇 피킹</text>`;
    // 컨베이어·소포·비전 스캐너
    out += `<rect x="410" y="220" width="180" height="12" rx="6" fill="#868e96"/>`;
    for (let i = 0; i < 9; i++) out += `<circle cx="${418 + i * 21}" cy="238" r="5" fill="#ced4da"/>`;
    for (let k = 0; k < 3; k++) {
      out += `<rect x="0" y="198" width="26" height="22" rx="3" fill="${k === 1 ? "#e9c46a" : "#d4a373"}" opacity="0"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="4.2s" begin="${k * 1.4}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="412 0;566 0" dur="4.2s" begin="${k * 1.4}s" repeatCount="indefinite"/></rect>`;
    }
    out += `<rect x="492" y="152" width="34" height="14" rx="3" fill="${dark}"/><path d="M500 166 L484 218 L534 218 L518 166 Z" fill="${c}" opacity=".18"><animate attributeName="opacity" values=".05;.4;.05" dur="1.2s" repeatCount="indefinite"/></path>`;
    out += `<text class="lbl" x="509" y="144" text-anchor="middle">AI 비전 검수</text><text class="lbl" x="500" y="290" text-anchor="middle">자동 분류(소터)</text>`;
    return svg(out, "scene");
  }

  /* ---------- AGV vs AMR 비교 ---------- */
  function agvamr(spec, c) {
    const bot = (fill) => `<rect x="-20" y="-12" width="40" height="24" rx="7" fill="${fill}"/><circle cx="-11" cy="13" r="4" fill="${dark}"/><circle cx="11" cy="13" r="4" fill="${dark}"/><circle cx="14" cy="-2" r="2.5" fill="#fff"/>`;
    let out = "";
    out += `<text class="strong-t" x="20" y="34" fill="#868e96">AGV · 바닥의 정해진 길(자기띠·QR)만 따라 이동</text>`;
    out += `<line x1="40" x2="560" y1="96" y2="96" stroke="#f59f00" stroke-width="4" stroke-dasharray="10 8"/>`;
    out += `<rect x="330" y="72" width="34" height="46" rx="4" fill="#fa5252"/><text class="lbl" x="347" y="134" text-anchor="middle">장애물</text>`;
    out += `<g><animateTransform attributeName="transform" type="translate" values="70 96;300 96;300 96;70 96" keyTimes="0;.4;.85;1" dur="6s" repeatCount="indefinite"/>${bot("#adb5bd")}
      <text class="strong-t" x="0" y="-22" text-anchor="middle" fill="#e03131" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.4;.45;.85;1" dur="6s" repeatCount="indefinite"/>멈춤·대기</text></g>`;
    out += `<text class="strong-t" x="20" y="176" fill="${c}">AMR · 라이다·카메라와 지도로 스스로 길을 다시 찾음</text>`;
    const p = "M70 246 L250 246 C 300 246 300 196 347 196 C 394 196 394 246 444 246 L 560 246";
    out += `<path id="amrp" d="${p}" fill="none" stroke="${mix(c, 0.55)}" stroke-width="3" stroke-dasharray="3 6"/>`;
    out += `<rect x="330" y="222" width="34" height="46" rx="4" fill="#fa5252"/>`;
    out += `<g><animateMotion dur="6s" repeatCount="indefinite" rotate="auto"><mpath href="#amrp"/></animateMotion>
      <circle r="10" fill="none" stroke="${c}" stroke-width="2"><animate attributeName="r" values="10;34" dur="1.2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="1.2s" repeatCount="indefinite"/></circle>${bot(c)}</g>`;
    return svg(out, "scene");
  }

  /* ---------- 진화 타임라인 ---------- */
  function timeline(spec, c) {
    const items = spec.items, n = items.length;
    const x0 = 46, x1 = W - 46, yy = 150;
    const x = (i) => x0 + (i * (x1 - x0)) / (n - 1);
    let out = `<line x1="${x0}" x2="${x1}" y1="${yy}" y2="${yy}" stroke="#e9ecef" stroke-width="6" stroke-linecap="round"/>`;
    out += `<path class="draw" pathLength="1" d="M${x0} ${yy} L${x1} ${yy}" stroke="${c}" stroke-width="6" stroke-linecap="round" fill="none"/>`;
    items.forEach(([era, title, sub], i) => {
      const up = i % 2 === 0, cx = x(i), hot = i >= n - 2;
      const ty = up ? yy - 82 : yy + 44;
      out += `<g class="pop-g" style="--d:${200 + i * 230}ms">`;
      if (hot) out += `<circle class="pulse" cx="${cx}" cy="${yy}" r="10" fill="none" stroke="${c}" stroke-width="2"/>`;
      out += `<line x1="${cx}" x2="${cx}" y1="${yy}" y2="${up ? yy - 30 : yy + 26}" stroke="${mix(c, 0.5)}" stroke-width="2"/>`;
      out += `<circle cx="${cx}" cy="${yy}" r="${hot ? 10 : 8}" fill="${hot ? c : "#fff"}" stroke="${c}" stroke-width="3"/>`;
      out += `<text class="lbl" x="${cx}" y="${ty}" text-anchor="middle">${esc(era)}</text>`;
      out += `<text class="tl-title" x="${cx}" y="${ty + 18}" text-anchor="middle" fill="${hot ? c : dark}">${esc(title)}</text>`;
      if (sub) out += `<text class="lbl" x="${cx}" y="${ty + 35}" text-anchor="middle">${esc(sub)}</text>`;
      out += `</g>`;
    });
    return svg(out, "scene");
  }

  /* ---------- 기술 레이어 × 기업 매트릭스 ---------- */
  function stack(spec, c) {
    const L = spec.layers, C = spec.cols;
    const left = 112, top = 40, cw = (W - left - 10) / C.length, rh = (H - top - 8) / L.length;
    let out = "";
    C.forEach((name, j) => (out += `<text class="strong-t" x="${left + cw * j + cw / 2}" y="${top - 14}" text-anchor="middle" fill="${dark}">${esc(name)}</text>`));
    L.forEach((name, i) => {
      out += `<g class="pop-g" style="--d:${i * 120}ms"><rect x="6" y="${top + rh * i + 3}" width="${W - 16}" height="${rh - 6}" rx="8" fill="${mix(c, 0.9 - i * 0.04)}"/>`;
      out += `<text class="strong-t" x="16" y="${top + rh * i + rh / 2 + 4}" fill="${c}">${esc(name)}</text></g>`;
    });
    spec.cells.forEach(([li, ci, label], k) => {
      const cx = left + cw * ci + cw / 2, cy = top + rh * li + rh / 2;
      const w = Math.min(cw - 10, 16 + label.length * 11);
      out += `<g class="cell" style="--d:${600 + k * 90}ms"><rect x="${cx - w / 2}" y="${cy - 13}" width="${w}" height="26" rx="13" fill="#fff" stroke="${c}" stroke-width="1.5"/><text class="chip-t" x="${cx}" y="${cy + 4}" text-anchor="middle">${esc(label)}</text></g>`;
    });
    return svg(out, "scene");
  }

  Charts.register({ warehouse, agvamr, timeline, stack });
})();
