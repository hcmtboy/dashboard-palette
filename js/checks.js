// 検証: 01 ベース / 02 グラフ / 03 文字 の目的別に並べる。カテゴリ色・ランプの検査は個別関数
// 閾値は dataviz スキルの validate_palette.js と同じ
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;

  const BAND = { light: [0.43, 0.77], dark: [0.48, 0.67] };
  const CHROMA_FLOOR = 0.1;
  const NORMAL_FLOOR = 15.0;
  const NORMAL_WARN = 8.0; // 淡色と中央: これ未満は NG、NORMAL_FLOOR までは注意
  const CONTRAST_MIN = 3.0;
  const ORDINAL_MIN_DL = 0.06;
  const ORDINAL_LIGHT_FLOOR = 2.0;

  const r1 = (n) => Math.round(n * 10) / 10;
  const r2 = (n) => Math.round(n * 100) / 100;

  function pairList(n, mode) {
    if (mode === 'all') {
      const out = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
      return out;
    }
    return Array.from({ length: Math.max(0, n - 1) }, (_, i) => [i, i + 1]);
  }

  // カテゴリ色の6チェック（計測できる 2〜5）
  function categorical(palette, opts) {
    const mode = opts.mode || 'light';
    const surface = opts.surface;
    const pairs = opts.pairs || 'adjacent';
    const [lo, hi] = BAND[mode];
    const report = [];
    let ok = true;

    const offband = palette.filter((h) => { const L = C.oklchFromHex(h).L; return L < lo || L > hi; });
    if (offband.length) ok = false;
    report.push({ name: '明るさの範囲', state: offband.length ? 'fail' : 'pass', detail: offband.length ? `明るさ（OKLCH L）が ${lo}〜${hi} の外: ${offband.join(', ')}` : `全 ${palette.length} 色が明るさ ${lo}〜${hi} の中`, fix: offband.length ? '明るさを範囲内へ寄せる（色相は保つ）' : '', suggestData: offband.length ? { type: 'cat', hexes: offband, band: [lo, hi] } : null, why: offband.length ? `${offband.length} 色の明るさが ${lo}〜${hi} の範囲の外。暗すぎる色と明るすぎる色が混ざると、どれが強調か分からなくなる` : '' });

    const lowc = palette.filter((h) => C.oklchFromHex(h).C < CHROMA_FLOOR);
    if (lowc.length) ok = false;
    report.push({ name: '鮮やかさの下限', state: lowc.length ? 'fail' : 'pass', detail: lowc.length ? `鮮やかさ（OKLCH C）が ${CHROMA_FLOOR} 未満でグレーに見える: ${lowc.join(', ')}` : `全 ${palette.length} 色が鮮やかさ ${CHROMA_FLOOR} 以上`, fix: lowc.length ? '鮮やかさを上げるか、グレーは「比較対象」の色に任せて系列から外す' : '', suggestData: lowc.length ? { type: 'cat', hexes: lowc, chroma: CHROMA_FLOOR } : null, why: lowc.length ? `${lowc.length} 色の鮮やかさが ${CHROMA_FLOOR} 未満で、系列の色ではなくグレーに見える` : '' });

    const list = pairList(palette.length, pairs);
    let nworst = null;
    list.forEach(([i, j]) => {
      const d = C.deltaE(palette[i], palette[j]);
      if (!nworst || d < nworst.d) nworst = { d, a: palette[i], b: palette[j] };
    });
    const nd = nworst ? nworst.d : 99;
    if (nd < NORMAL_FLOOR) ok = false;
    report.push({ name: pairs === 'all' ? '全ての組の分離' : '隣り合う色の分離', state: nd >= NORMAL_FLOOR ? 'pass' : 'fail', detail: nworst ? `最も近いペアの色差 ${r1(nd)}: ${nworst.a} と ${nworst.b}` : '対象なし', fix: nd >= NORMAL_FLOOR ? '' : `色差 ${NORMAL_FLOOR} 未満で見分けにくい。明るさか色相を離すか、並び順を入れ替える`, why: nd >= NORMAL_FLOOR ? '' : `最も近い組の色差が ${r1(nd)} で、基準の ${NORMAL_FLOOR} に届かない` });

    const low = palette.filter((h) => C.contrast(h, surface) < CONTRAST_MIN).map((h) => `${h}（${r2(C.contrast(h, surface))}:1）`);
    report.push({ name: '面に対するコントラスト', state: low.length ? 'warn' : 'pass', detail: low.length ? `3:1 未満: ${low.join(', ')}` : `全 ${palette.length} 色が ${CONTRAST_MIN}:1 以上`, fix: low.length ? '棒や面で使い、細い線や小さい文字には使わない。ラベルか表を併用する' : '', why: low.length ? `${low.length} 色が面に対して ${CONTRAST_MIN}:1 に届かない。太い棒や面なら見えるが、細い線や点では見えにくい` : '' });

    return { ok, report, pairs: list.map(([i, j]) => ({ i, j, normal: r1(C.deltaE(palette[i], palette[j])) })) };
  }

  // 順序のあるランプ（連続・発散の片腕）
  function ordinal(palette, opts) {
    const mode = opts.mode || 'light';
    const surface = opts.surface;
    const report = [];
    let ok = true;
    const Ls = palette.map((h) => C.oklchFromHex(h).L);

    const order = Ls.map((_, i) => i).sort((a, b) => Ls[a] - Ls[b]);
    const mono = order.every((v, i) => v === i) || order.every((v, i) => v === Ls.length - 1 - i);
    if (!mono) ok = false;
    report.push({ name: '明るさの並び', state: mono ? 'pass' : 'fail', detail: mono ? '薄い→濃いの順に並んでいる' : `順序が崩れている: 明るさ = ${Ls.map((l) => r2(l)).join(', ')}`, fix: mono ? '' : '明るさが逆転している段を入れ替えるか作り直す', why: mono ? '' : '明るさが途中で逆転していて、濃いほど大きいと読めない' });

    const thin = [];
    for (let i = 1; i < Ls.length; i++) { const g = Math.abs(Ls[i] - Ls[i - 1]); if (g < ORDINAL_MIN_DL) thin.push(`${palette[i - 1]} と ${palette[i]}（明るさの差 ${r2(g)}）`); }
    if (thin.length) ok = false;
    report.push({ name: '隣り合う段の明るさの差', state: thin.length ? 'fail' : 'pass', detail: thin.length ? `差が ${ORDINAL_MIN_DL} 未満: ${thin.join(', ')}` : `全ての隣り合う段で差が ${ORDINAL_MIN_DL} 以上`, fix: thin.length ? '段数を減らすか、両端の明るさの幅を広げる' : '', why: thin.length ? `${thin.length} か所で隣の段との明るさの差が ${ORDINAL_MIN_DL} に届かず、段の違いが見えない` : '' });

    const byL = palette.slice().sort((a, b) => C.oklchFromHex(a).L - C.oklchFromHex(b).L);
    const lightest = mode === 'light' ? byL[byL.length - 1] : byL[0];
    const cr = C.contrast(lightest, surface);
    report.push({ name: '淡い端のコントラスト', state: cr >= ORDINAL_LIGHT_FLOOR ? 'pass' : 'warn', detail: `${lightest} は面に対して ${r2(cr)}:1`, fix: cr >= ORDINAL_LIGHT_FLOOR ? '' : 'ヒートマップなど面の塗りでは可。離散のマークに使うときは淡い端を1段落とす', why: cr >= ORDINAL_LIGHT_FLOOR ? '' : `いちばん淡い段が面に対して ${r2(cr)}:1 で、${ORDINAL_LIGHT_FLOOR}:1 に届かない。背景に溶けて見える` });

    const hues = palette.filter((h) => C.oklchFromHex(h).C > 0.03).map((h) => C.oklchFromHex(h).h);
    let spread = hues.length ? Math.max(...hues) - Math.min(...hues) : 0;
    if (spread > 180) spread = 360 - spread;
    const oneHue = spread <= 40;
    report.push({ name: '単一色相', state: oneHue ? 'pass' : 'warn', detail: `色相の幅 ${Math.round(spread)}°`, fix: oneHue ? '' : '40° を超えている。意図した多色相ランプでなければ色相を揃える', why: oneHue ? '' : `色相の幅が ${Math.round(spread)}° で、40° を超えている。量の違いではなく別の種類に見えることがある` });

    return { ok, report };
  }

  function diverging(R, opts) {
    const d = R.diverging;
    const m = Math.floor(d.length / 2);
    const mid = d[m];
    const negArm = [mid].concat(d.slice(0, m).reverse());
    const posArm = [mid].concat(d.slice(m + 1));
    const neg = ordinal(negArm, opts);
    const pos = ordinal(posArm, opts);
    const report = [];
    let ok = neg.ok && pos.ok;
    const lp = C.oklchFromHex(R.poles.pos).L;
    const ln = C.oklchFromHex(d[0]).L;
    const lpEnd = C.oklchFromHex(d[d.length - 1]).L;
    const dl = Math.abs(ln - lpEnd);
    report.push({ name: '両端の明るさの一致', state: dl <= 0.06 ? 'pass' : 'warn', detail: `負側の端 ${r2(ln)} ／ 正側の端 ${r2(lpEnd)}（差 ${r2(dl)}）`, fix: dl <= 0.06 ? '' : '負の極を正の極と同じ明るさに補正する（自動生成では補正済み）', why: dl <= 0.06 ? '' : `両端の明るさの差が ${r2(dl)} で 0.06 を超える。片側だけ強く見え、増減の大きさが公平に読めない` });
    const hn = C.oklchFromHex(d[0]).h;
    const hp = C.oklchFromHex(d[d.length - 1]).h;
    let hd = Math.abs(hn - hp); if (hd > 180) hd = 360 - hd;
    report.push({ name: '両極の色相差', state: hd >= 60 ? 'pass' : 'warn', detail: `${Math.round(hd)}°`, fix: hd >= 60 ? '' : '同系色どうしでは中央が「ゼロ」に見えない。対向する色相を選ぶ', why: hd >= 60 ? '' : `両極の色相の差が ${Math.round(hd)}° で 60° 未満。プラスとマイナスが同じ系統の色に見える` });
    const midC = C.oklchFromHex(mid).C;
    report.push({ name: '中央の無彩色', state: midC <= 0.03 ? 'pass' : 'warn', detail: `中央 ${mid} の彩度 ${r2(midC)}`, fix: midC <= 0.03 ? '' : '中央はグレーか面の色にする', why: midC <= 0.03 ? '' : `中央の彩度が ${r2(midC)} で 0.03 を超える。ゼロ付近に色が付き、どちらかに偏って見える` });
    void lp;
    return { ok, report, neg, pos };
  }

  // 段階5は順序のあるスケールなので、ランプの検査（明度の単調性・隣接 ΔL）と両極の区別で判定する
  function scale(R, opts) {
    const colors = R.scale.colors;
    const report = [];
    let ok = true;
    const Ls = colors.map((h) => C.oklchFromHex(h).L);
    // 極と淡色は明度で区別する（暗い面では向きが逆になるので絶対値で見る）
    const dPos = Math.abs(Ls[0] - Ls[1]);
    const dNeg = Math.abs(Ls[4] - Ls[3]);
    const poleOk = dPos >= ORDINAL_MIN_DL && dNeg >= ORDINAL_MIN_DL;
    if (!poleOk) ok = false;
    report.push({ name: '極と淡色の明るさの差', state: poleOk ? 'pass' : 'fail', detail: `正側 ${r2(dPos)} ／ 負側 ${r2(dNeg)}`, fix: poleOk ? '' : `極と淡色の明るさの差を ${ORDINAL_MIN_DL} 以上にする`, why: poleOk ? '' : `極と淡色の明るさの差が ${ORDINAL_MIN_DL} に届かず、「強い」と「やや強い」が見分けにくい` });
    // 淡色と中央は明度が近くてもよい（色相で区別する設計）が、通常視で見分けられる差は要る
    const midPos = C.deltaE(colors[1], colors[2]);
    const midNeg = C.deltaE(colors[3], colors[2]);
    const midD = Math.min(midPos, midNeg);
    const midState = midD >= NORMAL_FLOOR ? 'pass' : midD >= NORMAL_WARN ? 'warn' : 'fail';
    if (midState === 'fail') ok = false;
    report.push({ name: '淡色と中央の区別', state: midState, detail: `色差 正側 ${r1(midPos)} ／ 負側 ${r1(midNeg)}（通常視）`, fix: midState === 'pass' ? '' : '淡色の鮮やかさを上げるか、中央グレーの明るさを離す', why: midState === 'warn' ? `淡色と中央の色差（小さい方）が ${r1(midD)}。${NORMAL_FLOOR} 以上なら OK、${NORMAL_WARN} 未満は NG で、その間のため注意` : midState === 'fail' ? `淡色と中央の色差（小さい方）が ${r1(midD)} で ${NORMAL_WARN} 未満。「やや強い」と「平均的」がほぼ同じ色に見える` : '' });
    const adj = [];
    for (let i = 1; i < colors.length; i++) adj.push({ a: colors[i - 1], b: colors[i], normal: r1(C.deltaE(colors[i - 1], colors[i])) });
    const poleD = C.deltaE(colors[0], colors[4]);
    report.push({ name: '両極の区別', state: poleD >= NORMAL_FLOOR ? 'pass' : 'fail', detail: `${colors[0]} と ${colors[4]} の色差 ${r1(poleD)}`, fix: poleD >= NORMAL_FLOOR ? '' : '正負の極の色相を離すか、明るさに差を付ける', why: poleD >= NORMAL_FLOOR ? '' : `両極の色差が ${r1(poleD)} で ${NORMAL_FLOOR} に届かず、プラスとマイナスが同じ色に見える` });
    if (poleD < NORMAL_FLOOR) ok = false;
    const low = colors.filter((h) => C.contrast(h, opts.surface) < CONTRAST_MIN);
    report.push({ name: '面に対するコントラスト', state: low.length ? 'warn' : 'pass', detail: low.length ? `3:1 未満: ${low.join(', ')}` : '全5色が 3:1 以上', fix: low.length ? '淡色と中央は面の塗りで使い、文字やマークには使わない' : '', why: low.length ? `${low.length} 色が面に対して ${CONTRAST_MIN}:1 に届かない。セルの塗りなら見えるが、点や線では見えにくい` : '' });
    return { ok, report, adjacent: adj };
  }

  // ---- 目的別のチェック（01 ベース / 02 グラフ / 03 文字） ----
  const nm = (k) => (DSB.schema.byKey[k] ? DSB.schema.byKey[k].name : k);
  const ratioItem = (name, fg, bgs, t, min, opts) => {
    // 置かれる面の中で最も厳しい組み合わせで判定する
    let worst = null;
    bgs.filter((b) => t[b]).forEach((b) => { const r = C.contrast(t[fg] || fg, t[b]); if (!worst || r < worst.r) worst = { r, b }; });
    const soft = opts && opts.soft;
    const state = worst.r >= min ? 'pass' : (soft || worst.r >= min * 0.67) ? 'warn' : 'fail';
    return {
      name, state,
      detail: `${r2(worst.r)}:1（最も厳しい面: ${nm(worst.b)}）／ 基準 ${min}:1`,
      why: state === 'pass' ? '' : state === 'warn' ? `${nm(worst.b)}の上で ${r2(worst.r)}:1。基準の ${min}:1 に届かない${soft ? '' : `（${r2(min * 0.67)}:1 未満なら NG）`}` : `${nm(worst.b)}の上で ${r2(worst.r)}:1。基準 ${min}:1 を大きく下回り、読めない人が出る`,
      fix: state === 'pass' ? '' : (opts && opts.fix) || `${nm(typeof fg === 'string' && t[fg] ? fg : '')}を暗く（暗い配色では明るく）する`,
      fg: t[fg] || fg, bg: t[worst.b],
      suggestData: state === 'fail' && t[fg] ? { type: 'contrast', key: fg, from: t[fg], bgs: bgs.filter((b) => t[b]).map((b) => t[b]), min } : null,
    };
  };
  const pairItem = (name, a, b, opts) => {
    const n = C.deltaE(a, b);
    const dl = Math.abs(C.oklchFromHex(a).L - C.oklchFromHex(b).L);
    const needDL = opts && opts.minDL;
    let state = 'pass';
    if (n < NORMAL_FLOOR) state = opts && opts.soft ? 'warn' : 'fail';
    else if (needDL && dl < needDL) state = 'warn';
    // 何が基準に届いていないかを並べる
    const reasons = [];
    if (n < NORMAL_FLOOR) reasons.push(`色差が ${r1(n)} で ${NORMAL_FLOOR} 未満`);
    if (needDL && dl < needDL) reasons.push(`明るさの差が ${r2(dl)} で ${needDL} 未満（重ねたときに見分けにくい）`);
    const why = state === 'pass' ? '' : reasons.join('。') + (opts && opts.soft && n < NORMAL_FLOOR ? '。ただし線種で区別できているので NG ではなく注意' : '');
    return {
      name, state,
      detail: `色差 ${r1(n)} ／ 基準 ${NORMAL_FLOOR} 以上${needDL ? `、明るさの差 ${r2(dl)}` : ''}`,
      fix: state === 'pass' ? '' : (opts && opts.fix) || '片方の明るさを大きく変える',
      why,
      swatches: [a, b],
      suggestData: state === 'fail' && opts && opts.adjust ? Object.assign({ type: 'pair', minDL: needDL || 0 }, opts.adjust) : null,
    };
  };
  const fromReport = (prefix, rep, soft) => rep.report.map((x) => Object.assign({}, x, {
    name: prefix ? `${prefix}: ${x.name}` : x.name,
    state: soft && x.state === 'fail' ? 'warn' : x.state,
    why: soft && x.state === 'fail' ? `${x.why}。散布図など全ての組み合わせは参考の検査なので、NG ではなく注意にしている` : x.why,
  }));

  function run(R, opts) {
    const t = R.tokens;
    const surface = t.surface;
    const mode = R.isDark ? 'dark' : 'light';
    const cat = R.categorical.map((c) => c.hex);
    const groups = [];

    // 01 ベース
    const base = [];
    const dBgSurf = C.deltaE(t.bg, t.surface);
    base.push({ name: '面と背景が区別できるか', state: dBgSurf >= 2 ? 'pass' : 'warn', detail: `背景と面の色差 ${r1(dBgSurf)} ／ 基準 2 以上`, fix: dBgSurf >= 2 ? '' : 'カードに枠線を付けるか、背景を少し暗くする', why: dBgSurf >= 2 ? '' : `背景と面の色差が ${r1(dBgSurf)} で 2 未満。カードの境目が見えない`, swatches: [t.bg, t.surface] });
    const dZebra = C.deltaE(t.trZebra, t.surface);
    base.push({ name: '縞行が面と区別できるか', state: dZebra >= 1.5 ? 'pass' : 'warn', detail: `色差 ${r1(dZebra)} ／ 基準 1.5 以上`, fix: dZebra >= 1.5 ? '' : '縞行を手動にして少し暗くする（背景と面が同じ色だと縞が消える）', why: dZebra >= 1.5 ? '' : `縞行と面の色差が ${r1(dZebra)} で 1.5 未満。縞が見えず、行を目で追いにくい`, swatches: [t.trZebra, t.surface] });
    const dTotal = C.deltaE(t.trTotal, t.surface);
    base.push({ name: '合計行が面と区別できるか', state: dTotal >= 3 ? 'pass' : 'warn', detail: `色差 ${r1(dTotal)} ／ 基準 3 以上`, fix: dTotal >= 3 ? '' : '合計行を少し暗くするか、太字と上罫線で区別する', why: dTotal >= 3 ? '' : `合計行と面の色差が ${r1(dTotal)} で 3 未満。合計行が明細の行と同じに見える`, swatches: [t.trTotal, t.surface] });
    const cLine = C.contrast(t.line, t.surface);
    const lineState = cLine > 2.2 ? 'warn' : cLine < 1.1 ? 'warn' : 'pass';
    base.push({ name: '罫線が強すぎない・弱すぎないか', state: lineState, detail: `面とのコントラスト ${r2(cLine)}:1 ／ 基準 1.1〜2.2`, fix: lineState === 'pass' ? '' : (cLine > 2.2 ? '罫線を明るくする。罫線が数値より目立つ' : '罫線を少し暗くする。区切りが見えない'), why: lineState === 'pass' ? '' : cLine > 2.2 ? `罫線のコントラストが ${r2(cLine)}:1 で 2.2 を超え、強すぎる` : `罫線のコントラストが ${r2(cLine)}:1 で 1.1 未満、弱すぎる`, swatches: [t.line, t.surface] });
    base.push(ratioItem('ヘッダー帯の文字が読めるか', 'headerText', ['headerBg'], t, 4.5, { fix: 'ヘッダー背景を暗く（または明るく）するか、ヘッダー文字を手動で調整する' }));
    base.push(ratioItem('表ヘッダーの文字が読めるか', 'thMainText', ['thMain'], t, 4.5, { fix: '表ヘッダーの色を調整する' }));
    base.push(ratioItem('表サブヘッダーの文字が読めるか', 'heading', ['thSub'], t, 4.5, { fix: '表サブヘッダーを明るくする' }));
    groups.push({ id: 'base', no: '01', title: 'ベース', where: 'ダッシュボードの背景・コンテナ、書式設定 → シェーディング／罫線／ヘッダー', items: base });

    // 02 グラフ: 主役と比較
    const focus = [];
    focus.push(pairItem('主役色と比較対象が区別できるか', t.primary, t.neutral, { adjust: { key: 'neutral', from: t.neutral, against: t.primary }, fix: '比較対象（前年・全体）を明るいグレーにするか、主役色を濃くする' }));
    const cPrim = C.contrast(t.primary, surface);
    focus.push({ name: '主役色が面に対して見えるか', state: cPrim >= 3 ? 'pass' : 'warn', detail: `${r2(cPrim)}:1 ／ 基準 3:1`, fix: cPrim >= 3 ? '' : '細い線や点に使うなら主役色を濃くする', why: cPrim >= 3 ? '' : `主役色が面に対して ${r2(cPrim)}:1 で 3:1 に届かない。細い線や点が見えにくい`, swatches: [t.primary, surface] });
    focus.push(ratioItem('主役色の上の文字が読めるか', 'onPrimary', ['primary'], t, 4.5, { fix: '主役色を濃くするか、主役色の上の文字を手動で調整する' }));
    focus.push(pairItem('主役色と反対色（プラスとマイナス）が区別できるか', t.primary, t.opposite, { adjust: { key: 'opposite', from: t.opposite, against: t.primary }, fix: '反対色を主役色と色相も明るさも離す' }));
    const cOpp = C.contrast(t.opposite, surface);
    focus.push({ name: '反対色が面に対して見えるか', state: cOpp >= 3 ? 'pass' : 'warn', detail: `${r2(cOpp)}:1 ／ 基準 3:1`, fix: cOpp >= 3 ? '' : '細い線や点に使うなら反対色を濃くする', why: cOpp >= 3 ? '' : `反対色が面に対して ${r2(cOpp)}:1 で 3:1 に届かない。細い線や点が見えにくい`, swatches: [t.opposite, surface] });
    const dualBar = R.roleHex('dual-bar', t.primaryLight);
    const dualLine = R.roleHex('dual-line', t.dualSub);
    focus.push(pairItem('二重軸の表（棒）と裏（線）が区別できるか', dualBar, dualLine, { minDL: 0.15, adjust: dualLine === t.dualSub ? { key: 'dualSub', from: dualLine, against: dualBar } : null, fix: '二重軸の裏の色を、表と明るさの違う色（墨など）にする' }));
    const barCur = R.roleHex('bar-cur', t.primary), barPrev = R.roleHex('bar-prev', t.primaryLight);
    focus.push(pairItem('当年（細い棒）と前年（幅の広い棒）が区別できるか', barCur, barPrev, { minDL: 0.1, adjust: barPrev === t.primaryLight ? { key: 'primaryLight', from: barPrev, against: barCur } : null, fix: 'サブ主役色を明るくして、主役色と明るさを離す' }));
    const cDual = C.contrast(dualLine, surface);
    focus.push({ name: '二重軸の裏の線が面に対して見えるか', state: cDual >= 3 ? 'pass' : 'warn', detail: `${r2(cDual)}:1 ／ 基準 3:1`, fix: cDual >= 3 ? '' : '二重軸の裏の色を濃くする', why: cDual >= 3 ? '' : `裏の線が面に対して ${r2(cDual)}:1 で 3:1 に届かない`, swatches: [dualLine, surface] });
    groups.push({ id: 'chart-focus', no: '02', title: 'グラフ: 主役と比較', where: 'マークカード → 色（パレット「主役と比較」「二重軸」）', items: focus });

    // 02 グラフ: 系列
    const series = fromReport('', categorical(cat, { mode, surface, pairs: 'adjacent' }));
    fromReport('散布図・地図など全ペア（参考）', categorical(cat, { mode, surface, pairs: 'all' }), true)
      .filter((x) => /分離/.test(x.name)).forEach((x) => series.push(x));
    const clashes = [];
    R.categorical.forEach((c, i) => ['success', 'warning', 'error'].forEach((k) => {
      const d = C.deltaE(c.hex, t[k]);
      if (d < NORMAL_FLOOR) clashes.push(`${i + 1}色目（${c.name}）と${nm(k)}（色差 ${r1(d)}）`);
    }));
    series.push({ name: 'カテゴリ色が状態の色と紛れないか', state: clashes.length ? 'warn' : 'pass', detail: clashes.length ? clashes.join('、') : '紛れる組はない', fix: clashes.length ? '状態の色はグラフに使わないので、同じ画面に状態の文字と並ぶときに意味が混ざらないか確かめる。気になる場合はカテゴリ色を差し替える' : '', why: clashes.length ? `${clashes.length} 組のカテゴリ色が、好調・注意・異常の色と色差 ${NORMAL_FLOOR} 未満でほぼ同じ色。グラフの赤が「異常」の意味に読まれるおそれがある` : '' });
    groups.push({ id: 'chart-series', no: '02', title: 'グラフ: 系列', where: '色の編集 → パレット「系列」', items: series });

    // 02 グラフ: 量・差・区分
    const scales = fromReport('連続', ordinal(R.sequential, { mode, surface }))
      .concat(fromReport('発散', diverging(R, { mode, surface })))
      .concat(fromReport('段階 5', scale(R, { surface })));
    groups.push({ id: 'chart-scales', no: '02', title: 'グラフ: 量・差・区分', where: '色の編集 → パレット「連続」「発散」「段階」', items: scales });

    // 02 グラフ: グラフの中の線と文字
    const inner = [];
    const refHex = R.roleHex('line-target', t.referenceLine);
    const lineDiffers = R.roles['line-target'] && R.roles['line-cur'] && R.roles['line-target'].line !== R.roles['line-cur'].line;
    inner.push(pairItem('目標線・基準線が主役色の線と区別できるか', refHex, R.roleHex('line-cur', t.primary), { soft: lineDiffers, adjust: refHex === t.referenceLine ? { key: 'referenceLine', from: refHex, against: R.roleHex('line-cur', t.primary) } : null, fix: lineDiffers ? '線種（点線と実線）では区別できている。色でも離したいときは基準線を墨に近づける' : '基準線の色を主役色から離すか、線種を点線・破線にする' }));
    inner.push(ratioItem('目盛文字が読めるか', 'axisLabel', ['surface'], t, 3, { fix: '補足文字を少し暗くする（目盛文字は補足文字から決まる）' }));
    inner.push(ratioItem('データラベルが読めるか', 'dataLabel', ['surface'], t, 4.5, { fix: '見出し文字を暗くする（データラベルは見出し文字から決まる）' }));
    inner.push(ratioItem('ツールチップの文字が読めるか', 'tooltipText', ['tooltipBg'], t, 4.5, { fix: 'ツールチップ背景を暗くする' }));
    const cGrid = C.contrast(t.gridline, surface);
    inner.push({ name: 'グリッド線が見えるか', state: cGrid >= 1.05 ? 'pass' : 'warn', detail: `面とのコントラスト ${r2(cGrid)}:1 ／ 基準 1.05 以上`, fix: cGrid >= 1.05 ? '' : '罫線を少し暗くする（グリッド線は罫線から決まる）', why: cGrid >= 1.05 ? '' : `グリッド線のコントラストが ${r2(cGrid)}:1 で 1.05 未満。目盛を読む手がかりにならない`, swatches: [t.gridline, surface] });
    groups.push({ id: 'chart-inner', no: '02', title: 'グラフ: グラフの中の線と文字', where: 'リファレンスライン、書式設定 → 線／軸、マークラベル、ツールチップ', items: inner });

    // 03 文字
    const textSurfaces = ['bg', 'surface', 'surfaceMuted', 'trZebra', 'trTotal', 'trSelected'];
    const text = [];
    text.push(ratioItem('見出し文字が読めるか', 'heading', textSurfaces, t, 4.5));
    text.push(ratioItem('本文文字が読めるか', 'body', textSurfaces, t, 4.5));
    text.push(ratioItem('リンクが読めるか', 'link', ['bg', 'surface', 'trZebra'], t, 4.5, { fix: '主役色を濃くする（リンクは主役色から決まる）' }));
    text.push(ratioItem('補足文字が読めるか', 'muted', ['bg', 'surface', 'trZebra'], t, 3));
    groups.push({ id: 'text', no: '03', title: '文字', where: '書式設定 → フォント', items: text });

    // 03 文字: 状態の文字
    const status = [];
    [['successText', 'successBg'], ['warningText', 'warningBg'], ['errorText', 'errorBg'], ['pos', 'posBg'], ['neg', 'negBg']].forEach(([fg, ownBg]) => {
      status.push(ratioItem(`${nm(fg)}が読めるか`, fg, ['surface', 'trZebra', 'trTotal', ownBg], t, 4.5, { fix: `${nm(fg)}を手動にして暗くする` }));
    });
    const pnD = C.deltaE(t.pos, t.neg);
    status.push({ name: 'プラスとマイナスが区別できるか', state: pnD >= NORMAL_FLOOR ? 'pass' : 'warn', detail: `色差 ${r1(pnD)} ／ 基準 ${NORMAL_FLOOR} 以上`, fix: pnD >= NORMAL_FLOOR ? '' : 'プラスかマイナスの色相を離す。数値書式に ▲▼ や +/− を付ける', why: pnD >= NORMAL_FLOOR ? '' : `プラスとマイナスの色差が ${r1(pnD)} で ${NORMAL_FLOOR} に届かず、同じ色に見える`, swatches: [t.pos, t.neg] });
    groups.push({ id: 'text-status', no: '03', title: '文字: 状態の文字', where: '計算フィールドで出し分ける文字色（パレット「状態の文字」）、数値の書式', items: status });

    // 編集パネルの入力欄の近くに出すため、検査ごとに関係する色（keys）と節（secs）を付ける
    const TARGETS = {
      '面と背景が区別できるか': { keys: ['bg', 'surface'] },
      '縞行が面と区別できるか': { keys: ['trZebra'] },
      '合計行が面と区別できるか': { keys: ['trTotal'] },
      '罫線が強すぎない・弱すぎないか': { keys: ['line'] },
      'ヘッダー帯の文字が読めるか': { keys: ['headerBg', 'headerText'] },
      '表ヘッダーの文字が読めるか': { keys: ['thMain', 'thMainText'] },
      '表サブヘッダーの文字が読めるか': { keys: ['thSub'] },
      '主役色と比較対象が区別できるか': { keys: ['primary', 'neutral'] },
      '主役色が面に対して見えるか': { keys: ['primary'] },
      '主役色の上の文字が読めるか': { keys: ['primary', 'onPrimary'] },
      '主役色と反対色（プラスとマイナス）が区別できるか': { keys: ['opposite'] },
      '反対色が面に対して見えるか': { keys: ['opposite'] },
      '二重軸の表（棒）と裏（線）が区別できるか': { keys: ['dualSub'], secs: ['roles'] },
      '当年（細い棒）と前年（幅の広い棒）が区別できるか': { keys: ['primaryLight'], secs: ['roles'] },
      '二重軸の裏の線が面に対して見えるか': { keys: ['dualSub'] },
      'カテゴリ色が状態の色と紛れないか': { secs: ['categorical'], keys: ['success', 'warning', 'error'] },
      '目標線・基準線が主役色の線と区別できるか': { keys: ['referenceLine'], secs: ['roles'] },
      '目盛文字が読めるか': { keys: ['axisLabel', 'muted'] },
      'データラベルが読めるか': { keys: ['dataLabel', 'heading'] },
      'ツールチップの文字が読めるか': { keys: ['tooltipBg', 'tooltipText'] },
      'グリッド線が見えるか': { keys: ['gridline', 'line'] },
      '見出し文字が読めるか': { keys: ['heading'] },
      '本文文字が読めるか': { keys: ['body'] },
      'リンクが読めるか': { keys: ['link', 'primary'] },
      '補足文字が読めるか': { keys: ['muted'] },
      'プラスとマイナスが区別できるか': { keys: ['pos', 'neg'] },
    };
    const GROUP_SECS = { 'chart-series': ['categorical'], 'chart-scales': ['ramps'] };
    groups.forEach((g) => g.items.forEach((x) => {
      const tg = TARGETS[x.name] || {};
      const statusKey = g.id === 'text-status' && x.fg ? Object.keys(t).find((k) => /Text$|^pos$|^neg$/.test(k) && t[k] === x.fg && x.name.indexOf(nm(k)) === 0) : null;
      x.keys = tg.keys || (statusKey ? [statusKey] : []);
      x.secs = tg.secs || GROUP_SECS[g.id] || [];
    }));

    groups.forEach((g) => { g.items = coarsen(g); });
    const result = { mode, surface, groups };
    // NG の検査に推奨の色を付ける（js/suggest.js）
    if (DSB.suggest && !(opts && opts.noSuggest)) result.suggestions = DSB.suggest.attach(R, result);
    return result;
  }

  // ---- 観点ごとにまとめる ----
  // 一覧と件数は観点の単位で数える。どの細かい検査が届かなかったかは parts と理由の文で分かるようにする
  const TOPICS = {
    base: [['面・行・罫線が見分けられるか', /面と背景|縞行|合計行|罫線/], ['帯と表見出しの文字が読めるか', /ヘッダー/]],
    'chart-focus': [['主役色・反対色・比較対象が見分けられるか', /^主役色と比較対象|^主役色と反対色/], ['主役色・反対色が面の上で見えるか', /面に対して見える|主役色の上の文字/], ['前年と二重軸が見分けられるか', /二重軸|当年/]],
    'chart-series': [['系列の色の明るさと鮮やかさがそろっているか', /明るさの範囲|鮮やかさ/], ['系列の色が見分けられるか', /分離|状態の色/], ['系列の色が面の上で見えるか', /コントラスト/]],
    'chart-scales': [['連続（量の大小）が読み取れるか', /^連続/], ['発散（差）が読み取れるか', /^発散/], ['段階（区分）が読み取れるか', /^段階/]],
    'chart-inner': [['基準線とグリッド線が適切か', /基準線|グリッド/], ['目盛・ラベル・ツールチップの文字が読めるか', /目盛|データラベル|ツールチップ/]],
    text: [['文字が読めるか', /./]],
    'text-status': [['状態の文字が読めて、プラスとマイナスが区別できるか', /./]],
  };
  const partLabel = (p) => p.name.replace(/^.*（参考）: /, '');
  function topicOf(name, parts) {
    const bad = parts.filter((p) => p.state !== 'pass');
    const state = bad.some((p) => p.state === 'fail') ? 'fail' : bad.length ? 'warn' : 'pass';
    const uniq = (arr) => arr.filter((v, i) => v && arr.indexOf(v) === i);
    const one = bad.length === 1 ? bad[0] : null;
    return {
      name, state, parts,
      detail: bad.length ? `${parts.length} 項目のうち ${bad.length} 項目が基準に届かない` : `${parts.length} 項目すべて基準を満たす`,
      why: bad.map((p) => `${partLabel(p)}: ${p.why || p.detail}`).join(' ／ '),
      fix: uniq(bad.map((p) => p.fix)).join(' ／ '),
      keys: uniq([].concat(...bad.map((p) => p.keys || []))),
      secs: uniq([].concat(...bad.map((p) => p.secs || []))),
      swatches: one ? one.swatches : undefined, fg: one ? one.fg : undefined, bg: one ? one.bg : undefined,
    };
  }
  function coarsen(g) {
    const defs = TOPICS[g.id];
    if (!defs) return g.items;
    const buckets = defs.map(() => []);
    g.items.forEach((x) => {
      const i = defs.findIndex(([, re]) => re.test(x.name));
      buckets[i >= 0 ? i : defs.length - 1].push(x);
    });
    return defs.map(([name], i) => (buckets[i].length ? topicOf(name, buckets[i]) : null)).filter(Boolean);
  }
  // 細かい検査の一覧（入力欄の近くの表示用）
  function parts(result) {
    const out = [];
    result.groups.forEach((g) => g.items.forEach((x) => (x.parts || [x]).forEach((p) => out.push(p))));
    return out;
  }

  function summarize(result) {
    const count = { pass: 0, warn: 0, fail: 0 };
    result.groups.forEach((g) => g.items.forEach((x) => { count[x.state] = (count[x.state] || 0) + 1; }));
    return count;
  }
  function groupCount(g) {
    const c = { pass: 0, warn: 0, fail: 0 };
    g.items.forEach((x) => { c[x.state] = (c[x.state] || 0) + 1; });
    return c;
  }

  DSB.checks = { run, summarize, groupCount, parts, categorical, ordinal, constants: { NORMAL_FLOOR, CONTRAST_MIN } };
})();
