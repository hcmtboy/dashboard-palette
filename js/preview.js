// ダッシュボードプレビューの描画。HTML は --ds-* 変数、SVG は実値の HEX で描く（画像書き出しのため）
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const fmt = (n) => Number(n).toLocaleString('ja-JP');
  const signed = (n, unit) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n).toFixed(1)}${unit || ''}`;

  // ---- ダミーデータ（固定） ----
  const MONTHS = ['4月', '5月', '6月', '7月', '8月', '9月'];
  const TREND = { cur: [196, 204, 212, 218, 209, 245], prev: [188, 195, 201, 205, 198, 226], target: [200, 205, 210, 215, 215, 240] };
  const STORES = [
    { name: '新宿', v: 342 }, { name: '梅田', v: 318 }, { name: '名駅', v: 276, focus: true }, { name: '札幌', v: 231 },
    { name: '博多', v: 214 }, { name: '仙台', v: 188 }, { name: '横浜', v: 172 }, { name: 'その他', v: 120, other: true },
  ];
  const STACK_REGIONS = ['東日本', '西日本', '中部', 'EC'];
  const STACK_CATS = ['食品', '飲料', '日用品', '雑貨', '菓子', '衣料', '書籍', 'その他'];
  const STACK_VALUES = [
    [38, 22, 16, 12, 6, 3, 2, 1], [34, 25, 15, 13, 7, 3, 2, 1], [30, 28, 18, 11, 7, 3, 2, 1], [20, 18, 24, 20, 9, 5, 3, 1],
  ];
  const DAYS = ['月', '火', '水', '木', '金', '土', '日'];
  const SLOTS = ['9', '11', '13', '15', '17', '19', '21', '23'];
  const HEAT = DAYS.map((_, i) => SLOTS.map((__, j) => {
    if ((i === 2 && j === 6) || (i === 5 && j === 0)) return null;
    return Math.round(50 + 38 * Math.sin(i * 0.8 + j * 0.9) + (i >= 5 ? 12 : 0) + (j >= 3 && j <= 5 ? 10 : 0));
  }));
  const DIFF = [{ name: '新宿', v: 8.2 }, { name: '梅田', v: 5.1 }, { name: '名駅', v: 2.4 }, { name: '札幌', v: 0.6 }, { name: '博多', v: -1.2 }, { name: '仙台', v: -3.8 }, { name: '横浜', v: -6.5 }];
  const IDX_PRODUCTS = ['惣菜', '冷凍食品', '飲料', '日用品', '雑貨'];
  const IDX_AREAS = ['東日本', '西日本', '中部', 'EC'];
  const IDX = [[138, 112, 96, 71], [121, 104, 88, 64], [97, 131, 109, 83], [74, 92, 118, 142], [105, 86, 67, 127]];
  const SPARK = [12, 14, 13, 16, 15, 18, 17, 19, 18, 21, 20, 24];
  const GM = [31.2, 30.8, 31.9, 32.4, 30.6, 31.5];
  const ACHIEVE = [{ name: '新宿', v: 108 }, { name: '梅田', v: 102 }, { name: '名駅', v: 97 }, { name: '札幌', v: 104 }, { name: '博多', v: 93 }, { name: '仙台', v: 99 }];

  // 線種 → SVG の破線指定（グラフの色の当て方の line）
  const DASH = { solid: '', dashed: 'stroke-dasharray="5 4"', dotted: 'stroke-dasharray="1.5 3" stroke-linecap="round"' };
  const dashOf = (R, id) => DASH[(R.roles[id] && R.roles[id].line) || 'solid'] || '';
  const legendLine = (R, id, fallback, label) => {
    const ln = (R.roles[id] && R.roles[id].line) || 'solid';
    return `<span class="legend-item"><i class="ln ${ln === 'dashed' ? 'dash' : ln === 'dotted' ? 'dot' : ''}" style="border-color:${R.roleHex(id, fallback)}"></i>${esc(label)}</span>`;
  };
  const legendBox = (hex, label) => `<span class="legend-item"><i class="sw" style="background:${hex}"></i>${esc(label)}</span>`;

  // ---- SVG ヘルパー ----
  // グラフはすべて同じ大きさ（W × H）で描き、凡例の行も必ず1行置く。カードの高さと目盛の文字の大きさをそろえるため
  const W = 480, H = 232;
  const FS = { label: 11, axis: 10, data: 11 };
  const svg = (inner) => `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  const text = (x, y, s, o) => `<text x="${x}" y="${y}" fill="${o.fill}" font-size="${o.size || FS.label}" text-anchor="${o.anchor || 'start'}" font-weight="${o.weight || 400}" dominant-baseline="${o.base || 'middle'}">${esc(s)}</text>`;
  const rect = (x, y, w, h, fill, extra) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${fill}" ${extra || ''}/>`;
  const line = (x1, y1, x2, y2, stroke, extra) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" ${extra || ''}/>`;
  const legend = (items, extra) => `<div class="legend"${extra ? ` ${extra}` : ''}>${items}</div>`;
  const legendRef = (hex, label) => `<span class="legend-item"><i class="ln dash" style="border-color:${hex}"></i>${esc(label)}</span>`;
  const pathOf = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  // 月の横軸を持つグラフの共通部分（目盛線・目盛文字・月）
  function monthFrame(t, o) {
    const plotB = H - o.bottom;
    const colW = (W - o.left - o.right) / MONTHS.length;
    let out = '';
    o.ticks.forEach((v) => {
      const y = o.py(v);
      out += line(o.left, y, W - o.right, y, v === o.ticks[0] && o.zeroAxis ? t.axis : t.gridline, 'stroke-width="1"');
      out += text(o.left - 6, y, o.fmtTick ? o.fmtTick(v) : fmt(v), { fill: t.axisLabel, size: FS.axis, anchor: 'end' });
    });
    MONTHS.forEach((m, i) => { out += text(o.left + i * colW + colW / 2, plotB + 14, m, { fill: t.axisLabel, size: FS.axis, anchor: 'middle' }); });
    return { out, colW, plotB };
  }

  function sparkline(R) {
    const w = 120, h = 28, pad = 2;
    const min = Math.min(...SPARK), max = Math.max(...SPARK);
    const pts = SPARK.map((v, i) => [pad + (i * (w - pad * 2)) / (SPARK.length - 1), h - pad - ((v - min) / (max - min)) * (h - pad * 2)]);
    const path = pathOf(pts);
    const area = `${path} L${pts[pts.length - 1][0].toFixed(1)},${h} L${pts[0][0].toFixed(1)},${h} Z`;
    const last = pts[pts.length - 1];
    return `<svg class="kpi-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="${area}" fill="${R.tokens.primary}" opacity=".12"/><path d="${path}" fill="none" stroke="${R.tokens.primary}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3" fill="${R.tokens.primary}" stroke="${R.tokens.surface}" stroke-width="1.5"/></svg>`;
  }

  // 横棒の行レイアウト（店舗別売上・目標達成率・前年差で共通）
  const rows = (n, top, bottom) => { const rowH = (H - top - bottom) / n; return { rowH, barH: Math.min(16, rowH - 10), y: (i) => top + i * rowH }; };

  function rankingChart(R) {
    const t = R.tokens;
    const left = 50, right = 44;
    const L = rows(STORES.length, 4, 20);
    const max = Math.max(...STORES.map((s) => s.v));
    const scale = (W - left - right) / max;
    const avg = STORES.reduce((a, s) => a + s.v, 0) / STORES.length;
    const cMain = R.roleHex('bar-focus-main', t.primary), cOther = R.roleHex('bar-focus-other', t.neutral), cRest = R.roleHex('stack-other', t.deemphasis);
    let out = '';
    STORES.forEach((s, i) => {
      const cy = L.y(i) + L.rowH / 2;
      out += text(left - 8, cy, s.name, { fill: s.focus ? t.heading : t.body, anchor: 'end', weight: s.focus ? 700 : 400 });
      out += rect(left, cy - L.barH / 2, s.v * scale, L.barH, s.focus ? cMain : s.other ? cRest : cOther);
      out += text(left + s.v * scale + 6, cy, fmt(s.v), { fill: t.dataLabel, size: FS.data, weight: s.focus ? 700 : 400 });
    });
    const plotB = H - 20;
    out += line(left, 2, left, plotB, t.axis, 'stroke-width="1"');
    const ax = left + avg * scale;
    out += line(ax, 2, ax, plotB, t.referenceLine, 'stroke-width="1" stroke-dasharray="3 3"');
    out += text(ax, plotB + 12, `平均 ${Math.round(avg)}`, { fill: t.axisLabel, size: FS.axis, anchor: 'middle' });
    return svg(out) + legend(legendBox(cMain, '自社（名駅）') + legendBox(cOther, '他店') + legendBox(cRest, 'その他') + legendRef(t.referenceLine, '平均'));
  }

  function lineChart(R) {
    const t = R.tokens;
    const o = { left: 40, right: 16, top: 14, bottom: 26, ticks: [150, 200, 250] };
    const ymin = 150, ymax = 260;
    o.py = (v) => o.top + ((ymax - v) / (ymax - ymin)) * (H - o.top - o.bottom);
    const f = monthFrame(t, o);
    let out = f.out + line(o.left, f.plotB, W - o.right, f.plotB, t.axis, 'stroke-width="1"');
    const px = (i) => o.left + i * f.colW + f.colW / 2;
    const pts = (arr) => arr.map((v, i) => [px(i), o.py(v)]);
    const cCur = R.roleHex('line-cur', t.primary), cPrev = R.roleHex('line-prev', t.neutral), cTarget = R.roleHex('line-target', t.referenceLine);
    out += `<path d="${pathOf(pts(TREND.target))}" fill="none" stroke="${cTarget}" stroke-width="1.5" ${dashOf(R, 'line-target')}/>`;
    out += `<path d="${pathOf(pts(TREND.prev))}" fill="none" stroke="${cPrev}" stroke-width="2" stroke-linejoin="round" ${dashOf(R, 'line-prev')}/>`;
    out += `<path d="${pathOf(pts(TREND.cur))}" fill="none" stroke="${cCur}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${dashOf(R, 'line-cur')}/>`;
    const li = TREND.cur.length - 1;
    out += `<circle cx="${px(li).toFixed(1)}" cy="${o.py(TREND.cur[li]).toFixed(1)}" r="4" fill="${cCur}" stroke="${t.surface}" stroke-width="2"/>`;
    out += text(px(li) - 8, o.py(TREND.cur[li]) - 10, fmt(TREND.cur[li]), { fill: t.dataLabel, size: FS.data, anchor: 'end', weight: 700 });
    const hi = 3;
    out += line(px(hi), o.top, px(hi), f.plotB, t.lineStrong, 'stroke-width="1" stroke-dasharray="2 2"');
    out += `<circle cx="${px(hi).toFixed(1)}" cy="${o.py(TREND.cur[hi]).toFixed(1)}" r="4" fill="${t.selection}" stroke="${t.surface}" stroke-width="2"/>`;
    const tipLeft = ((px(hi) + 10) / W) * 100;
    const tip = `<div class="tip" style="left:${tipLeft.toFixed(1)}%;top:4%"><b>2026年7月</b><div class="row"><span>当年</span><b>${fmt(TREND.cur[hi])}</b></div><div class="row"><span>前年</span><span>${fmt(TREND.prev[hi])}</span></div><div class="row"><span>目標</span><span>${fmt(TREND.target[hi])}</span></div></div>`;
    return `<div class="chart-wrap">${svg(out)}${tip}</div>` + legend(legendLine(R, 'line-cur', t.primary, '当年') + legendLine(R, 'line-prev', t.neutral, '前年') + legendLine(R, 'line-target', t.referenceLine, '目標'));
  }

  function stackedChart(R) {
    const t = R.tokens;
    const n = Math.min(R.categorical.length, STACK_CATS.length);
    const left = 40, right = 12, top = 10, bottom = 26;
    const colW = (W - left - right) / STACK_REGIONS.length;
    const barW = Math.min(48, colW * 0.5);
    const plotH = H - top - bottom;
    const cRest = R.roleHex('stack-other', t.deemphasis);
    let out = '';
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = top + plotH - (v / 100) * plotH;
      out += line(left, y, W - right, y, v === 0 ? t.axis : t.gridline, 'stroke-width="1"');
      out += text(left - 6, y, `${v}%`, { fill: t.axisLabel, size: FS.axis, anchor: 'end' });
    });
    STACK_REGIONS.forEach((rg, ci) => {
      const vals = STACK_VALUES[ci].slice(0, n);
      const other = 100 - vals.reduce((a, b) => a + b, 0);
      const segs = vals.concat(other > 0 ? [other] : []);
      const x = left + ci * colW + (colW - barW) / 2;
      let acc = 0;
      segs.forEach((v, si) => {
        const hh = (v / 100) * plotH;
        out += rect(x, top + plotH - acc - hh + 1, barW, Math.max(0, hh - 2), si < n ? R.categorical[si].hex : cRest);
        acc += hh;
      });
      out += text(x + barW / 2, H - 12, rg, { fill: t.axisLabel, size: FS.axis, anchor: 'middle' });
    });
    return svg(out) + legend(R.categorical.slice(0, n).map((c, i) => legendBox(c.hex, STACK_CATS[i])).join('') + legendBox(cRest, 'その他'));
  }

  function curPrevBars(R) {
    const t = R.tokens;
    const o = { left: 40, right: 12, top: 12, bottom: 26, ticks: [0, 100, 200], zeroAxis: true };
    const ymax = 260;
    o.py = (v) => o.top + (1 - v / ymax) * (H - o.top - o.bottom);
    const f = monthFrame(t, o);
    // 二重軸で同じ位置に重ねる（軸は同じ目盛）。前年＝幅の広い棒（奥）、当年＝細い棒（手前）
    const wideW = Math.min(30, f.colW * 0.5), thinW = Math.round(wideW * 0.45);
    const cCur = R.roleHex('bar-cur', t.primary), cPrev = R.roleHex('bar-prev', t.primaryLight);
    let out = f.out;
    MONTHS.forEach((m, i) => {
      const cx = o.left + i * f.colW + f.colW / 2;
      out += rect(cx - wideW / 2, o.py(TREND.prev[i]), wideW, f.plotB - o.py(TREND.prev[i]), cPrev);
      out += rect(cx - thinW / 2, o.py(TREND.cur[i]), thinW, f.plotB - o.py(TREND.cur[i]), cCur);
    });
    return svg(out) + legend(legendBox(cCur, '当年（細い棒）') + legendBox(cPrev, '前年（幅の広い棒）'));
  }

  function achieveChart(R) {
    const t = R.tokens;
    const left = 50, right = 50;
    const L = rows(ACHIEVE.length, 4, 20);
    const max = 120, scale = (W - left - right) / max;
    const cOk = R.roleHex('bar-achieve', t.primary), cNg = R.roleHex('bar-miss', t.opposite);
    const plotB = H - 20;
    let out = '';
    ACHIEVE.forEach((s, i) => {
      const cy = L.y(i) + L.rowH / 2;
      out += text(left - 8, cy, s.name, { fill: t.body, anchor: 'end' });
      out += rect(left, cy - L.barH / 2, s.v * scale, L.barH, s.v >= 100 ? cOk : cNg);
      out += text(left + s.v * scale + 6, cy, `${s.v}%`, { fill: t.dataLabel, size: FS.data, weight: s.v >= 100 ? 700 : 400 });
    });
    out += line(left, 2, left, plotB, t.axis, 'stroke-width="1"');
    const tx = left + 100 * scale;
    const cTarget = R.roleHex('line-target', t.referenceLine);
    out += line(tx, 2, tx, plotB, cTarget, `stroke-width="1.5" ${dashOf(R, 'line-target')}`);
    out += text(tx, plotB + 12, '目標 100%', { fill: t.axisLabel, size: FS.axis, anchor: 'middle' });
    return svg(out) + legend(legendBox(cOk, '達成') + legendBox(cNg, '未達') + legendLine(R, 'line-target', t.referenceLine, '目標'));
  }

  function divergingChart(R) {
    const t = R.tokens;
    const left = 50;
    const L = rows(DIFF.length, 4, 20);
    const cx = (left + W - 10) / 2, maxAbs = 10, scale = (W - 10 - cx - 34) / maxAbs;
    const d = (R.roles.diff && R.roles.diff.colors) || R.diverging, m = Math.floor(d.length / 2);
    const posArm = d.slice(m + 1), negArm = d.slice(0, m).reverse();
    const pick = (v) => { const arm = v >= 0 ? posArm : negArm; const k = Math.min(arm.length - 1, Math.floor((Math.abs(v) / maxAbs) * arm.length)); return arm[Math.max(0, k)]; };
    const plotB = H - 20;
    let out = '';
    [-10, -5, 0, 5, 10].forEach((v) => {
      const x = cx + v * scale;
      out += line(x, 2, x, plotB, v === 0 ? t.axis : t.gridline, 'stroke-width="1"');
      out += text(x, plotB + 12, `${v > 0 ? '+' : ''}${v}%`, { fill: t.axisLabel, size: FS.axis, anchor: 'middle' });
    });
    DIFF.forEach((s, i) => {
      const cy = L.y(i) + L.rowH / 2;
      const len = Math.abs(s.v) * scale;
      out += text(left - 8, cy, s.name, { fill: t.body, anchor: 'end' });
      if (s.v >= 0) {
        out += rect(cx + 1, cy - L.barH / 2, len, L.barH, pick(s.v));
        out += text(cx + len + 6, cy, signed(s.v, '%'), { fill: t.dataLabel, size: FS.data });
      } else {
        out += rect(cx - 1 - len, cy - L.barH / 2, len, L.barH, pick(s.v));
        out += text(cx - len - 6, cy, signed(s.v, '%'), { fill: t.dataLabel, size: FS.data, anchor: 'end' });
      }
    });
    return svg(out) + legend(legendBox(negArm[negArm.length - 1], '前年より減') + legendBox(posArm[posArm.length - 1], '前年より増') + '<span class="legend-note">色の濃さ＝増減の大きさ</span>');
  }

  // 二重軸（量と率）: 表＝棒、裏＝線
  function dualAxisChart(R) {
    const t = R.tokens;
    const o = { left: 46, right: 46, top: 22, bottom: 26, ticks: [0, 100, 200], zeroAxis: true };
    const yMax = 260, gMin = 28, gMax = 34;
    o.py = (v) => o.top + (1 - v / yMax) * (H - o.top - o.bottom);
    const pg = (v) => o.top + ((gMax - v) / (gMax - gMin)) * (H - o.top - o.bottom);
    const f = monthFrame(t, o);
    const barW = Math.min(28, f.colW * 0.5);
    const cBar = R.roleHex('dual-bar', t.primaryLight), cLine = R.roleHex('dual-line', t.dualSub);
    const cMain = R.roleHex('dual-axis-main', t.primary), cSub = R.roleHex('dual-axis-sub', t.dualSub);
    let out = f.out;
    [28, 31, 34].forEach((v) => { out += text(W - o.right + 6, pg(v), `${v}%`, { fill: t.axisLabel, size: FS.axis }); });
    out += text(o.left - 6, 8, '売上', { fill: cMain, size: FS.axis, anchor: 'end', weight: 700 });
    out += text(W - o.right + 6, 8, '粗利率', { fill: cSub, size: FS.axis, weight: 700 });
    const pts = [];
    MONTHS.forEach((m, i) => {
      const cx = o.left + i * f.colW + f.colW / 2;
      out += rect(cx - barW / 2, o.py(TREND.cur[i]), barW, f.plotB - o.py(TREND.cur[i]), cBar);
      pts.push([cx, pg(GM[i])]);
    });
    out += `<path d="${pathOf(pts)}" fill="none" stroke="${cLine}" stroke-width="2" stroke-linejoin="round" ${dashOf(R, 'dual-line')}/>`;
    pts.forEach((q) => { out += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3" fill="${cLine}" stroke="${t.surface}" stroke-width="1.5"/>`; });
    return svg(out) + legend(legendBox(cBar, '売上（表＝棒）') + legendLine(R, 'dual-line', t.dualSub, '粗利率（裏＝線）'));
  }

  function heatmap(R) {
    const t = R.tokens;
    const left = 30, top = 18, cellW = (W - left - 4) / SLOTS.length, cellH = (H - top - 2) / DAYS.length, gap = 2;
    const seq = (R.roles.heatmap && R.roles.heatmap.colors) || R.sequential;
    const vals = HEAT.flat().filter((v) => v != null);
    const min = Math.min(...vals), max = Math.max(...vals);
    let out = '';
    SLOTS.forEach((s, j) => { out += text(left + j * cellW + cellW / 2, 8, `${s}時`, { fill: t.axisLabel, size: FS.axis, anchor: 'middle' }); });
    DAYS.forEach((d, i) => {
      out += text(left - 8, top + i * cellH + cellH / 2, d, { fill: t.axisLabel, size: FS.axis, anchor: 'end' });
      HEAT[i].forEach((v, j) => {
        const x = left + j * cellW, y = top + i * cellH;
        if (v == null) {
          out += rect(x + gap / 2, y + gap / 2, cellW - gap, cellH - gap, t.noData, 'rx="2"');
          out += text(x + cellW / 2, y + cellH / 2, '–', { fill: t.disabled, size: FS.axis, anchor: 'middle' });
          return;
        }
        const k = Math.min(seq.length - 1, Math.floor(((v - min) / (max - min + 1e-9)) * seq.length));
        out += rect(x + gap / 2, y + gap / 2, cellW - gap, cellH - gap, seq[k], 'rx="2"');
      });
    });
    const ramp = seq.map((c) => `<i style="background:${c};flex:1;height:8px"></i>`).join('');
    return svg(out) + legend(`<span>少</span><span style="display:flex;flex:1;gap:1px;max-width:180px">${ramp}</span><span>多</span><span class="legend-item" style="margin-left:auto"><i class="sw" style="background:${t.noData}"></i>データなし</span>`, 'style="align-items:center"');
  }

  function scaleMatrix(R) {
    const t = R.tokens;
    const th = R.scale.thresholds, cols = R.scale.colors, labels = R.scale.labels;
    const bin = (v) => (v >= th[0] ? 0 : v >= th[1] ? 1 : v >= th[2] ? 2 : v >= th[3] ? 3 : 4);
    let html = '<table class="matrix"><tr><th></th>' + IDX_AREAS.map((a) => `<th class="col">${esc(a)}</th>`).join('') + '</tr>';
    IDX_PRODUCTS.forEach((p, i) => {
      html += `<tr><th>${esc(p)}</th>` + IDX[i].map((v) => { const bg = cols[bin(v)]; return `<td style="background:${bg};color:${C.textOn(bg, t.heading, t.bg)}">${v}</td>`; }).join('') + '</tr>';
    });
    html += '</table>';
    const ranges = [`${th[0]}以上`, `${th[1]}–${th[0] - 1}`, `${th[2]}–${th[1] - 1}`, `${th[3]}–${th[2] - 1}`, `${th[3]}未満`];
    html += '<div class="scale-legend">' + cols.map((c, i) => `<div><i style="background:${c}"></i>${esc(labels[i])}<br><span style="color:${t.muted}">${ranges[i]}</span></div>`).join('') + '</div>';
    return html;
  }

  // 状態の判定（明細表の注記にも同じ文を出す）。上から順に当てはめる
  const STATUS_RULES = [
    { status: 'error', st: '未達', test: (r) => r.yoy < 0, reason: (r) => `前年比 ${signed(r.yoy, '%')}（マイナス）`, short: '前年比がマイナス', cell: 'yoy' },
    { status: 'warning', st: '注意', test: (r) => r.gm != null && r.gm < 2.0, reason: (r) => `粗利率 ${r.gm.toFixed(1)}%（2.0% 未満）`, short: '粗利率が 2.0% 未満', cell: 'gm' },
    { status: 'success', st: '好調', test: (r) => r.yoy >= 7.0, reason: (r) => `前年比 ${signed(r.yoy, '%')}（+7.0% 以上）`, short: '前年比 +7.0% 以上', cell: 'yoy' },
  ];
  const STATUS_NOTE = '状態の判定: 前年比がマイナス＝未達 ／ 粗利率 2.0% 未満＝注意 ／ 前年比 +7.0% 以上＝好調 ／ それ以外＝平常。状態の横に理由を書き、理由になった数値を状態の文字色と下線で示す';
  function judgeStatus(r) {
    const rule = STATUS_RULES.find((x) => x.test(r));
    return rule ? { status: rule.status, st: rule.st, reason: rule.reason(r), short: rule.short, cell: rule.cell } : { status: 'neutral', st: '平常', reason: '判定の条件に当てはまらない', short: '', cell: null };
  }

  function detailTable(R) {
    const rows = [
      { g: true, name: '東京食品', sales: 1436200, yoy: 7.0, diff: 94537, gm: 2.5 },
      { name: '倉出', sales: 588400, yoy: 8.1, diff: 44313, gm: 2.5 },
      { name: '直送', sales: 847800, yoy: 6.3, diff: 50224, gm: 2.5, selected: true },
      { g: true, name: '名古屋食品', sales: 573100, yoy: 5.1, diff: 27610, gm: 1.0 },
      { name: '倉出', sales: 241900, yoy: -2.4, diff: -5950, gm: 0.9 },
      { name: '直送', sales: 331200, yoy: 11.3, diff: 33560, gm: null },
      { total: true, name: '合計', sales: 2009300, yoy: 6.5, diff: 122147, gm: 2.1 },
    ];
    let zebra = 0;
    const tr = rows.map((r) => {
      const cls = r.g ? 'group' : r.total ? 'total' : (zebra++ % 2 === 1 ? 'zebra' : '') + (r.selected ? ' selected' : '');
      const name = r.g || r.total ? esc(r.name) : `<span>${esc(r.name)}</span>`;
      const j = r.total ? null : judgeStatus(r);
      // 判定の理由になったセルは、その状態の文字色で示す
      const why = (cell) => (j && j.cell === cell ? ` why ${j.status}` : '');
      const status = j ? `<span class="status-cell"><span class="pill ${j.status}" title="${esc(`${j.st}: ${j.reason}`)}">${esc(j.st)}</span>${j.short ? `<span class="status-why">${esc(j.short)}</span>` : ''}</span>` : '';
      const gm = r.gm == null ? '<td class="num nodata">—</td>' : `<td class="num${why('gm')}">${r.gm.toFixed(1)}</td>`;
      return `<tr class="${cls.trim()}"><td class="${r.g || r.total ? '' : 'indent'}">${name}</td><td class="num">${fmt(r.sales)}</td><td class="num ${r.yoy < 0 ? 'neg' : 'pos'}${why('yoy')}">${signed(r.yoy, '%')}</td><td class="num ${r.diff < 0 ? 'neg' : 'pos'}">${r.diff < 0 ? '-' : '+'}${fmt(Math.abs(r.diff))}</td>${gm}<td>${status}</td></tr>`;
    }).join('');
    return `<table class="dash-table"><thead><tr><th class="main">部門</th><th class="main">売上高</th><th class="main">前年比</th><th class="main">前年差</th><th class="main">粗利率</th><th class="main">状態</th></tr><tr><th class="sub"></th><th class="sub">千円</th><th class="sub">%</th><th class="sub">千円</th><th class="sub">%</th><th class="sub"></th></tr></thead><tbody>${tr}</tbody></table><p class="table-note">${esc(STATUS_NOTE)}</p>`;
  }

  function kpi(R, label, value, unit, delta, vs) {
    const cls = delta >= 0 ? 'pos' : 'neg';
    return `<div class="dash-card kpi"><div class="kpi-label">${esc(label)}</div><div class="kpi-value tnum">${esc(value)}<span class="unit">${esc(unit)}</span></div><div class="kpi-delta"><span class="d ${cls}">${signed(delta, vs.indexOf('pt') >= 0 ? 'pt' : '%')}</span><span class="vs">${esc(vs)}</span></div>${sparkline(R)}</div>`;
  }

  function card(title, sub, body, cls) {
    return `<div class="dash-card${cls ? ` ${cls}` : ''}"><div class="card-head"><span class="card-title">${esc(title)}</span><span class="card-sub" title="${esc(sub)}">${esc(sub)}</span><span class="card-hint">i</span></div>${body}</div>`;
  }

  function styleVars(R, S) {
    const ly = S.layout || {};
    const ty = S.typography || {};
    const sz = ty.sizes || {};
    const rd = ly.radius || {};
    const bd = ly.bands || {};
    const vars = Object.assign({}, R.flat, {
      '--ds-font-family': DSB.fonts.stack(ty.family || 'Noto Sans JP').replace(/"/g, "'"),
      '--ds-fs-body': `${sz.body || 14}px`,
      '--ds-fs-kpi-value': `${sz.kpiValue || 32}px`,
      '--ds-fs-kpi-label': `${sz.kpiLabel || 13}px`,
      '--ds-outer': `${ly.outer != null ? ly.outer : 24}px`,
      '--ds-gap': `${ly.gap != null ? ly.gap : 16}px`,
      '--ds-radius-card': `${rd.card != null ? rd.card : 8}px`,
      '--ds-radius-element': `${rd.element != null ? rd.element : 6}px`,
      '--ds-radius-badge': `${rd.badge != null ? rd.badge : 4}px`,
      '--ds-band-header': `${bd.header || 64}px`,
      '--ds-band-control': `${bd.control || 48}px`,
      '--ds-band-footer': `${bd.footer || 32}px`,
      '--ds-shadow': ly.shadow === 'soft' ? '0 1px 3px rgba(0,0,0,.08), 0 1px 2px rgba(0,0,0,.05)' : 'none',
    });
    return Object.keys(vars).map((k) => `${k}:${vars[k]}`).join(';');
  }

  function html(R, S) {
    const name = (S.meta && S.meta.name) || 'ダッシュボード';
    const width = (S.layout && S.layout.width) || 1700;
    return `<div class="dash" style="${styleVars(R, S)};width:${width}px">
<header class="dash-header"><span class="dash-logo"></span><span class="dash-sep"></span><span class="dash-title">売上分析ダッシュボード</span><span class="dash-desc">対象エリアの売上を前年・目標と比べて把握する</span><span class="dash-meta">データ 2026-04 〜 2026-09<br>更新 ${esc((S.meta && S.meta.updated) || '')}</span></header>
<div class="dash-control"><span class="dash-btn on">全社</span><span class="dash-btn">東日本</span><span class="dash-btn">西日本</span><span class="dash-btn disabled">海外</span><span class="dash-filter">期間<b>2026-04 〜 09</b></span><span class="dash-filter">部門<b>すべて</b></span><span class="dash-link">定義と出典を見る</span></div>
<div class="dash-body">
<div class="dash-row kpis">${kpi(R, '売上高', '1,284', '百万円', 4.2, '前年比')}${kpi(R, '粗利率', '31.5', '%', -0.8, '前年比 pt')}${kpi(R, '客数', '182,400', '人', 2.1, '前年比')}${kpi(R, '客単価', '7,040', '円', 2.0, '前年比')}</div>
<div class="dash-row three">${card('店舗別売上', '上位7店舗（百万円）', rankingChart(R))}${card('月次売上推移', '当年・前年・目標（百万円）', lineChart(R))}${card('カテゴリ別構成比', 'エリア別（%）', stackedChart(R))}</div>
<div class="dash-row three">${card('月次売上 当年 vs 前年', '二重軸: 前年に当年を重ねる（百万円）', curPrevBars(R))}${card('店舗別 目標達成率', '目標 = 100%', achieveChart(R))}${card('店舗別 前年差', '売上の前年比増減（%）', divergingChart(R))}</div>
<div class="dash-row three">${card('売上と粗利率', '二重軸: 棒と線', dualAxisChart(R))}${card('曜日 × 時間帯の客数', '週あたり平均（人）', heatmap(R))}${card('商品 × エリア 指数', '全社平均 = 100', scaleMatrix(R))}</div>
<div class="dash-row">${card('部門別売上明細', '2026年9月', detailTable(R))}</div>
</div>
<footer class="dash-footer"><span>出典: 社内販売データ（表示値はダミー）</span><span>${esc(name)}</span></footer>
</div>`;
  }

  DSB.preview = { html, styleVars };
})();
