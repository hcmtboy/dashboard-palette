// 固定トークンの定義 v1.1: グループ、キー、表示名（日本語）、英語名、役割、導出ルール
// usage: surface(面) / text(文字) / line(線) / mark(データのマーク)
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const on = (bg, ink, alt) => (bg && ink ? C.textOn(bg, ink, alt) : null);
  const pale = (hex, surface, t) => (hex && surface ? C.mix(surface, hex, t) : null);
  // 状態の文字: 置かれる面（面・背景・控えめな面）のすべてで 4.5:1 になるまで調整する
  const readableOn = (hex, t) => {
    if (!hex || !t.surface) return null;
    const bgs = [t.surface, t.bg, t.surfaceMuted].filter(Boolean);
    let out = hex;
    for (let i = 0; i < 3; i++) bgs.forEach((b) => { out = C.ensureContrast(out, b, 4.5); });
    return out;
  };
  const T = (key, name, label, role, opts) => Object.assign({ key, name, label, role, usage: 'surface', input: false, derive: null, rule: '' }, opts || {});

  const GROUPS = [
    {
      id: 'structure', label: '構造色', desc: '背景・面・文字・罫線',
      tokens: [
        T('bg', '背景', 'Background', 'ダッシュボード全体の背景', { input: true }),
        T('surface', '面', 'Surface', 'カード・パネルの面', { input: true }),
        T('surfaceMuted', '控えめな面', 'Surface Muted', 'トラックの背景・補助的な面・合計行', { input: true }),
        T('line', '罫線', 'Line', '罫線・グリッド・カードの境界', { input: true, usage: 'line' }),
        T('lineStrong', '強い罫線', 'Line Strong', '軸線・強い区切り', { usage: 'line', derive: (t) => t.muted, rule: '補足文字と同じ色' }),
        T('heading', '見出し文字', 'Heading', '見出し・主要な数値', { input: true, usage: 'text' }),
        T('body', '本文文字', 'Body', '本文・軸タイトル', { input: true, usage: 'text' }),
        T('muted', '補足文字', 'Muted', 'キャプション・目盛・補足', { input: true, usage: 'text' }),
        T('disabled', '非活性', 'Disabled', '使えない状態の文字・UI', { usage: 'text', derive: (t) => t.muted && t.surface && C.mix(t.muted, t.surface, 0.45), rule: '補足文字と面の中間' }),
        T('link', 'リンク', 'Link', 'リンク・ナビゲーション', { usage: 'text', derive: (t) => t.primary, rule: '主役色と同じ' }),
        T('headerBg', 'ヘッダー背景', 'Header', 'ヘッダー帯の背景', { input: true }),
        T('headerText', 'ヘッダー文字', 'Header Text', 'ヘッダー帯の文字', { usage: 'text', derive: (t) => on(t.headerBg, t.heading, t.bg), rule: 'ヘッダー背景に対して白か見出し文字の読みやすい方' }),
        T('controlBg', '操作帯の背景', 'Control', 'フィルターやボタンが並ぶ帯の背景', { derive: (t) => t.bg, rule: '背景と同じ' }),
      ],
    },
    {
      id: 'brand', label: '主役色', desc: '強調・選択・主要 KPI',
      tokens: [
        T('primary', '主役色', 'Primary', '主役の系列・強調・選択・主要 KPI', { input: true, usage: 'mark' }),
        T('primaryHover', '主役色（濃）', 'Primary Hover', 'ホバー・濃いトーン', { usage: 'mark', derive: (t) => t.primary && C.adjustLightness(t.primary, -0.08), rule: '主役色を少し暗く' }),
        T('primaryMuted', '主役色の薄い背景', 'Primary Muted', '選択行・ハイライト帯の背景', { derive: (t) => pale(t.primary, t.surface, 0.12), rule: '主役色を面に 12% 混ぜる' }),
        T('onPrimary', '主役色の上の文字', 'On Primary', '主役色で塗った面に置く文字', { usage: 'text', derive: (t) => on(t.primary, t.heading, t.bg), rule: '主役色に対して白か見出し文字の読みやすい方' }),
        T('primaryLight', 'サブ主役色', 'Primary Light', '主役色に次ぐ色。二重軸の表（棒・面）、強調しない棒', { usage: 'mark', derive: (t) => t.primary && t.surface && C.mix(t.primary, t.surface, 0.45), rule: '主役色と面の中間' }),
        T('opposite', '反対色', 'Opposite', '主役色と対になる色。マイナス・減少・未達の棒、前年差の負の側（発散の負の極もこの色）', { input: true, usage: 'mark', derive: (t) => t.primary && DSB.palette && DSB.palette.opposite(t.primary), rule: '主役色の反対側の色相' }),
        T('oppositeLight', 'サブ反対色', 'Opposite Light', '反対色に次ぐ色。マイナス側の強調しない棒・面', { usage: 'mark', derive: (t) => t.opposite && t.surface && C.mix(t.opposite, t.surface, 0.45), rule: '反対色と面の中間' }),
        T('dualSub', '二重軸の裏', 'Dual Secondary', '二重軸の裏（線）と裏の軸タイトル', { usage: 'mark', derive: (t) => t.heading, rule: '見出し文字と同じ（墨）' }),
      ],
    },
    {
      id: 'table', label: '表の色', desc: 'ヘッダー・縞・合計行',
      tokens: [
        T('thMain', '表ヘッダー', 'TH Main', '主ヘッダーの背景', { derive: (t) => t.body, rule: '本文文字と同じ' }),
        T('thMainText', '表ヘッダーの文字', 'TH Main Text', '主ヘッダーの文字', { usage: 'text', derive: (t) => on(t.thMain, t.heading, t.bg), rule: '表ヘッダーに対して白か見出し文字の読みやすい方' }),
        T('thSub', '表サブヘッダー', 'TH Sub', '副ヘッダー（単位行など）の背景', { derive: (t) => t.line, rule: '罫線と同じ' }),
        T('trGroup', 'グループ行', 'TR Group', 'グループ見出し行の背景', { derive: (t) => t.bg, rule: '背景と同じ' }),
        T('trZebra', '縞行', 'TR Zebra', '偶数行の帯', { derive: (t) => t.bg, rule: '背景と同じ' }),
        T('trTotal', '合計行', 'TR Total', '合計行の背景', { derive: (t) => t.surfaceMuted, rule: '控えめな面と同じ' }),
        T('trSelected', '選択行', 'TR Selected', '選択中・ホバー中の行', { derive: (t) => t.primaryMuted, rule: '主役色の薄い背景と同じ' }),
      ],
    },
    {
      id: 'semantic', label: '意味色', desc: '状態を示す色',
      tokens: [
        T('success', '好調', 'Success', '好調の印象の色（アイコンや小さな印だけ）', { input: true, usage: 'mark' }),
        T('warning', '注意', 'Warning', '注意の印象の色（アイコンや小さな印だけ）', { input: true, usage: 'mark' }),
        T('error', '異常', 'Error', '異常の印象の色（アイコンや小さな印だけ）', { input: true, usage: 'mark' }),
        T('successText', '好調の文字', 'Success Text', '好調・達成を示す文字', { usage: 'text', derive: (t) => readableOn(t.success, t), rule: '好調の色相のまま、面・背景・控えめな面のすべてで 4.5:1 まで調整' }),
        T('warningText', '注意の文字', 'Warning Text', '注意・未確定を示す文字', { usage: 'text', derive: (t) => readableOn(t.warning, t), rule: '注意の色相のまま、面・背景・控えめな面のすべてで 4.5:1 まで調整' }),
        T('errorText', '異常の文字', 'Error Text', '不調・異常を示す文字', { usage: 'text', derive: (t) => readableOn(t.error, t), rule: '異常の色相のまま、面・背景・控えめな面のすべてで 4.5:1 まで調整' }),
        T('info', '情報', 'Info', '情報の表示', { usage: 'mark', derive: (t) => t.primary, rule: '主役色と同じ' }),
        T('neutral', '比較対象', 'Neutral', '全体平均・前年など比較対象、その他', { usage: 'mark', derive: (t) => t.muted, rule: '補足文字と同じ' }),
        T('successBg', '好調の背景', 'Success BG', '好調のピル・セルの背景', { derive: (t) => pale(t.success, t.surface, 0.15), rule: '好調の色を面に 15% 混ぜる' }),
        T('warningBg', '注意の背景', 'Warning BG', '注意のピル・セルの背景', { derive: (t) => pale(t.warning, t.surface, 0.15), rule: '注意の色を面に 15% 混ぜる' }),
        T('errorBg', '異常の背景', 'Error BG', '異常のピル・セルの背景', { derive: (t) => pale(t.error, t.surface, 0.15), rule: '異常の色を面に 15% 混ぜる' }),
      ],
    },
    {
      id: 'delta', label: '増減', desc: 'プラスとマイナス',
      tokens: [
        T('pos', 'プラス', 'Positive', 'プラス値の文字', { usage: 'text', derive: (t) => t.successText, rule: '好調の文字と同じ' }),
        T('neg', 'マイナス', 'Negative', 'マイナス値の文字', { usage: 'text', derive: (t) => t.errorText, rule: '異常の文字と同じ' }),
        T('posBg', 'プラスの背景', 'Positive BG', 'プラスのセルの背景', { derive: (t) => pale(t.pos, t.surface, 0.15), rule: 'プラスの色を面に 15% 混ぜる' }),
        T('negBg', 'マイナスの背景', 'Negative BG', 'マイナスのセルの背景', { derive: (t) => pale(t.neg, t.surface, 0.15), rule: 'マイナスの色を面に 15% 混ぜる' }),
      ],
    },
    {
      id: 'chart', label: 'グラフの基盤', desc: 'グリッド・軸・ラベル・状態',
      tokens: [
        T('gridline', 'グリッド線', 'Gridline', 'グラフのグリッド線', { usage: 'line', derive: (t) => t.line, rule: '罫線と同じ' }),
        T('axis', '軸線', 'Axis', '軸線・ベースライン', { usage: 'line', derive: (t) => t.lineStrong, rule: '強い罫線と同じ' }),
        T('axisLabel', '目盛文字', 'Axis Label', '目盛のラベル', { usage: 'text', derive: (t) => t.muted, rule: '補足文字と同じ' }),
        T('referenceLine', '基準線', 'Reference Line', '基準線・平均線', { usage: 'line', derive: (t) => t.body, rule: '本文文字と同じ' }),
        T('dataLabel', 'データラベル', 'Data Label', 'マークに添える値の文字', { usage: 'text', derive: (t) => t.heading, rule: '見出し文字と同じ' }),
        T('tooltipBg', 'ツールチップ背景', 'Tooltip BG', 'ツールチップの背景', { derive: (t) => t.heading, rule: '見出し文字と同じ' }),
        T('tooltipText', 'ツールチップ文字', 'Tooltip Text', 'ツールチップの文字', { usage: 'text', derive: (t) => t.surface, rule: '面と同じ' }),
        T('selection', '選択マーク', 'Selection', '選択中のマーク', { usage: 'mark', derive: (t) => t.primary, rule: '主役色と同じ' }),
        T('deemphasis', 'その他・非選択', 'De-emphasis', '「その他」や選択されていないマーク', { usage: 'mark', derive: (t) => t.neutral && t.surface && C.mix(t.neutral, t.surface, 0.5), rule: '比較対象と面の中間' }),
        T('noData', 'データなし', 'No Data', '欠損・該当なしのセル', { derive: (t) => t.line, rule: '罫線と同じ' }),
      ],
    },
  ];

  const tokens = [];
  const byKey = {};
  GROUPS.forEach((g) => g.tokens.forEach((t) => { t.group = g.id; tokens.push(t); byKey[t.key] = t; }));

  // 画面上の並び（00 基本情報 / 01 ベース / 02 グラフ / 03 文字）。保存データの形（GROUPS）とは独立
  // advanced: true の節は詳細設定。ステップの中で折りたたんで置く（既定は閉じる）
  // 節の type: tokens（色の一覧）/ layout / categorical / ramps / roles / assignments / typography / numberFormat / meta / rules
  const AREAS = [
    {
      id: 'info', no: '00', label: '基本情報', icon: 'info', sections: [
        { id: 'meta', type: 'meta', label: 'メタ情報', desc: '名前・版・方針' },
        { id: 'rules', type: 'rules', label: '設計原則・配色ルール', desc: '文書に載る文章' },
      ],
    },
    {
      id: 'base', no: '01', label: 'ベース', icon: 'layout-dashboard', desc: '画面の器', sections: [
        { id: 'base-colors', type: 'tokens', label: '画面の色', desc: '背景・面・罫線', keys: ['bg', 'surface', 'surfaceMuted', 'line', 'lineStrong'] },
        { id: 'base-bands', type: 'tokens', label: 'ヘッダー帯・操作帯', desc: 'ダッシュボード上部の帯', keys: ['headerBg', 'headerText', 'controlBg'] },
        { id: 'base-table', type: 'tokens', advanced: true, label: '表', desc: 'ヘッダー・縞・合計行', keys: ['thMain', 'thMainText', 'thSub', 'trGroup', 'trZebra', 'trTotal', 'trSelected'] },
        { id: 'layout', type: 'layout', advanced: true, label: 'レイアウト', desc: '幅・余白・角丸・帯の高さ' },
      ],
    },
    {
      id: 'chart', no: '02', label: 'グラフ', icon: 'palette', desc: 'マークの色と当て方', sections: [
        { id: 'chart-focus', type: 'tokens', label: '主役と比較', desc: '単一系列・強調・前年・二重軸', top: ['primary', 'primaryLight', 'opposite', 'oppositeLight', 'neutral'], keys: ['primary', 'primaryLight', 'opposite', 'oppositeLight', 'neutral', 'primaryHover', 'primaryMuted', 'onPrimary', 'deemphasis', 'selection', 'dualSub'] },
        { id: 'categorical', type: 'categorical', label: '系列', desc: 'カテゴリ色・固定順' },
        { id: 'ramps', type: 'ramps', label: '量・差・区分', desc: '連続・発散・段階' },
        { id: 'roles', type: 'roles', advanced: true, label: 'グラフの色の当て方', desc: '前の手順の色から自動で決まる。変えたい行だけ選び直す' },
        { id: 'assignments', type: 'assignments', advanced: true, label: '固定割当', desc: '繰り返す項目に色を固定' },
        { id: 'chart-inner', type: 'tokens', advanced: true, label: 'グラフの中の線と文字', desc: 'グリッド・軸・基準線・ラベル', keys: ['gridline', 'axis', 'axisLabel', 'referenceLine', 'dataLabel', 'tooltipBg', 'tooltipText', 'noData'] },
      ],
    },
    {
      id: 'text', no: '03', label: '文字', icon: 'file-text', desc: '書体と文字の色', sections: [
        { id: 'typography', type: 'typography', label: '書体とサイズ', desc: 'タイポグラフィ' },
        { id: 'text-colors', type: 'tokens', label: '文字の色', desc: 'どこにでも置く文字', keys: ['heading', 'body', 'muted', 'link', 'disabled'] },
        { id: 'text-status', type: 'tokens', label: '状態の文字', desc: '好調・注意・異常・増減（グラフには使わない）', keys: ['success', 'warning', 'error', 'successText', 'warningText', 'errorText', 'pos', 'neg', 'info', 'successBg', 'warningBg', 'errorBg', 'posBg', 'negBg'] },
        { id: 'number-format', type: 'numberFormat', advanced: true, label: '数値書式', desc: '金額・比率・増減の表記' },
      ],
    },
  ];

  // グラフの色の当て方: 色の選択肢（トークン）と、トークン以外の指定
  const ROLE_SPECIAL = {
    categorical: 'カテゴリ色の順',
    sequential: '連続',
    diverging: '発散',
    scale: '段階 5',
    same: '重ねる元と同じ色',
  };
  const ROLE_TOKENS = ['primary', 'primaryLight', 'opposite', 'oppositeLight', 'primaryHover', 'neutral', 'deemphasis', 'selection', 'dualSub', 'referenceLine', 'heading', 'body'];
  const LINE_TYPES = { '': '−', solid: '実線', dashed: '破線', dotted: '点線' };
  const DEFAULT_ROLES = [
    { id: 'bar-single', chart: '棒（単一）', element: 'すべての棒', color: 'primary', line: '' },
    { id: 'bar-focus-main', chart: '棒（強調）', element: '強調する棒', color: 'primary', line: '' },
    { id: 'bar-focus-other', chart: '棒（強調）', element: 'その他の棒', color: 'neutral', line: '' },
    { id: 'bar-cur', chart: '棒（当年 vs 前年を重ねる）', element: '当年＝細い棒（手前）', color: 'primary', line: '' },
    { id: 'bar-prev', chart: '棒（当年 vs 前年を重ねる）', element: '前年＝幅の広い棒（奥）', color: 'primaryLight', line: '' },
    { id: 'bar-achieve', chart: '棒（達成 vs 未達）', element: '達成', color: 'primary', line: '' },
    { id: 'bar-miss', chart: '棒（達成 vs 未達）', element: '未達', color: 'opposite', line: '' },
    { id: 'bar-plus', chart: '棒（増減）', element: 'プラス', color: 'primary', line: '' },
    { id: 'bar-minus', chart: '棒（増減）', element: 'マイナス', color: 'opposite', line: '' },
    { id: 'stack', chart: '積み上げ・構成比', element: '系列', color: 'categorical', line: '' },
    { id: 'stack-other', chart: '積み上げ・構成比', element: 'その他', color: 'deemphasis', line: '' },
    { id: 'line-single', chart: '折れ線（単一）', element: '線', color: 'primary', line: 'solid' },
    { id: 'line-cur', chart: '折れ線（当年・前年・目標）', element: '当年', color: 'primary', line: 'solid' },
    { id: 'line-prev', chart: '折れ線（当年・前年・目標）', element: '前年', color: 'neutral', line: 'dashed' },
    { id: 'line-target', chart: '折れ線（当年・前年・目標）', element: '目標', color: 'referenceLine', line: 'dotted' },
    { id: 'line-multi', chart: '折れ線（別の指標が複数）', element: '各線', color: 'categorical', line: 'solid' },
    { id: 'dual-bar', chart: '二重軸（量と率）', element: '表＝棒', color: 'primaryLight', line: '' },
    { id: 'dual-line', chart: '二重軸（量と率）', element: '裏＝線', color: 'dualSub', line: 'solid' },
    { id: 'dual-axis-main', chart: '二重軸（量と率）', element: '表の軸タイトル', color: 'primary', line: '' },
    { id: 'dual-axis-sub', chart: '二重軸（量と率）', element: '裏の軸タイトル', color: 'dualSub', line: '' },
    { id: 'dual-same', chart: '二重軸（同じ指標を重ねる）', element: '重ねる点・ラベル', color: 'same', line: '' },
    { id: 'heatmap', chart: 'ヒートマップ', element: 'セル', color: 'sequential', line: '' },
    { id: 'diff', chart: '前年差・予算差', element: '棒', color: 'diverging', line: '' },
    { id: 'index', chart: '指数・評価の区分', element: 'セル・点', color: 'scale', line: '' },
  ];

  // 既定の当て方を変えたら版を上げ、古い既定のままの行を新しい既定に置き換える（state.normalize）
  const ROLES_VERSION = 2;
  const ROLE_PREV_DEFAULTS = { 'bar-miss': ['neutral'], 'bar-prev': ['neutral'] };

  const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

  DSB.schema = {
    groups: GROUPS,
    areas: AREAS,
    roleSpecial: ROLE_SPECIAL,
    roleTokens: ROLE_TOKENS,
    lineTypes: LINE_TYPES,
    defaultRoles: () => JSON.parse(JSON.stringify(DEFAULT_ROLES)),
    rolesVersion: ROLES_VERSION,
    rolePrevDefaults: ROLE_PREV_DEFAULTS,
    tokens,
    byKey,
    inputKeys: tokens.filter((t) => t.input).map((t) => t.key),
    cssVar: (key) => '--ds-' + kebab(key),
    nameOf: (key) => (byKey[key] ? byKey[key].name : key),
    // 固定割当や文書で参照できるトークンの選択肢（表示名つき）
    referenceOptions() {
      return tokens.filter((t) => ['mark', 'text'].includes(t.usage) || t.key === 'primary').map((t) => ({ key: t.key, label: `${t.name}（${t.key}）` }));
    },
  };
})();
