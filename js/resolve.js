// 契約 JSON（state）から、すべての色を確定させる（自動導出の解決）
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const P = DSB.palette;
  const schema = DSB.schema;
  const FALLBACK = '#888888';

  const norm = (v) => (typeof v === 'string' ? C.normalizeHex(v) : null);
  const clampInt = (v, lo, hi, dflt) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
  };

  function readToken(S, def) {
    const group = S.colors && S.colors[def.group];
    return group ? norm(group[def.key]) : null;
  }

  // トークン参照（'primary' や 'cat2'）を hex に解決する
  function lookupRef(ref, t, categorical) {
    if (!ref) return null;
    if (t[ref]) return t[ref];
    const m = /^cat(\d)$/.exec(ref);
    if (m) {
      const c = categorical[Number(m[1]) - 1];
      return c ? c.hex : null;
    }
    return null;
  }

  function resolve(S) {
    const t = {};
    const auto = {};
    schema.tokens.forEach((def) => {
      const v = readToken(S, def);
      if (v) t[def.key] = v;
    });
    for (let pass = 0; pass < 8; pass++) {
      let progress = false;
      schema.tokens.forEach((def) => {
        if (t[def.key] || !def.derive) return;
        const v = def.derive(t);
        if (v) {
          t[def.key] = C.normalizeHex(v) || FALLBACK;
          auto[def.key] = true;
          progress = true;
        }
      });
      if (!progress) break;
    }
    schema.tokens.forEach((def) => {
      if (!t[def.key]) { t[def.key] = FALLBACK; auto[def.key] = true; }
    });

    const col = S.colors || {};
    const isDark = C.relativeLuminance(t.surface) < 0.3;
    const genOpts = { dark: isDark, surfaceL: C.oklchFromHex(t.surface).L };

    // カテゴリ色（2〜8。最低1色は primary で補う）
    let categorical = (Array.isArray(col.categorical) ? col.categorical : [])
      .map((c) => (typeof c === 'string' ? { hex: c, name: '' } : c))
      .filter((c) => c && norm(c.hex))
      .slice(0, 8)
      .map((c, i) => {
        const hex = norm(c.hex);
        const sh = P.shades(hex, genOpts);
        return { hex, name: String(c.name || '').trim() || `系列${i + 1}`, light: sh.light, dark: sh.dark };
      });
    if (categorical.length === 0) {
      const sh = P.shades(t.primary, genOpts);
      categorical = [{ hex: t.primary, name: '系列1', light: sh.light, dark: sh.dark }];
    }

    // 固定した段（pins）を反映する。
    // interpolate=true のとき: 自動生成の形は保ったまま、固定した段での「生成値との差分」を隣の基準点に向けてなだらかに広げる。
    // 基準点（差分ゼロ）は両端と keep で指定した段（発散では中央）。固定されていればその差分が基準になる
    const applyPins = (gen, pins, interpolate, keep) => {
      const n = gen.length;
      const out = gen.slice();
      const idx = Object.keys(pins || {}).map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < n && norm(pins[i]));
      if (!idx.length) return { colors: out, pinned: [] };
      idx.forEach((i) => { out[i] = norm(pins[i]); });
      if (interpolate) {
        const labs = gen.map((h) => C.oklab(h));
        const delta = {};
        [0, n - 1].concat(keep || []).forEach((i) => { if (i >= 0 && i < n) delta[i] = [0, 0, 0]; });
        idx.forEach((i) => { const p = C.oklab(out[i]); delta[i] = [p[0] - labs[i][0], p[1] - labs[i][1], p[2] - labs[i][2]]; });
        const anchors = Object.keys(delta).map(Number).sort((a, b) => a - b);
        for (let k = 0; k < anchors.length - 1; k++) {
          const a = anchors[k];
          const b = anchors[k + 1];
          for (let i = a + 1; i < b; i++) {
            const t = (i - a) / (b - a);
            const d = [0, 1, 2].map((c) => delta[a][c] * (1 - t) + delta[b][c] * t);
            out[i] = C.hexFromOklab([labs[i][0] + d[0], labs[i][1] + d[1], labs[i][2] + d[2]]);
          }
        }
      }
      return { colors: out, pinned: idx.sort((a, b) => a - b) };
    };

    // 画面に表示中の色（colors）があればそれを優先する。「更新」で計算し直すまで固定していない段も動かさない
    const cached = (cfg, n, computed, pins) => {
      const arr = Array.isArray(cfg.colors) && cfg.colors.length === n ? cfg.colors.map(norm) : null;
      if (!arr) return computed;
      const out = arr.map((c, i) => c || computed[i]);
      Object.keys(pins || {}).forEach((k) => { const i = Number(k); if (i >= 0 && i < n && norm(pins[k])) out[i] = norm(pins[k]); });
      return out;
    };

    // 連続: 基準色 → 段数 → 自動生成 → 固定した段で補間
    const seqCfg = col.sequential || {};
    const seqBase = norm(seqCfg.base) || t.primary;
    const seqSteps = clampInt(seqCfg.steps, 5, 9, 8);
    const seqGen = P.sequential(seqBase, seqSteps, genOpts);
    const seqRes = applyPins(seqGen, seqCfg.pins, true);
    const sequential = cached(seqCfg, seqSteps, seqRes.colors, seqCfg.pins);

    // 発散: 両極と中央 → 段数 → 自動生成 → 固定した段で補間
    const divCfg = col.diverging || {};
    const posPole = norm(divCfg.posPole) || t.primary;
    const negRaw = norm(divCfg.negPole) || t.opposite || P.opposite(posPole);
    const mid = norm(divCfg.mid) || t.bg;
    const divSteps = [5, 7, 9].includes(Number(divCfg.steps)) ? Number(divCfg.steps) : 9;
    const divGen = P.diverging(negRaw, posPole, mid, divSteps, genOpts);
    const divRes = applyPins(divGen, divCfg.pins, true, [(divSteps - 1) / 2]);
    const diverging = cached(divCfg, divSteps, divRes.colors, divCfg.pins);
    const negPole = P.matchLightness(negRaw, posPole);
    const divergingPale = P.pale5(negRaw, posPole, mid, genOpts);

    // 段階5: 両極から自動生成 → 固定した段は置き換え（離散なので補間しない）
    const scCfg = col.scale || {};
    const labelsIn = Array.isArray(scCfg.labels) ? scCfg.labels : [];
    const defaultLabels = ['強い', 'やや強い', '平均的', 'やや弱い', '弱い'];
    const labels = defaultLabels.map((d, i) => String(labelsIn[i] || d));
    const thIn = Array.isArray(scCfg.thresholds) ? scCfg.thresholds.map(Number).filter(Number.isFinite) : [];
    const thresholds = thIn.length === 4 ? thIn : [130, 110, 90, 70];
    const scRes = applyPins(P.scale5(negRaw, posPole, genOpts), scCfg.pins, false);
    const scaleColors = cached(scCfg, 5, scRes.colors, scCfg.pins);

    const focus = t.primary;
    const total = t.neutral;

    const assignments = (Array.isArray(S.assignments) ? S.assignments : []).map((a) => ({
      label: String((a && a.label) || ''),
      token: String((a && a.token) || ''),
      note: String((a && a.note) || ''),
      hex: lookupRef(a && a.token, t, categorical),
    }));

    // グラフの色の当て方: 行ごとに、表示用の色（hex）と、帯で見せる色の並び（colors）を確定する
    const specialColors = { categorical: categorical.map((c) => c.hex), sequential, diverging, scale: scaleColors };
    // 色・線種が空の行は自動: 既定の当て方を使う（色の中身は前の手順で決めたトークンから来る）
    const roleDefaults = schema.defaultRoles();
    const savedRoles = Array.isArray(S.chartRoles) ? S.chartRoles : [];
    const rolesList = roleDefaults.map((d) => {
      const r = savedRoles.find((x) => x && x.id === d.id) || {};
      const colorAuto = !r.color;
      const lineAuto = r.line == null;
      const color = String(colorAuto ? d.color : r.color);
      const colors = specialColors[color] || null;
      const hex = colors ? colors[0] : color === 'same' ? null : (t[color] || null);
      return { id: d.id, chart: d.chart, element: d.element, color, line: (lineAuto ? d.line : r.line) || '', colorAuto, lineAuto, hex, colors, label: schema.roleSpecial[color] || (schema.byKey[color] ? schema.byKey[color].name : color) };
    });
    const roles = {};
    rolesList.forEach((r) => { roles[r.id] = r; });
    // 「同じ色」は同じグラフの最初の行の色を引き継ぐ（二重軸の重ね）
    const roleHex = (id, fallback) => {
      const r = roles[id];
      if (!r) return fallback;
      if (r.color === 'same') return roles['dual-bar'] ? roles['dual-bar'].hex : fallback;
      return r.hex || fallback;
    };

    // CSS 変数のフラットマップ
    const flat = {};
    schema.tokens.forEach((def) => { flat[schema.cssVar(def.key)] = t[def.key]; });
    categorical.forEach((c, i) => {
      flat[`--ds-cat-${i + 1}`] = c.hex;
      flat[`--ds-cat-${i + 1}-light`] = c.light;
      flat[`--ds-cat-${i + 1}-dark`] = c.dark;
    });
    sequential.forEach((h, i) => { flat[`--ds-seq-${i + 1}`] = h; });
    diverging.forEach((h, i) => { flat[`--ds-div-${i + 1}`] = h; });
    divergingPale.forEach((h, i) => { flat[`--ds-div-pale-${i + 1}`] = h; });
    scaleColors.forEach((h, i) => { flat[`--ds-scale-${i + 1}`] = h; });
    flat['--ds-focus'] = focus;
    flat['--ds-total'] = total;

    return {
      source: S, // 元の設定データ（推奨の色を試すときに複製して使う）
      tokens: t,
      auto,
      categorical,
      sequential,
      diverging,
      divergingPale,
      scale: { labels, thresholds, colors: scaleColors },
      poles: { neg: negPole, negRaw, pos: posPole, mid },
      focus,
      total,
      assignments,
      roles,
      rolesList,
      roleHex,
      flat,
      modes: { sequential: seqRes.pinned.length ? 'manual' : 'auto', diverging: divRes.pinned.length ? 'manual' : 'auto', scale: scRes.pinned.length ? 'manual' : 'auto' },
      pinned: { sequential: seqRes.pinned, diverging: divRes.pinned, scale: scRes.pinned },
      // 「更新」を押したときの計算結果（固定した段を反映した自動値）
      computed: { sequential: seqRes.colors, diverging: divRes.colors, scale: scRes.colors },
      generated: { sequential: seqGen, diverging: divGen },
      isDark,
      genOpts,
    };
  }

  DSB.resolve = resolve;
  DSB.lookupRef = lookupRef;
})();
