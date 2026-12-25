// DESIGN.md の生成。純関数（ブラウザと CLI の両方で使う）
// 章立ては design-system.html と同じ: 要点 / 00 使い方のルール / 01 ベース / 02 グラフ / 03 文字 / 04 Tableau への適用 / 05 適用例 / 06 検証結果 / 付録 全色一覧
window.DSB = window.DSB || {};
(function () {
  const schema = DSB.schema;
  const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const row = (cells) => `| ${cells.map(esc).join(' | ')} |`;
  const table = (header, rows) => [row(header), `|${header.map(() => '---').join('|')}|`].concat(rows.map(row)).join('\n');
  const STATE = { pass: 'OK', warn: 'WARN', fail: 'NG' };
  const TPS_TYPE = { regular: 'カテゴリ', 'ordered-sequential': '連続', 'ordered-diverging': '発散' };

  const secKeys = (id) => {
    for (const a of schema.areas) { const s = a.sections.find((x) => x.id === id); if (s) return s.keys || []; }
    return [];
  };
  // 本文の表は日本語名・HEX・用途だけ（キーと決まり方は付録の全色一覧）
  function tokenTable(R, keys) {
    return table(['名前', 'HEX', '用途'], keys.map((k) => schema.byKey[k]).filter(Boolean).map((t) => [t.name, R.tokens[t.key], t.role]));
  }

  function exportMd(R, S, checks) {
    const m = S.meta || {};
    const ty = S.typography || {};
    const ly = S.layout || {};
    const t = R.tokens;
    const prefix = m.palettePrefix || 'DS';
    const out = [];
    const push = (s) => out.push(s == null ? '' : s);
    const h = (level, text) => { push(`${'#'.repeat(level)} ${text}`); push(''); };
    const code = (x) => `\`${x}\``;

    // 表紙
    push(`# ${m.name || 'Dashboard'} — Dashboard Design System v${m.version || '1.0'}`);
    push('');
    if (m.policy) { push(`> ${m.policy}`); push(''); }
    const meta = [['クライアント', m.client], ['更新', m.updated], ['Tableau のパレット名', `「${prefix} …」`], ['正本', 'tokens.json（色を変えるときは、この MD・Preferences.tps・design-system.html を同じ JSON から作り直す）'], ['生成', 'Dashboard Palette']];
    meta.filter(([, v]) => v).forEach(([k, v]) => push(`- ${k}: ${v}`));
    push('');

    // このパレットの要点
    h(2, 'このパレットの要点');
    const KEY = [['primary', '主役'], ['primaryLight', '主役の次'], ['opposite', 'マイナス・未達'], ['neutral', '比較・前年'], ['heading', '見出し・数値'], ['body', '本文'], ['surface', 'カード'], ['bg', '背景']];
    push(table(['名前', 'HEX', '使う場面'], KEY.map(([k, use]) => [schema.nameOf(k), t[k], use])));
    push('');
    push(`系列（この順に使う）: ${R.categorical.map((c) => `${c.name} ${code(c.hex)}`).join(' → ')} → その他 ${code(t.deemphasis)}`);
    push('');
    push('- グラフは主役色を基本にし、比べる相手は比較対象（灰）、マイナスと未達は反対色。状態の色（好調・注意・異常）はグラフに使わない');
    push(`- 系列は最大 ${R.categorical.length} 色を固定順で使い、それより多いときは「その他」にまとめる`);
    push('- 量の大小は「連続」、基準からの差は「発散」、評価の区分は「段階」の色を使う');
    push(`- Tableau では「${prefix} 主役と比較」「${prefix} 系列」などのパレットを選ぶだけで、この配色になる（Preferences.tps を登録）`);
    push('');

    // 00 使い方のルール（原則と重なる「しないこと」は省く）
    const principles = Array.isArray(S.principles) ? S.principles : [];
    const rules = S.rules || {};
    const principleText = principles.join(' ');
    const dont = (rules.dont || []).filter((x) => principleText.indexOf(String(x).replace(/。$/, '')) < 0);
    if (principles.length || (rules.do || []).length || dont.length) {
      h(2, '00 使い方のルール');
      if (principles.length) { h(3, '原則'); principles.forEach((p, i) => push(`${i + 1}. ${p}`)); push(''); }
      if ((rules.do || []).length) { h(3, 'すること'); rules.do.forEach((x) => push(`- ${x}`)); push(''); }
      if (dont.length) { h(3, 'しないこと'); dont.forEach((x) => push(`- ${x}`)); push(''); }
    }

    // 01 ベース
    h(2, '01 ベース（画面の器）');
    h(3, '画面の色');
    push(tokenTable(R, secKeys('base-colors'))); push('');
    h(3, 'ヘッダー帯・操作帯');
    push(tokenTable(R, secKeys('base-bands'))); push('');
    h(3, '表');
    push(tokenTable(R, secKeys('base-table'))); push('');
    h(3, '画面の構成');
    const rd = ly.radius || {};
    const bd = ly.bands || {};
    push(table(['帯', '高さ', '背景', '中身'], [
      ['ヘッダー', `${bd.header}px`, t.headerBg, 'タイトル＋説明／データ期間／ヒント・出力。ブランド色は使わない'],
      ['操作帯', `${bd.control}px`, t.controlBg, '選択ボタン・フィルター。常時操作するものだけ'],
      ['本文', '可変', t.bg, `カード（${t.surface}）を並べる。外周 ${ly.outer}px・カード間 ${ly.gap}px`],
      ['フッター', `${bd.footer}px`, t.surface, '左に出典・注記、右に社名'],
    ]));
    push('');
    push(`- 幅 ${ly.width}px 固定、縦は内容に応じて伸ばす。1行のカードは最大 ${ly.maxCardsPerRow} つ`);
    push(`- 角丸: バッジ ${rd.badge}px／標準 ${rd.element}px／カード ${rd.card}px／モーダル ${rd.modal}px`);
    push(`- 影: ${ly.shadow === 'soft' ? '薄く付ける' : '付けない（枠線 1px）'}`);
    push('');

    // 02 グラフ: まず「どこに何色」の表
    h(2, '02 グラフ');
    h(3, 'グラフの色の当て方');
    push('グラフの種類ごとに、どの要素にどの色と線種を使うか。迷ったらこの表に従う。');
    push('');
    let prev = '';
    push(table(['グラフ', '要素', '色', 'HEX', '線種'], R.rolesList.map((r) => {
      const first = r.chart !== prev;
      prev = r.chart;
      const hex = r.colors ? r.colors.join(' ') : (r.color === 'same' ? R.roleHex('dual-same') : r.hex) || '';
      return [first ? r.chart : '', r.element, r.label, hex, schema.lineTypes[r.line] || '−'];
    })));
    push('');
    push('- 二重軸は、同じ時間軸の上で量（棒）と率（線）を重ねるときだけ使う。表と裏の軸タイトルはその系列の色で書き、裏の軸の範囲は 0 から始める');
    push('');
    h(3, '主役と比較');
    push(tokenTable(R, secKeys('chart-focus'))); push('');
    h(3, `系列（最大 ${R.categorical.length} 色・固定順。最後は「その他」）`);
    push(table(['順', '名前', 'HEX', '淡色（同じ系列の内訳・背景）', '濃色（強調）'], R.categorical.map((c, i) => [String(i + 1), c.name, c.hex, c.light, c.dark]).concat([['最後', 'その他', t.deemphasis, '-', '-']])));
    push('');
    push('- 途中の色を飛ばさず、この順に割り当てる。系列が1つのグラフは主役色');
    push('');
    h(3, `量の大小: 連続 ${R.sequential.length} 段（ヒートマップなど）`);
    push(R.sequential.map(code).join(' → '));
    push('');
    h(3, `基準からの差: 発散 ${R.diverging.length} 段（前年差・予算差）`);
    push(R.diverging.map(code).join(' → '));
    push('');
    push(`- 中央 ${code(R.poles.mid)} を基準に、マイナス側 ${code(R.poles.neg)}・プラス側 ${code(R.poles.pos)}。両端は同じ明るさにそろえている`);
    push(`- 表のセルの背景には極薄の5段: ${R.divergingPale.map(code).join(' → ')}`);
    push('- 色だけで伝えず、ラベル・記号を併用する');
    push('');
    const th = R.scale.thresholds;
    const ranges = [`${th[0]}以上`, `${th[1]}–${th[0] - 1}`, `${th[2]}–${th[1] - 1}`, `${th[3]}–${th[2] - 1}`, `${th[3]}未満`];
    h(3, `評価の区分: 段階 5（しきい値 ${th.join('／')}）`);
    push(table(['段', 'ラベル', '範囲', 'HEX'], R.scale.colors.map((x, i) => [String(i + 1), R.scale.labels[i], ranges[i], x])));
    push('');
    push('- 段数・しきい値・配色は共通にし、語だけ分析に合わせて言い換える。5段の語をラベルかツールチップに必ず出す');
    push('');
    if (Array.isArray(R.assignments) && R.assignments.length) {
      h(3, '固定割当（繰り返し出てくる項目の色）');
      push(table(['項目', '色', 'HEX', '備考'], R.assignments.map((a) => [a.label, schema.nameOf(a.token), a.hex || '-', a.note])));
      push('');
    }
    h(3, 'グラフの中の線と文字');
    push(tokenTable(R, secKeys('chart-inner'))); push('');

    // 03 文字
    h(2, '03 文字');
    h(3, '書体と大きさ');
    const sz = ty.sizes || {};
    push(table(['種類', '太さ', '大きさ', '使う場面'], [
      ['表題', '700', `${sz.display}px`, 'レポートの題'],
      ['見出し1', '700', `${sz.h1}px`, 'セクションタイトル'],
      ['見出し2', '700', `${sz.h2}px`, 'カード見出し'],
      ['見出し3', '700', `${sz.h3}px`, '小見出し'],
      ['本文', '400', `${sz.body}px`, '注釈・説明文（行間 1.5〜1.6）'],
      ['補足', '400', `${sz.caption}px`, '目盛・補足・出典'],
      ['KPI 値', '700', `${sz.kpiValue}px`, '主要な数値'],
      ['KPI ラベル', '400', `${sz.kpiLabel}px`, '主要な数値の名前'],
    ]));
    push('');
    push(`- 書体は ${ty.family || 'Noto Sans JP'}。太さは ${(ty.weights || [400, 700]).join(' と ')} だけ。数値は${ty.tabularNums === false ? '比例幅' : '等幅数字'}で桁を揃える`);
    push('');
    h(3, '文字の色');
    push(tokenTable(R, secKeys('text-colors'))); push('');
    push('- ヘッダー帯・表ヘッダー・目盛・データラベル・ツールチップの文字は、ここの色から決まる');
    push('');
    h(3, '状態の文字');
    push(tokenTable(R, secKeys('text-status'))); push('');
    push('- 好調・注意・異常の色はアイコンや小さな印だけに使い、文字には「好調の文字」などを使う。グラフのマークには使わない');
    push('');
    if (S.numberFormat) { h(3, '数値書式'); push(S.numberFormat); push(''); }

    // 04 Tableau への適用
    h(2, '04 Tableau への適用');
    h(3, 'パレットの登録');
    push(`書き出した Preferences.tps を「マイ Tableau リポジトリ」に置き（既にある場合は <preferences> の中に追記用のブロックを貼り付け）、Tableau を開き直す。色の編集で「${prefix} …」のパレットが選べるようになる。`);
    push('');
    push(table(['パレット名', '種類', '色', '使う場面'], DSB.tpsPalettes(R, S).map((p) => [p.name, TPS_TYPE[p.type] || p.type, p.colors.join(' '), p.note])));
    push('');
    if (checks) {
      h(3, 'どこで設定するか');
      push(table(['区分', 'Tableau で設定する場所'], checks.groups.map((g) => [`${g.no} ${g.title}`, g.where])));
      push('');
    }

    // 05 適用例
    h(2, '05 適用例');
    push('この配色で描いたダッシュボードの例は design-system.html と「プレビュー PNG」を参照（ヘッダー帯・操作帯・KPI・ランキング・推移・構成比・当年と前年の棒・達成と未達・前年差・二重軸・ヒートマップ・指数マトリクス・明細表）。');
    push('');

    // 06 検証結果: 件数と、基準に届かなかった観点だけ
    if (checks) {
      h(2, '06 検証結果');
      const all = DSB.checks.summarize(checks);
      const bad = [];
      checks.groups.forEach((g) => g.items.forEach((x) => { if (x.state !== 'pass') bad.push({ g, x }); }));
      push(`OK ${all.pass} / WARN ${all.warn} / NG ${all.fail}。観点ごとに ${all.pass + all.warn + all.fail} 項目を検査（面 ${code(checks.surface)}、${checks.mode === 'dark' ? 'ダーク' : 'ライト'}を基準に計測）。${bad.length ? '基準に届かなかった項目と直し方を下に示す。' : 'すべての項目が基準を満たす。'}`);
      push('');
      if (bad.length) {
        push(table(['観点', '結果', '理由', '直し方'], bad.map(({ g, x }) => {
          const parts = (x.parts || [x]).filter((p) => p.state !== 'pass');
          const fixes = parts.map((p) => p.fix).filter((v, i, arr) => v && arr.indexOf(v) === i);
          const sg = (x.suggestions || []).map((s) => `推奨: ${s.label} ${s.from} → ${s.to}`);
          return [`${g.no} ${x.name}`, STATE[x.state] || x.state, parts.map((p) => p.why || p.detail).join(' ／ '), fixes.concat(sg).join(' ／ ')];
        })));
        push('');
        push('- WARN は使い方で補える注意（ラベルや形の併用など）。NG は直す必要がある');
        push('');
      }
    }

    // 付録: 全色一覧（キーと決まり方はここだけ）
    h(2, '付録 全色一覧');
    push('CSS 変数・設定データ（tokens.json）で使うキーと、各色の決まり方の一覧。');
    push('');
    const rows = [];
    schema.areas.forEach((area) => area.sections.forEach((sec) => (sec.keys || []).forEach((k, ki) => {
      const tk = schema.byKey[k];
      if (!tk) return;
      rows.push([ki === 0 ? sec.label : '', `${tk.name}（${tk.label}）`, t[k], tk.role, R.auto[k] ? `自動: ${tk.rule || ''}` : '手で決める', k]);
    })));
    push(table(['区分', '名前', 'HEX', '用途', '決まり方', 'キー'], rows));
    push('');

    return out.join('\n');
  }

  DSB.exportMd = exportMd;
})();
