// 色計算ユーティリティ: sRGB / OKLab / OKLCH 変換、コントラスト比、色差
window.DSB = window.DSB || {};
(function () {
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  // "#abc" / "abcdef" / "#ABCDEF" を "#ABCDEF" に正規化。不正なら null
  function normalizeHex(input) {
    if (typeof input !== 'string') return null;
    let h = input.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return '#' + h.toUpperCase();
  }

  function hexToRgb(hex) {
    const h = normalizeHex(hex) || '#000000';
    return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }

  function rgbToHex(rgb) {
    return '#' + rgb.map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const linearToSrgb = (c) => {
    c = clamp01(c);
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  };

  const linearFromHex = (hex) => hexToRgb(hex).map(srgbToLinear);
  const hexFromLinear = (lin) => rgbToHex(lin.map(linearToSrgb));

  function relativeLuminance(hex) {
    const [r, g, b] = linearFromHex(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  // WCAG コントラスト比
  function contrast(a, b) {
    const la = relativeLuminance(a);
    const lb = relativeLuminance(b);
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  // ---- OKLab / OKLCH ----
  function oklabFromLinear([r, g, b]) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  function linearFromOklab([L, a, b]) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }

  function oklchFromHex(hex) {
    const [L, a, b] = oklabFromLinear(linearFromHex(hex));
    const C = Math.hypot(a, b);
    let h = (Math.atan2(b, a) * 180) / Math.PI;
    if (h < 0) h += 360;
    return { L, C, h };
  }

  function inGamut(lin) {
    return lin.every((v) => v >= -0.0005 && v <= 1.0005);
  }

  // OKLCH -> hex。sRGB に収まらない場合は彩度を落として収める
  function hexFromOklch({ L, C, h }) {
    const rad = (h * Math.PI) / 180;
    let c = Math.max(0, C);
    const Lc = clamp01(L);
    let lin = linearFromOklab([Lc, c * Math.cos(rad), c * Math.sin(rad)]);
    if (inGamut(lin)) return hexFromLinear(lin);
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      lin = linearFromOklab([Lc, mid * Math.cos(rad), mid * Math.sin(rad)]);
      if (inGamut(lin)) lo = mid;
      else hi = mid;
    }
    lin = linearFromOklab([Lc, lo * Math.cos(rad), lo * Math.sin(rad)]);
    return hexFromLinear(lin);
  }

  // OKLab 空間での混色 (t=0 で a、t=1 で b)
  function mix(hexA, hexB, t) {
    const a = oklabFromLinear(linearFromHex(hexA));
    const b = oklabFromLinear(linearFromHex(hexB));
    const m = a.map((v, i) => v + (b[i] - v) * t);
    return hexFromLinear(linearFromOklab(m));
  }

  function adjustLightness(hex, delta) {
    const c = oklchFromHex(hex);
    return hexFromOklch({ L: c.L + delta, C: c.C, h: c.h });
  }

  function withLightness(hex, L) {
    const c = oklchFromHex(hex);
    return hexFromOklch({ L, C: c.C, h: c.h });
  }

  // OKLab ユークリッド距離 x100
  function deltaE(hexA, hexB) {
    const a = oklab(hexA);
    const b = oklab(hexB);
    return 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }

  // 背景色に対して読みやすい文字色。白・指定インク・補助候補（ダーク配色では bg）のうちコントラストが最大のもの
  function textOn(bgHex, inkHex, altHex) {
    const candidates = ['#FFFFFF', inkHex || '#1F2937', altHex].filter(Boolean);
    let best = candidates[0];
    let bestC = -1;
    candidates.forEach((c) => { const r = contrast(bgHex, c); if (r > bestC + 1e-9) { bestC = r; best = c; } });
    return best;
  }

  function wcagLevel(ratio, largeText) {
    if (ratio >= 7) return 'AAA';
    if (ratio >= 4.5) return 'AA';
    if (ratio >= 3) return largeText ? 'AA (大)' : '大文字のみ';
    return 'NG';
  }

  // 色相を保ったまま、背景に対して指定のコントラストを満たすまで暗く（暗い背景では明るく）する
  function ensureContrast(hex, bgHex, ratio) {
    const target = ratio || 4.5;
    if (contrast(hex, bgHex) >= target) return normalizeHex(hex);
    const c = oklchFromHex(hex);
    const toDark = relativeLuminance(bgHex) > 0.18;
    let best = normalizeHex(hex);
    for (let i = 1; i <= 60; i++) {
      const L = toDark ? c.L - i * 0.01 : c.L + i * 0.01;
      if (L < 0.05 || L > 0.98) break;
      best = hexFromOklch({ L, C: c.C, h: c.h });
      if (contrast(best, bgHex) >= target) return best;
    }
    return best;
  }

  const oklab = (hex) => oklabFromLinear(linearFromHex(hex));
  const hexFromOklab = (lab) => hexFromLinear(linearFromOklab(lab));

  DSB.color = {
    normalizeHex, hexToRgb, rgbToHex, linearFromHex, hexFromLinear, oklab, hexFromOklab, ensureContrast,
    relativeLuminance, contrast, oklchFromHex, hexFromOklch, mix,
    adjustLightness, withLightness, deltaE,
    textOn, wcagLevel,
  };
})();
