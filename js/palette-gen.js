// 派生パレットの生成: 連続・発散・段階5・極薄・濃淡・候補・並び順。計算は OKLCH
// opts.dark = true のとき（暗い面の配色）は「面に近い側が暗く、遠い側が明るい」向きで生成する
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // 単色の連続ランプ（面に近い側 → 遠い側）。基準色を該当段に実値で挿入する
  function sequential(baseHex, steps, opts) {
    opts = opts || {};
    const base = C.oklchFromHex(baseHex);
    const n = clamp(Math.round(steps || 8), 2, 12);
    let L0, L1;
    if (opts.dark) {
      L0 = clamp((opts.surfaceL != null ? opts.surfaceL : 0.2) + 0.1, 0.2, Math.max(0.21, base.L - 0.04));
      L1 = clamp(base.L + (opts.darkDelta != null ? opts.darkDelta : 0.22), Math.min(0.92, base.L + 0.04), 0.92);
    } else {
      L0 = opts.lightEnd != null ? opts.lightEnd : 0.965;
      L1 = clamp(base.L - (opts.darkDelta != null ? opts.darkDelta : 0.2), 0.2, Math.max(0.21, base.L - 0.04));
    }
    const C0 = Math.min(base.C * 0.25, 0.05);
    const C1 = base.C * 0.85;
    const seg1 = Math.max(1e-6, Math.abs(L0 - base.L));
    const seg2 = Math.max(1e-6, Math.abs(base.L - L1));
    const out = [];
    let nearest = -1;
    let nearestD = Infinity;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const L = L0 + (L1 - L0) * t;
      const d = Math.abs(L - L0);
      let chroma;
      if (d <= seg1) chroma = C0 + (base.C - C0) * Math.pow(d / seg1, 0.9);
      else chroma = base.C + (C1 - base.C) * clamp((d - seg1) / seg2, 0, 1);
      out.push(C.hexFromOklch({ L, C: chroma, h: base.h }));
      const dd = Math.abs(L - base.L);
      if (dd < nearestD) { nearestD = dd; nearest = i; }
    }
    // 基準色の実値を挿入する。隣の段と明度が近づきすぎる（ΔL 0.06 未満）場合は生成値のままにする
    if (opts.insertBase !== false && nearest > 0 && nearest < n - 1) {
      const step = Math.abs(L1 - L0) / (n - 1);
      if (step - nearestD >= 0.06) out[nearest] = C.normalizeHex(baseHex);
    }
    return out;
  }

  // 負極を正極と同じ明度に補正する（彩度は sRGB に収まる上限）
  function matchLightness(hex, refHex) {
    const ref = C.oklchFromHex(refHex);
    const c = C.oklchFromHex(hex);
    return C.hexFromOklch({ L: ref.L, C: Math.max(c.C, 0.12), h: c.h });
  }

  // 片腕（中央側→極側→その先）。m=2:[light,pole] m=3:[light,pole,ext] m=4:[pale,light,pole,ext]
  function arm(poleHex, m, dark) {
    const p = C.oklchFromHex(poleHex);
    const paleL = dark ? 0.3 : 0.93;
    const pale = C.hexFromOklch({ L: paleL, C: p.C * 0.22, h: p.h });
    const light = C.hexFromOklch({ L: p.L + (paleL - p.L) * 0.55, C: p.C * 0.8, h: p.h });
    const ext = C.hexFromOklch({ L: dark ? Math.min(0.92, p.L + 0.14) : Math.max(0.2, p.L - 0.14), C: p.C * 0.95, h: p.h });
    const pole = C.normalizeHex(poleHex);
    if (m <= 1) return [pole];
    if (m === 2) return [light, pole];
    if (m === 3) return [light, pole, ext];
    return [pale, light, pole, ext];
  }

  // 発散: [負の極側 ... 負の淡色, 中央, 正の淡色 ... 正の極側]
  function diverging(negHex, posHex, midHex, steps, opts) {
    const dark = !!(opts && opts.dark);
    const n = [5, 7, 9].includes(steps) ? steps : 9;
    const m = (n - 1) / 2;
    const neg = matchLightness(negHex, posHex);
    return arm(neg, m, dark).reverse().concat([C.normalizeHex(midHex)], arm(posHex, m, dark));
  }

  // 段階5: [正の極, 正の淡色, 中央グレー, 負の淡色, 負の極]（強い→弱い）
  function scale5(negHex, posHex, opts) {
    const dark = !!(opts && opts.dark);
    const p = C.oklchFromHex(posHex);
    const neg = matchLightness(negHex, posHex);
    const q = C.oklchFromHex(neg);
    const lightL = dark ? 0.46 : 0.76;
    const midL = dark ? 0.38 : 0.84;
    return [
      C.normalizeHex(posHex),
      C.hexFromOklch({ L: lightL, C: p.C * 0.55, h: p.h }),
      C.hexFromOklch({ L: midL, C: 0.01, h: p.h }),
      C.hexFromOklch({ L: lightL, C: q.C * 0.55, h: q.h }),
      neg,
    ];
  }

  // 発散の背景用 極薄5段: [負の薄2, 負の薄1, 中央, 正の薄1, 正の薄2]
  function pale5(negHex, posHex, midHex, opts) {
    const dark = !!(opts && opts.dark);
    const neg = matchLightness(negHex, posHex);
    const mid = C.normalizeHex(midHex);
    if (dark) return [C.mix(mid, neg, 0.38), C.mix(mid, neg, 0.22), mid, C.mix(mid, posHex, 0.22), C.mix(mid, posHex, 0.38)];
    const p = C.oklchFromHex(posHex);
    const q = C.oklchFromHex(neg);
    return [
      C.hexFromOklch({ L: 0.88, C: q.C * 0.3, h: q.h }),
      C.hexFromOklch({ L: 0.93, C: q.C * 0.18, h: q.h }),
      mid,
      C.hexFromOklch({ L: 0.93, C: p.C * 0.18, h: p.h }),
      C.hexFromOklch({ L: 0.88, C: p.C * 0.3, h: p.h }),
    ];
  }

  // カテゴリ色の濃淡（内訳・背景用の light と強調用の dark）。暗い面では light が暗い側、dark が明るい側になる
  function shades(hex, opts) {
    const dark = !!(opts && opts.dark);
    const c = C.oklchFromHex(hex);
    if (dark) {
      return {
        light: C.hexFromOklch({ L: 0.36, C: c.C * 0.45, h: c.h }),
        dark: C.hexFromOklch({ L: Math.min(0.9, c.L + 0.12), C: c.C, h: c.h }),
      };
    }
    return {
      light: C.hexFromOklch({ L: 0.88, C: c.C * 0.35, h: c.h }),
      dark: C.hexFromOklch({ L: Math.max(0.2, c.L - 0.12), C: c.C, h: c.h }),
    };
  }

  // primary の色相を起点に n 色を等間隔に置いた候補（たたき台）
  function candidates(primaryHex, n) {
    const p = C.oklchFromHex(primaryHex);
    const count = clamp(n || 6, 2, 8);
    const L = clamp(p.L, 0.5, 0.68);
    const chroma = clamp(p.C, 0.12, 0.18);
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(i === 0 ? C.normalizeHex(primaryHex) : C.hexFromOklch({ L, C: chroma, h: (p.h + (360 / count) * i) % 360 }));
    }
    return out;
  }

  // 明度を揃える
  function equalize(hexes, L) {
    return hexes.map((h) => C.withLightness(h, L));
  }

  // 補色（発散の負極が未指定のときの既定）
  function opposite(hex) {
    const c = C.oklchFromHex(hex);
    return C.hexFromOklch({ L: c.L, C: Math.max(c.C, 0.14), h: (c.h + 180) % 360 });
  }

  // 隣り合う色の色差（ΔE）の最小値が最大になる並び順（先頭は固定）
  function bestOrder(hexes, keepFirst) {
    const n = hexes.length;
    if (n <= 2) return hexes.slice();
    const idx = hexes.map((_, i) => i);
    const d = idx.map(() => idx.map(() => 0));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i === j) continue;
      d[i][j] = C.deltaE(hexes[i], hexes[j]);
    }
    let best = null;
    let bestScore = -1;
    const rest = keepFirst === false ? idx : idx.slice(1);
    const head = keepFirst === false ? [] : [0];
    const permute = (arr, acc) => {
      if (!arr.length) {
        const order = head.concat(acc);
        let score = Infinity;
        for (let k = 1; k < order.length; k++) score = Math.min(score, d[order[k - 1]][order[k]]);
        if (score > bestScore) { bestScore = score; best = order; }
        return;
      }
      for (let i = 0; i < arr.length; i++) permute(arr.slice(0, i).concat(arr.slice(i + 1)), acc.concat([arr[i]]));
    };
    permute(rest, []);
    return best.map((i) => hexes[i]);
  }

  DSB.palette = { sequential, diverging, scale5, pale5, shades, candidates, equalize, matchLightness, opposite, bestOrder };
})();
