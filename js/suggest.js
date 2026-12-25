// NG の検査に対する推奨の色。色相を保ったまま、明るさか鮮やかさだけを動かして基準を満たす色を探す
// checks.run の結果（細かい検査）に suggestions を付け、編集パネル・チェックタブ・文書で使う
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const NORMAL_FLOOR = 15.0;
  const MARGIN = 0.5; // 境目ぎりぎりにならないよう、色差は少し余裕を持たせる

  const nameOfTarget = (R, target) => {
    if (target.type === 'token') return DSB.schema.nameOf(target.key);
    const c = R.categorical[target.index];
    return `系列 ${target.index + 1} 色目${c && c.name ? `（${c.name}）` : ''}`;
  };

  // 文字・線: 置かれるすべての面の上で基準のコントラストに届くまで、明るさを動かす
  function forContrast(d) {
    const c = C.oklchFromHex(d.from);
    const darkBg = d.bgs.every((b) => C.relativeLuminance(b) <= 0.18);
    for (let i = 1; i <= 80; i++) {
      const L = darkBg ? c.L + i * 0.01 : c.L - i * 0.01;
      if (L < 0.02 || L > 0.99) break;
      const hex = C.hexFromOklch({ L, C: c.C, h: c.h });
      if (d.bgs.every((b) => C.contrast(hex, b) >= d.min)) return hex;
    }
    return null;
  }

  // 2色の区別: 動かす側の明るさを、相手から離れる向きに最小限だけ動かす
  function forPair(d) {
    const c = C.oklchFromHex(d.from);
    // 反対色は主役色と対になる色なので、明るさだけでなく色相も赤系に寄せた候補を先に試す
    if (d.key === 'opposite') {
      const red = C.hexFromOklch({ L: Math.min(0.62, Math.max(0.5, c.L)), C: Math.max(c.C, 0.17), h: 27 });
      if (C.deltaE(red, d.against) >= NORMAL_FLOOR + MARGIN) return red;
    }
    const ok = (hex) => C.deltaE(hex, d.against) >= NORMAL_FLOOR + MARGIN
      && (!d.minDL || Math.abs(C.oklchFromHex(hex).L - C.oklchFromHex(d.against).L) >= d.minDL);
    for (let i = 1; i <= 60; i++) {
      for (const dir of [1, -1]) {
        const L = c.L + dir * i * 0.01;
        if (L < 0.15 || L > 0.92) continue;
        const hex = C.hexFromOklch({ L, C: c.C, h: c.h });
        if (ok(hex)) return hex;
      }
    }
    return null;
  }

  // 系列の色: 明るさを範囲の内側へ、鮮やかさを下限以上へ（両方の NG は1つの推奨にまとめる）
  // 隣り合う系列の色と見分けにくくならない候補を、元の色に近い順に探す
  function forCategorical(hex, fixes, neighbors) {
    const c = C.oklchFromHex(hex);
    const gray = c.C < 0.02; // ほぼ無彩色は色相が決まらないので、鮮やかさは動かさない（明るさだけ直す）
    const lo = fixes.band ? fixes.band[0] + 0.01 : 0.05;
    const hi = fixes.band ? fixes.band[1] - 0.01 : 0.97;
    const baseL = Math.min(hi, Math.max(lo, c.L));
    // 鮮やかさは下限をわずかに超えるところから試し、元の色の印象を残す
    const baseC = fixes.chroma && !gray ? Math.max(c.C, fixes.chroma + 0.006) : c.C;
    const sepOk = (h) => neighbors.every((n) => C.deltaE(h, n) >= NORMAL_FLOOR + MARGIN);
    let first = null;
    for (let k = 0; k <= 30; k++) {
      const Ls = k === 0 ? [baseL] : [baseL + k * 0.01, baseL - k * 0.01];
      for (const L of Ls) {
        if (L < lo || L > hi) continue;
        for (const dC of [0, 0.02, 0.04]) {
          if (dC && (gray || !fixes.chroma)) continue;
          const h = C.hexFromOklch({ L, C: baseC + dC, h: c.h });
          if (!first) first = h;
          if (sepOk(h)) return h.toUpperCase() === String(hex).toUpperCase() ? null : h;
        }
      }
    }
    return first && first.toUpperCase() !== String(hex).toUpperCase() ? first : null;
  }

  // checks.run の結果に推奨を付ける。戻り値は推奨の一覧（重複なし）
  function attach(R, result, depth) {
    const list = [];
    const add = (part, target, from, to) => {
      if (!to || String(to).toUpperCase() === String(from).toUpperCase()) return;
      const s = { target, from, to: to.toUpperCase(), label: nameOfTarget(R, target), id: target.type === 'token' ? `token:${target.key}` : `cat:${target.index}` };
      (part.suggestions = part.suggestions || []).push(s);
      if (!list.some((x) => x.id === s.id)) list.push(s);
    };
    const parts = DSB.checks.parts(result).filter((p) => p.state === 'fail' && p.suggestData);
    // 系列の色は、明るさと鮮やかさの NG を色ごとにまとめてから計算する
    const catFix = {};
    parts.filter((p) => p.suggestData.type === 'cat').forEach((p) => p.suggestData.hexes.forEach((hex) => {
      const i = R.categorical.findIndex((c) => c.hex.toUpperCase() === hex.toUpperCase());
      if (i < 0) return;
      catFix[i] = Object.assign(catFix[i] || {}, p.suggestData.band ? { band: p.suggestData.band } : {}, p.suggestData.chroma ? { chroma: p.suggestData.chroma } : {});
      (catFix[i].parts = catFix[i].parts || []).push(p);
    }));
    Object.keys(catFix).forEach((i) => {
      const hex = R.categorical[i].hex;
      const n = Number(i);
      const neighbors = [R.categorical[n - 1], R.categorical[n + 1]].filter(Boolean).map((c) => c.hex);
      const to = forCategorical(hex, catFix[i], neighbors);
      catFix[i].parts.forEach((p) => add(p, { type: 'cat', index: Number(i) }, hex, to));
    });
    const derived = [];
    parts.forEach((p) => {
      const d = p.suggestData;
      if (d.type !== 'contrast' && d.type !== 'pair') return;
      const to = d.type === 'contrast' ? forContrast(d) : forPair(d);
      // 自動で決まる色（他の色から作られる色）は、あとで確かめてから推奨する
      if (R.auto[d.key] && R.source) derived.push({ p, d, to });
      else add(p, { type: 'token', key: d.key }, d.from, to);
    });
    if (derived.length) {
      let still = null;
      // 手で決める色の推奨を当てた状態で検査し直し、まだ NG の自動の色だけ推奨する
      if (list.length && !depth) {
        const S2 = JSON.parse(JSON.stringify(R.source));
        list.forEach((x) => applyTo(S2, x.target, x.to));
        const R2 = DSB.resolve(S2);
        const res2 = DSB.checks.run(R2, { noSuggest: true });
        still = new Set(DSB.checks.parts(res2).filter((q) => q.state === 'fail' && q.suggestData && q.suggestData.key).map((q) => q.suggestData.key));
      }
      derived.forEach(({ p, d, to }) => { if (!still || still.has(d.key)) add(p, { type: 'token', key: d.key }, d.from, to); });
    }
    // 観点（まとめた行）にも、中の検査の推奨を集める
    result.groups.forEach((g) => g.items.forEach((x) => {
      if (!x.parts) return;
      const all = [];
      x.parts.forEach((p) => (p.suggestions || []).forEach((s) => { if (!all.some((y) => y.id === s.id)) all.push(s); }));
      if (all.length) x.suggestions = all;
    }));
    return list;
  }

  // 設定データ（コピー）に推奨の色を書き込む
  function applyTo(S, target, hex) {
    if (target.type === 'cat') { if (S.colors.categorical[target.index]) S.colors.categorical[target.index].hex = hex; return; }
    const def = DSB.schema.byKey[target.key];
    if (def) { S.colors[def.group] = S.colors[def.group] || {}; S.colors[def.group][def.key] = hex; }
  }
  // 推奨の色を設定に反映する（元に戻すで取り消せる）
  function apply(target, hex) {
    if (target.type === 'cat') {
      DSB.store.update((s) => { if (s.colors.categorical[target.index]) s.colors.categorical[target.index].hex = hex; });
      return;
    }
    const def = DSB.schema.byKey[target.key];
    if (def) DSB.store.set(`colors.${def.group}.${def.key}`, hex);
  }
  const parseTarget = (id) => {
    const [type, v] = String(id).split(':');
    return type === 'cat' ? { type: 'cat', index: Number(v) } : { type: 'token', key: v };
  };

  // 推奨の表示: 「推奨 名前 今の色 → 推奨の色 HEX [この色にする]」。button なしは文書用
  function html(list, opts) {
    const o = opts || {};
    return (list || []).map((s) => `<span class="sg"><span class="sg-k">推奨</span>${o.name === false ? '' : `<span class="sg-name">${esc(s.label)}</span>`}<i class="sg-chip" style="background:${s.from}" title="今の色 ${s.from}"></i><span class="sg-arrow">→</span><i class="sg-chip" style="background:${s.to}"></i><code>${s.to}</code>${o.button ? `<button type="button" class="sg-apply" data-action="apply-suggest" data-sid="${s.id}" data-hex="${s.to}">この色にする</button>` : ''}</span>`).join('');
  }

  DSB.suggest = { attach, apply, parseTarget, html };
})();
