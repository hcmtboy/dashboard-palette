// 編集パネル: トークン・カテゴリ色・スケール・固定割当・タイポ・レイアウト・ルールの入力 UI
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const schema = DSB.schema;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  let root = null;
  let lastR = null;
  let onNotify = () => {};

  // ---- 部品 ----
  function tokenRow(def, S, R) {
    const path = `colors.${def.group}.${def.key}`;
    const manual = S.colors[def.group] && S.colors[def.group][def.key];
    const hex = R.tokens[def.key];
    const isAuto = !manual;
    const dis = def.input ? '' : (isAuto ? 'disabled' : '');
    const lock = def.input ? '' : `<button type="button" class="tk-lock ${isAuto ? 'auto' : 'manual'}" data-action="toggle-auto" data-path="${path}" data-key="${def.key}" title="${isAuto ? '自動導出。クリックで手動にする' : '手動。クリックで自動に戻す'}">${DSB.icon(isAuto ? 'lock' : 'unlock', '', 12)}${isAuto ? '自動' : '手動'}</button>`;
    return `<div class="tk" data-key="${def.key}">
<label class="tk-sw" title="${esc(def.role)}"><input type="color" value="${hex}" data-path="${path}" data-kind="hex" ${dis} aria-label="${esc(def.label)}"></label>
<div class="tk-main"><div class="tk-name">${esc(def.name)}<span class="tk-issue" data-issue-key="${def.key}"></span> <code>${def.key}</code></div><div class="tk-role">${esc(def.role)}${!def.input && isAuto && def.rule ? ` <span class="tk-rule">（${esc(def.rule)}）</span>` : ''}</div></div>
<input class="tk-hex mono" type="text" value="${hex}" data-path="${path}" data-kind="hex" maxlength="7" spellcheck="false" ${dis} aria-label="${esc(def.label)} HEX">
${lock}<div class="tk-suggest" data-suggest-id="token:${def.key}"></div></div>`;
  }

  // 複数のトークングループを1つの節にまとめる（入力トークンを前に、自動トークンは折りたたみ）
  // 色の節。手で入力する色を先頭に並べ、自動で決まる色は折りたたむ（入力が無い節は、そのまま並べる）
  function tokenSection(sec, S, R, open) {
    const defs = sec.keys.map((k) => schema.byKey[k]).filter(Boolean);
    // top: 自動で決まるが、よく使うので入力欄と同じ階層に出す色
    const top = sec.top || [];
    const inputs = defs.filter((t) => t.input || top.includes(t.key));
    const autos = defs.filter((t) => !t.input && !top.includes(t.key));
    const list = (arr) => `<div class="tk-list">${arr.map((t) => tokenRow(t, S, R)).join('')}</div>`;
    let body;
    if (!inputs.length) body = `<div class="fld-hint" style="margin:6px 0 2px">すべて自動で決まる色。必要なものだけ手動にできる</div>${list(autos)}`;
    else body = list(inputs) + (autos.length ? `<details class="ed-auto"><summary>自動で決まる色 <span class="cnt">${autos.length}</span><span class="ed-desc">入力した色から決まる。必要なものだけ手動にできる</span></summary>${list(autos)}</details>` : '');
    const nInput = defs.filter((t) => t.input).length;
    const badge = nInput ? `${nInput} 入力` : '自動';
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="${sec.id}"><summary>${esc(sec.label)} <span class="ed-desc">${esc(sec.desc || '')}</span><span class="cnt">${badge}</span></summary><div class="ed-body">${body}</div></details>`;
  }

  // グラフの色の当て方
  const AUTO = '__auto'; // 選択欄の「自動」の値（保存時は null）
  function rolesSection(S, R, open) {
    const colorOpts = schema.roleTokens.map((k) => ({ value: k, label: schema.byKey[k] ? schema.byKey[k].name : k }))
      .concat(Object.keys(schema.roleSpecial).map((k) => ({ value: k, label: schema.roleSpecial[k] })));
    const lineOpts = Object.keys(schema.lineTypes).map((k) => ({ value: k, label: schema.lineTypes[k] }));
    const labelOf = (k) => (colorOpts.find((o) => o.value === k) || { label: k }).label;
    const defaults = schema.defaultRoles();
    let prevChart = '';
    let manual = 0;
    const rows = (S.chartRoles || []).map((r, i) => {
      const rr = R.rolesList[i] || {};
      const d = defaults.find((x) => x.id === r.id) || {};
      const first = r.chart !== prevChart;
      prevChart = r.chart;
      const isManual = r.color != null || r.line != null;
      if (isManual) manual += 1;
      // 先頭の「自動」は前の手順で決めた色をそのまま使う。手で選ぶとその行だけ固定になる
      // 狭い幅でも色の名前が読めるよう、名前を先に出す
      const cOpts = [{ value: AUTO, label: `${labelOf(d.color)}（自動）` }].concat(colorOpts);
      const lOpts = [{ value: AUTO, label: `${schema.lineTypes[d.line || '']}（自動）` }].concat(lineOpts);
      // グラフ名は見出しの行に出し、要素の行を細くする（入力欄が狭くても選択欄が切れないように）
      const head = first ? `<tr class="role-group"><th colspan="4">${esc(r.chart)}</th></tr>` : '';
      return `${head}<tr data-ri="${i}" class="${isManual ? 'role-manual' : ''}"><td class="role-el">${esc(r.element)}</td>
<td class="role-sw">${roleSwatch(rr, R)}</td>
<td>${select(`chartRoles.${i}.color`, r.color == null ? AUTO : r.color, cOpts)}</td>
<td>${select(`chartRoles.${i}.line`, r.line == null ? AUTO : r.line, lOpts)}</td></tr>`;
    }).join('');
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="roles"><summary>グラフの色の当て方 <span class="ed-desc">グラフの種類ごとの色と線種</span><span class="cnt">${manual ? `手動 ${manual}` : 'すべて自動'}</span></summary><div class="ed-body">
<div class="fld-hint" style="margin:6px 0">どのグラフのどの要素にどの色を使うか。「自動」の行は、ここまでに決めた主役色・反対色・比較対象・系列などから決まり、色を変えると一緒に変わる。変えたい行だけ選び直す。プレビューと文書はこの表に従う。状態の色（好調・注意・異常）は選べない（グラフには使わない）。</div>
<div class="roles-wrap"><table class="roles"><thead><tr><th>要素</th><th></th><th>色</th><th>線種</th></tr></thead><tbody>${rows}</tbody></table></div>
<div class="ed-actions"><button type="button" class="btn sm ghost" data-action="roles-reset">${DSB.icon('rotate-ccw')}すべて自動に戻す</button></div>
</div></details>`;
  }
  function roleSwatch(rr, R) {
    if (rr.colors) return `<span class="role-strip">${rr.colors.slice(0, 9).map((c) => `<i style="background:${c}"></i>`).join('')}</span>`;
    const hex = rr.color === 'same' ? R.roleHex('dual-same') : rr.hex;
    return `<i class="chipi" style="background:${hex || 'transparent'}"></i>`;
  }

  function field(label, control, hint) {
    return `<div class="fld"><label class="fld-label">${esc(label)}</label>${control}${hint ? `<div class="fld-hint">${esc(hint)}</div>` : ''}</div>`;
  }
  const textInput = (path, value, opts) => `<input type="text" class="in" value="${esc(value)}" data-path="${path}" data-kind="text" ${opts || ''}>`;
  const numInput = (path, value, opts) => `<input type="number" class="in num" value="${esc(value)}" data-path="${path}" data-kind="number" ${opts || ''}>`;
  const textarea = (path, value, kind, rows) => `<textarea class="in" rows="${rows || 3}" data-path="${path}" data-kind="${kind || 'text'}">${esc(Array.isArray(value) ? value.join('\n') : value)}</textarea>`;
  const select = (path, value, options, kind) => `<select class="in" data-path="${path}" data-kind="${kind || 'text'}">${options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  const colorPair = (path, hex, extra) => `<span class="cpair"><label class="tk-sw"><input type="color" value="${hex}" data-path="${path}" data-kind="hex" ${extra || ''}></label><input class="tk-hex mono" type="text" value="${hex}" data-path="${path}" data-kind="hex" maxlength="7" spellcheck="false" ${extra || ''}></span>`;

  function categoricalSection(S, R, open) {
    const list = S.colors.categorical || [];
    const rows = list.map((c, i) => `<div class="tk cat" data-index="${i}">
<span class="cat-no">${i + 1}</span>
<label class="tk-sw"><input type="color" value="${esc(C.normalizeHex(c.hex) || '#888888')}" data-path="colors.categorical.${i}.hex" data-kind="hex"></label>
<input class="tk-hex mono" type="text" value="${esc(C.normalizeHex(c.hex) || '')}" data-path="colors.categorical.${i}.hex" data-kind="hex" maxlength="7" spellcheck="false">
<input class="in cat-name" type="text" value="${esc(c.name || '')}" placeholder="名前" data-path="colors.categorical.${i}.name" data-kind="text">
<span class="cat-shade" title="light / dark（自動）"><i style="background:${R.categorical[i] ? R.categorical[i].light : '#fff'}"></i><i style="background:${R.categorical[i] ? R.categorical[i].dark : '#000'}"></i></span>
<span class="tk-issue" data-cat-issue="${i}"></span>
<button type="button" class="btn-icon" data-action="cat-remove" data-index="${i}" title="削除" aria-label="削除">${DSB.icon('x', '', 14)}</button>
<div class="tk-suggest" data-suggest-id="cat:${i}"></div>
</div>`).join('');
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="categorical"><summary>系列 <span class="ed-desc">カテゴリ色・固定順</span><span class="cnt">${list.length} 色</span></summary><div class="ed-body">
${rows}
<div class="ed-actions">
<button type="button" class="btn sm" data-action="cat-add" ${list.length >= 8 ? 'disabled' : ''}>${DSB.icon('plus')}追加</button>
<button type="button" class="btn sm" data-action="cat-optimize" title="隣り合う色の差が最も大きくなる並び順にする（先頭は固定）">${DSB.icon('shuffle')}並び順を最適化</button>
<button type="button" class="btn sm" data-action="cat-candidates" title="主役色の色相を起点に、等間隔の色相で候補を作って置き換える">${DSB.icon('wand')}候補を生成</button>
<span class="inline"><button type="button" class="btn sm" data-action="cat-equalize" title="全色の明るさを同じ値に揃える（0 が黒、1 が白）">${DSB.icon('sliders')}明るさを揃える</button><input type="number" class="in num xs" id="cat-eq-l" value="0.60" step="0.01" min="0.3" max="0.9" aria-label="明るさ"></span>
</div>
<div class="fld-hint">2〜8色（推奨6以下）。隣り合う色が見分けられるよう、色相と明るさを離す。</div>
<div class="cat-other"><div class="ed-sub">常に最後に置く色（並び替え・候補生成の対象外）</div>${tokenRow(schema.byKey.deemphasis, S, R)}</div>
</div></details>`;
  }

  // 各段の編集 UI。段の色を変えるとその段が固定され、固定した段の間は自動で補間される
  // 帯と入力欄を 1 つのグリッドにする。各段: スウォッチ（クリックで色を選ぶ）＋ 固定の切り替え ＋ 真下の HEX 欄
  function stepsEditor(ramp, colors, pinned) {
    return `<div class="ramp-grid" data-ramp="${ramp}" style="grid-template-columns:repeat(${colors.length},1fr)">${colors.map((h, i) => {
      const on = pinned.includes(i);
      return `<div class="stepc ${on ? 'pinned' : ''}" data-index="${i}">
<label class="ramp-chip" style="background:${h}" title="クリックで色を選ぶ（変えるとこの段は固定になる）"><input type="color" value="${h}" data-kind="hex" data-ramp="${ramp}" data-index="${i}" aria-label="${i + 1}段目"></label>
<button type="button" class="pin-toggle" data-action="pin-toggle" data-ramp="${ramp}" data-index="${i}" aria-pressed="${on}" title="${on ? '固定中。クリックで自動に戻す（色は「更新」まで変わらない）' : '自動。クリックでこの色に固定する'}">${DSB.icon(on ? 'lock' : 'unlock', '', 11)}</button>
<input class="tk-hex mono" type="text" value="${h}" data-kind="hex" data-ramp="${ramp}" data-index="${i}" maxlength="7" spellcheck="false" aria-label="${i + 1}段目 HEX">
</div>`;
    }).join('')}</div>`;
  }
  // 更新（固定していない段を計算し直す）とリセット
  function rampActions(ramp, R) {
    const pinned = (R.pinned && R.pinned[ramp]) || [];
    const shown = ramp === 'scale' ? R.scale.colors : R[ramp];
    const computed = R.computed ? R.computed[ramp] : shown;
    const stale = shown.some((c, i) => c !== computed[i]);
    return `<div class="ed-actions ramp-actions"><button type="button" class="btn sm ${stale ? 'primary' : ''}" data-action="ramp-update" data-ramp="${ramp}" title="固定していない段を、基準色と固定した段から計算し直す">${DSB.icon('rotate-ccw')}自動の段を更新${stale ? '（未反映の変更あり）' : ''}</button>${pinned.length ? `<button type="button" class="btn sm ghost" data-action="ramp-reset" data-ramp="${ramp}">${DSB.icon('x')}固定をすべて外す（${pinned.length}）</button>` : ''}</div>`;
  }

  function rampSection(S, R, open) {
    const seq = S.colors.sequential;
    const div = S.colors.diverging;
    const stepOpts = (arr) => arr.map((n) => ({ value: n, label: `${n} 段` }));
    const pinned = R.pinned || { sequential: [], diverging: [], scale: [] };

    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="ramps"><summary>連続・発散・段階 <span class="ed-desc">基準色と段数から自動生成。各段は直接編集できる</span></summary><div class="ed-body">
<h4>連続（量の大小・ヒートマップ）</h4>
<div class="fld-row"><span class="lbl">基準色</span><label class="chk"><input type="checkbox" data-action="seq-base-primary" ${seq.base ? '' : 'checked'}> 主役色を使う</label>${seq.base ? colorPair('colors.sequential.base', seq.base) : ''}<span class="lbl" style="margin-left:8px">段数</span>${select('colors.sequential.steps', seq.steps, stepOpts([5, 6, 7, 8, 9]), 'number')}</div>
${stepsEditor('sequential', R.sequential, pinned.sequential)}
${rampActions('sequential', R)}
<div class="fld-hint">薄い側から濃い側へ。色を変えた段は固定（錠）になる。「自動の段を更新」を押すと、固定していない段が基準色と固定した段からなめらかに計算し直される。段数を変えると固定は解除される。</div>

<h4>発散（基準値±）</h4>
<div class="fld-row pole-row">
<span class="pole"><span class="lbl">負の極（反対色）</span>${colorPair('colors.brand.opposite', R.tokens.opposite)}</span>
<span class="pole"><span class="lbl">正の極</span><label class="chk"><input type="checkbox" data-action="div-pos-primary" ${div.posPole ? '' : 'checked'}> 主役色</label>${div.posPole ? colorPair('colors.diverging.posPole', div.posPole) : ''}</span>
<span class="pole"><span class="lbl">中央</span><label class="chk"><input type="checkbox" data-action="div-mid-bg" ${div.mid ? '' : 'checked'}> 背景色</label>${div.mid ? colorPair('colors.diverging.mid', div.mid) : ''}</span>
<span class="pole"><span class="lbl">段数</span>${select('colors.diverging.steps', div.steps, stepOpts([5, 7, 9]), 'number')}</span>
</div>
<div class="fld-hint">負の極の明度は正極に合わせて自動補正される（${R.poles.neg}）</div>
${stepsEditor('diverging', R.diverging, pinned.diverging)}
${rampActions('diverging', R)}
<div class="fld-hint">負の極側 → 中央 → 正の極側。背景用の極薄5段は自動: ${R.divergingPale.join(' ')}</div>

<h4>段階5（離散）</h4>
${stepsEditor('scale', R.scale.colors, pinned.scale)}
<div class="scale-grid">${R.scale.labels.map((l, i) => `<input type="text" class="in" value="${esc(l)}" data-path="colors.scale.labels.${i}" data-kind="text" aria-label="段階${i + 1}のラベル">`).join('')}</div>
<div class="scale-grid th"><span></span>${R.scale.thresholds.map((v, i) => `<input type="number" class="in num" value="${v}" data-path="colors.scale.thresholds.${i}" data-kind="number" aria-label="しきい値${i + 1}">`).join('')}</div>
${rampActions('scale', R)}
<div class="fld-hint">発散の両極から自動生成（正の極 / 正の淡色 / 中央グレー / 負の淡色 / 負の極）。しきい値は降順（例 130 / 110 / 90 / 70）。</div>
</div></details>`;
  }

  function assignmentsSection(S, R, open) {
    const refs = schema.referenceOptions().concat(R.categorical.map((c, i) => ({ key: `cat${i + 1}`, label: `カテゴリ${i + 1}（${c.name}）` })));
    const rows = (S.assignments || []).map((a, i) => `<div class="asg" data-index="${i}">
<i class="chipi" style="background:${R.assignments[i] && R.assignments[i].hex ? R.assignments[i].hex : 'transparent'}"></i>
<input type="text" class="in" value="${esc(a.label)}" placeholder="項目" data-path="assignments.${i}.label" data-kind="text">
${select(`assignments.${i}.token`, a.token, refs.map((r) => ({ value: r.key, label: r.label })))}
<input type="text" class="in" value="${esc(a.note)}" placeholder="備考" data-path="assignments.${i}.note" data-kind="text">
<button type="button" class="btn-icon" data-action="asg-remove" data-index="${i}" aria-label="削除">${DSB.icon('x', '', 14)}</button>
</div>`).join('');
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="assignments"><summary>固定割当 <span class="ed-desc">繰り返す項目に色を固定</span><span class="cnt">${(S.assignments || []).length}</span></summary><div class="ed-body">${rows}<div class="ed-actions"><button type="button" class="btn sm" data-action="asg-add">${DSB.icon('plus')}追加</button></div></div></details>`;
  }

  function typographySection(S, open) {
    const ty = S.typography;
    const sz = ty.sizes || {};
    const sizeKeys = [['display', 'Display'], ['h1', 'H1'], ['h2', 'H2'], ['h3', 'H3'], ['body', '本文'], ['caption', 'キャプション'], ['kpiValue', 'KPI 値'], ['kpiLabel', 'KPI ラベル']];
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="typography"><summary>書体とサイズ <span class="ed-desc">タイポグラフィ</span></summary><div class="ed-body">
${field('書体', select('typography.family', ty.family, DSB.fonts.list.map((f) => ({ value: f.family, label: f.label })).concat(DSB.fonts.byFamily(ty.family) ? [] : [{ value: ty.family, label: `${ty.family}（カスタム）` }])), 'Google Fonts にある書体はプレビューにも読み込まれる。OS 標準の書体は環境により表示が変わる')}
<div class="grid4">${sizeKeys.map(([k, l]) => field(l, numInput(`typography.sizes.${k}`, sz[k], 'min="8" max="96"'))).join('')}</div>
<label class="chk"><input type="checkbox" data-path="typography.tabularNums" data-kind="bool" ${ty.tabularNums !== false ? 'checked' : ''}> 数値は等幅数字（tabular-nums）</label>
</div></details>`;
  }

  function numberFormatSection(S, open) {
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="number-format"><summary>数値書式 <span class="ed-desc">金額・比率・増減の表記</span></summary><div class="ed-body">
${field('数値書式', textarea('numberFormat', S.numberFormat, 'text', 3), '例: 金額は千円単位・カンマ区切り。比率は小数1桁。増減は符号つき（+4.2% / -0.8pt）。色だけで伝えないよう ▲▼ を付ける')}
</div></details>`;
  }

  function layoutSection(S, open) {
    const ly = S.layout;
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="layout"><summary>レイアウト <span class="ed-desc">幅・余白・角丸・帯の高さ</span></summary><div class="ed-body">
<div class="grid4">
${field('幅 px', numInput('layout.width', ly.width, 'min="800" max="2400" step="10"'))}
${field('外周 px', numInput('layout.outer', ly.outer, 'min="0" max="64"'))}
${field('カード間 px', numInput('layout.gap', ly.gap, 'min="0" max="64"'))}
${field('1行の最大カード', numInput('layout.maxCardsPerRow', ly.maxCardsPerRow, 'min="1" max="8"'))}
${field('角丸 バッジ', numInput('layout.radius.badge', ly.radius.badge, 'min="0" max="32"'))}
${field('角丸 標準', numInput('layout.radius.element', ly.radius.element, 'min="0" max="32"'))}
${field('角丸 カード', numInput('layout.radius.card', ly.radius.card, 'min="0" max="32"'))}
${field('角丸 モーダル', numInput('layout.radius.modal', ly.radius.modal, 'min="0" max="32"'))}
${field('ヘッダー帯 px', numInput('layout.bands.header', ly.bands.header, 'min="32" max="120"'))}
${field('操作帯 px', numInput('layout.bands.control', ly.bands.control, 'min="0" max="120"'))}
${field('フッター px', numInput('layout.bands.footer', ly.bands.footer, 'min="0" max="80"'))}
${field('影', select('layout.shadow', ly.shadow, [{ value: 'none', label: 'なし（枠線）' }, { value: 'soft', label: '薄い影' }]))}
</div>
</div></details>`;
  }

  function metaSection(S, open) {
    const m = S.meta;
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="meta"><summary>メタ情報 <span class="ed-desc">名前・版・方針</span></summary><div class="ed-body">
${field('システム名', textInput('meta.name', m.name))}
<div class="grid2">${field('クライアント', textInput('meta.client', m.client))}${field('版', textInput('meta.version', m.version))}</div>
<div class="grid2">${field('Tableau パレット接頭辞', textInput('meta.palettePrefix', m.palettePrefix))}${field('更新日', textInput('meta.updated', m.updated, 'placeholder="YYYY-MM-DD"'))}</div>
${field('方針（一文）', textarea('meta.policy', m.policy, 'text', 2))}
</div></details>`;
  }

  function rulesSection(S, open) {
    return `<details class="ed-sec" ${open ? 'open' : ''} data-sec="rules"><summary>設計原則・配色ルール <span class="ed-desc">文書に載る文章</span></summary><div class="ed-body">
${field('設計原則（1行1項目）', textarea('principles', S.principles, 'lines', 6))}
${field('Do（1行1項目）', textarea('rules.do', S.rules.do, 'lines', 5))}
${field("Don't（1行1項目）", textarea('rules.dont', S.rules.dont, 'lines', 5))}
</div></details>`;
  }

  // ---- 描画 ----
  // ---- ステップ（00 基本情報 / 01 ベース / 02 グラフ / 03 文字）----
  // 1画面に1ステップ。どのステップへもクリックで移れる（順番に進める必要はない）
  let activeStep = null;
  let lastChecks = null;
  const DEFAULT_STEP = 'base';
  // チェックの区分 → ステップ
  const stepOfGroup = (id) => (id === 'base' ? 'base' : id.indexOf('chart') === 0 ? 'chart' : id.indexOf('text') === 0 ? 'text' : null);
  // そのステップの NG の件数（00 基本情報は検査なし）
  function stepFails(stepId) {
    if (!lastChecks || stepId === 'info') return 0;
    return lastChecks.groups.filter((g) => stepOfGroup(g.id) === stepId).reduce((n, g) => n + DSB.checks.groupCount(g).fail, 0);
  }
  // 節 → チェックの区分（目次に NG の件数を出す）
  const SEC_GROUPS = { 'chart-focus': ['chart-focus'], categorical: ['chart-series'], ramps: ['chart-scales'], 'chart-inner': ['chart-inner'], 'text-colors': ['text'], 'text-status': ['text-status'] };
  function secFails(secId) {
    const ids = SEC_GROUPS[secId];
    if (!lastChecks || !ids) return 0;
    return lastChecks.groups.filter((g) => ids.includes(g.id)).reduce((n, g) => n + DSB.checks.groupCount(g).fail, 0);
  }

  // 節が「入力済み」か。手で決める項目が埋まっていれば完了（自動で決まる項目だけの節は常に完了）
  function secComplete(sec, S) {
    const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';
    switch (sec.type) {
      case 'tokens': return sec.keys.map((k) => schema.byKey[k]).filter((d) => d && d.input)
        .every((d) => nonEmpty(S.colors[d.group] && S.colors[d.group][d.key]));
      case 'meta': return nonEmpty(S.meta && S.meta.name) && nonEmpty(S.meta && S.meta.policy);
      case 'rules': return (S.principles || []).length > 0 || ((S.rules && S.rules.do) || []).length > 0;
      case 'categorical': return (S.colors.categorical || []).length >= 2;
      case 'typography': return nonEmpty(S.typography && S.typography.family);
      case 'numberFormat': return nonEmpty(S.numberFormat);
      default: return true; // レイアウト・量差区分・当て方・固定割当は既定値で成り立つ
    }
  }
  // 丸の状態: on＝今の場所（塗り）、done＝入力済みで NG なし（チェック）、ng＝NG の件数（赤い数字）、それ以外は未入力
  function markOf(isOn, complete, fails) {
    return { on: isOn, done: !isOn && complete && fails === 0, fails };
  }
  function stepMark(a, step, S) {
    return markOf(a.id === step, a.sections.every((sec) => secComplete(sec, S)), stepFails(a.id));
  }
  function stepInner(a, m) {
    return m.done ? DSB.icon('check', '', 14) : `<span>${a.no}</span>`;
  }
  function stepNg(m) {
    return m.fails ? `NG ${m.fails}` : '';
  }

  function currentStep() {
    let id = activeStep || DSB.store.prefs.get().editorStep || DEFAULT_STEP;
    if (!schema.areas.some((a) => a.id === id)) id = DEFAULT_STEP;
    activeStep = id;
    return id;
  }
  // 節の外側の折りたたみ（details）を、見出し付きの区切り（section）に変える。中の「自動で決まる色」の折りたたみは残す
  const flatten = (html) => html
    .replace(/^\s*<details class="ed-sec"[^>]*data-sec="([^"]+)"><summary>/, '<section class="ed-sec flat" data-sec="$1" id="ed-sec-$1"><div class="ed-sec-head">')
    .replace('</summary>', '</div>')
    .replace(/<\/details>\s*$/, '</section>');

  // 詳細設定の節（折りたたみ）の開閉を、描き直しても保つ
  const advOpen = new Set();
  function rememberAdv() {
    if (!root) return;
    root.querySelectorAll('details.ed-sec.adv').forEach((d) => { if (d.open) advOpen.add(d.dataset.sec); else advOpen.delete(d.dataset.sec); });
  }
  // 詳細設定の節: 外側の折りたたみを残し、「詳細」の目印を付ける
  const advanced = (html, id) => html
    .replace(/^\s*<details class="ed-sec"[^>]*data-sec="([^"]+)"><summary>/, '<details class="ed-sec adv" ' + (advOpen.has(id) ? 'open ' : '') + 'data-sec="$1" id="ed-sec-$1"><summary><span class="adv-tag">詳細</span>');

  // ステップの丸と節の見出しのチェックを、今の入力とチェック結果に合わせる（描き直さない）
  function updateMarks() {
    if (!root) return;
    const S = DSB.store.get();
    const step = currentStep();
    root.querySelectorAll('[data-step-dot]').forEach((el) => {
      const a = schema.areas.find((x) => x.id === el.dataset.stepDot);
      const m = stepMark(a, step, S);
      const inner = stepInner(a, m);
      if (el.dataset.html !== inner) { el.innerHTML = inner; el.dataset.html = inner; }
      const ng = el.parentElement.querySelector('[data-step-ng]');
      ng.textContent = stepNg(m);
      ng.title = m.fails ? `NG ${m.fails} 件` : '';
      el.parentElement.className = `tab ed-tab${m.on ? ' on' : m.done ? ' done' : ''}`;
    });
    // 節の見出し: 入力済みで NG がなければチェック
    const area = schema.areas.find((x) => x.id === step);
    root.querySelectorAll('[data-sec-mark]').forEach((el) => {
      const sec = area && area.sections.find((x) => x.id === el.dataset.secMark);
      const done = !!sec && secComplete(sec, S) && secFails(sec.id) === 0;
      const inner = done ? DSB.icon('check', '', 12) : '';
      if (el.dataset.html !== inner) { el.innerHTML = inner; el.dataset.html = inner; el.title = done ? '入力済み' : ''; }
    });
  }

  function render(S, R) {
    rememberAdv();
    lastR = R;
    const step = currentStep();
    const idx = schema.areas.findIndex((a) => a.id === step);
    const area = schema.areas[idx];
    const sectionHtml = (sec) => {
      switch (sec.type) {
        case 'tokens': return tokenSection(sec, S, R, true);
        case 'meta': return metaSection(S, true);
        case 'rules': return rulesSection(S, true);
        case 'layout': return layoutSection(S, true);
        case 'categorical': return categoricalSection(S, R, true);
        case 'ramps': return rampSection(S, R, true);
        case 'roles': return rolesSection(S, R, true);
        case 'assignments': return assignmentsSection(S, R, true);
        case 'typography': return typographySection(S, true);
        case 'numberFormat': return numberFormatSection(S, true);
        default: return '';
      }
    };
    const steps = schema.areas.map((a) => {
      const m = stepMark(a, step, S);
      return `<button type="button" class="tab ed-tab${m.on ? ' on' : m.done ? ' done' : ''}" role="tab" aria-selected="${a.id === step}" data-action="step" data-step="${a.id}" title="${a.no} ${esc(a.label)}${a.desc ? `（${esc(a.desc)}）` : ''}"><span class="ed-tab-no" data-step-dot="${a.id}">${stepInner(a, m)}</span><span class="ed-tab-label">${esc(a.label)}</span><span class="ed-tab-ng" data-step-ng>${stepNg(m)}</span></button>`;
    }).join('');
    const prevA = schema.areas[idx - 1], nextA = schema.areas[idx + 1];
    const nav = `<div class="ed-stepnav">${prevA ? `<button type="button" class="btn sm ghost" data-action="step" data-step="${prevA.id}">${DSB.icon('chevron-left')}${prevA.no} ${esc(prevA.label)}</button>` : '<span></span>'}${nextA ? `<button type="button" class="btn sm" data-action="step" data-step="${nextA.id}">${nextA.no} ${esc(nextA.label)}${DSB.icon('chevron-right')}</button>` : ''}</div>`;
    // 編集の手順はプレビュー側と同じタブの形で上に置く（スクロールしても上に残る）
    root.innerHTML = `<div class="ed"><div class="ed-tabbar"><nav class="tabs ed-tabs" role="tablist" aria-label="編集の手順">${steps}</nav></div><div class="ed-panel"><p class="ed-area-desc">${esc(area.desc || '')}</p><div class="ed-panel-body"><div class="ed-content">${area.sections.map((sec) => (sec.advanced ? advanced(sectionHtml(sec), sec.id) : flatten(sectionHtml(sec)))).join('')}${nav}</div></div></div></div>`;
    mountIssueSlots();
    updateIssues();
    updateMarks();
  }

  function showStep(id, focusSection) {
    if (!schema.areas.some((a) => a.id === id)) return;
    activeStep = id;
    DSB.store.prefs.set({ editorStep: id });
    const S = DSB.store.get();
    render(S, lastR || DSB.resolve(S));
    const pane = root.closest('.editor-pane');
    if (pane) pane.scrollTop = 0;
    if (focusSection) {
      const sec = root.querySelector(`#ed-sec-${focusSection}`);
      if (sec) sec.scrollIntoView({ block: 'start' });
    }
  }

  // ---- 入力欄の近くに WARN・NG を出す ----
  // 目立たせない: 色の行と節の見出しに小さなアイコンだけを置き、理由はマウスを乗せたときの吹き出しで見せる
  const STATE_LABEL = { fail: 'NG', warn: 'WARN' };
  const worstOf = (list) => (list.some((x) => x.state === 'fail') ? 'fail' : 'warn');
  // 吹き出しの中身は検査名と理由の要点だけ（直し方や計測の詳細はチェックタブ）
  // NG になる境目や「注意にしている訳」の補足の文は省く
  const shortWhy = (x) => String(x.why || x.detail).replace(/（[^）]*NG[^）]*）/g, '').split('。').filter((t) => t && t.indexOf('NG') < 0).join('。');
  const popItem = (x, brief) => `<div class="iss-item ${x.state}"><b>${STATE_LABEL[x.state]}</b>${esc(x.name.replace(/^.*（参考）: /, ''))}${brief ? '' : `<span>${esc(shortWhy(x))}</span>`}${(x.suggestions || []).map((s) => `<span class="iss-sg"><i style="background:${s.to}"></i>推奨 ${esc(s.label)} ${s.to}</span>`).join('')}</div>`;
  // 節の見出しのアイコンは件数つき。色の行のアイコンでも理由が見られる検査は、検査名だけにする（onRow）
  function issueIcon(list, withCount, onRow) {
    if (!list.length) return '';
    const label = list.map((x) => `${STATE_LABEL[x.state]} ${x.name}`).join('、');
    const n = withCount && list.length > 1 ? `<span class="iss-n">${list.length}</span>` : '';
    const items = list.map((x) => popItem(x, !!(onRow && onRow.has(x)))).join('');
    return `<span class="iss-ic ${worstOf(list)}" tabindex="0" role="button" aria-label="${esc(label)}">${DSB.icon('alert-triangle', '', 12)}${n}<template>${items}</template></span>`;
  }
  function issuesBy() {
    const byKey = {}, bySec = {};
    if (!lastChecks) return { byKey, bySec };
    DSB.checks.parts(lastChecks).forEach((x) => {
      if (x.state === 'pass') return;
      (x.keys || []).forEach((k) => { (byKey[k] = byKey[k] || []).push(x); });
      (x.secs || []).forEach((sid) => { (bySec[sid] = bySec[sid] || []).push(x); });
    });
    // NG を先に
    const order = (p, q) => (p.state === q.state ? 0 : p.state === 'fail' ? -1 : 1);
    Object.values(byKey).forEach((l) => l.sort(order));
    Object.values(bySec).forEach((l) => l.sort(order));
    return { byKey, bySec };
  }
  function updateIssues() {
    if (!root) return;
    const { byKey, bySec } = issuesBy();
    const setHtml = (el, html) => { if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; } };
    root.querySelectorAll('[data-issue-key]').forEach((el) => setHtml(el, issueIcon(byKey[el.dataset.issueKey] || [], false)));
    // 系列: 検査で名前が挙がった色の行にアイコン
    const catHits = new Set();
    root.querySelectorAll('[data-cat-issue]').forEach((el) => {
      const c = lastR && lastR.categorical[Number(el.dataset.catIssue)];
      const hits = c ? (bySec.categorical || []).filter((x) => String(x.detail).toUpperCase().indexOf(c.hex.toUpperCase()) >= 0) : [];
      hits.forEach((x) => catHits.add(x));
      setHtml(el, issueIcon(hits, false));
    });
    // 節の見出し: その節の問題をまとめたアイコンと件数（閉じた節でも気づけるように）
    root.querySelectorAll('[data-issues-count]').forEach((el) => {
      const sec = el.closest('.ed-sec');
      const id = el.dataset.issuesCount;
      const items = new Set(bySec[id] || []);
      const onRow = new Set(id === 'categorical' ? catHits : []);
      if (sec) sec.querySelectorAll('[data-issue-key]').forEach((k) => (byKey[k.dataset.issueKey] || []).forEach((x) => { items.add(x); onRow.add(x); }));
      const list = Array.from(items).sort((p, q) => (p.state === q.state ? 0 : p.state === 'fail' ? -1 : 1));
      setHtml(el, issueIcon(list, true, onRow));
    });
    // NG の色の行に、推奨の色と「この色にする」を出す
    const sgById = {};
    if (lastChecks) DSB.checks.parts(lastChecks).forEach((p) => (p.suggestions || []).forEach((s) => {
      const cur = sgById[s.id] || (sgById[s.id] = { s, why: [] });
      cur.why.push(p.name.replace(/^.*（参考）: /, ''));
    }));
    root.querySelectorAll('[data-suggest-id]').forEach((el) => {
      const hit = sgById[el.dataset.suggestId];
      setHtml(el, hit ? `${DSB.suggest.html([hit.s], { name: false, button: true })}<span class="sg-why">NG: ${esc(hit.why.join('、'))}</span>` : '');
    });
    if (popFor && !popFor.isConnected) hidePop();
  }
  // 節の見出しに、アイコンを置く場所を差し込む
  function mountIssueSlots() {
    root.querySelectorAll('.ed-content > .ed-sec').forEach((sec) => {
      const head = sec.querySelector(':scope > summary, :scope > .ed-sec-head');
      if (head) head.insertAdjacentHTML('beforeend', `<span class="sec-issue-count" data-issues-count="${sec.dataset.sec}"></span><span class="sec-mark" data-sec-mark="${sec.dataset.sec}"></span>`);
    });
  }

  // 吹き出し: 画面の端からはみ出さないよう、アイコンの下（入らなければ上）に出す
  let pop = null;
  let popFor = null;
  function showPop(ic) {
    const src = ic.querySelector('template');
    if (!src) return;
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'iss-pop';
      pop.setAttribute('role', 'tooltip');
      document.body.appendChild(pop);
    }
    pop.innerHTML = src.innerHTML;
    pop.hidden = false;
    popFor = ic;
    const r = ic.getBoundingClientRect();
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8));
    const top = r.bottom + 6 + h > window.innerHeight - 8 ? r.top - h - 6 : r.bottom + 6;
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(8, top)}px`;
  }
  function hidePop() {
    if (pop) pop.hidden = true;
    popFor = null;
  }
  function bindPop() {
    root.addEventListener('mouseover', (e) => { const ic = e.target.closest('.iss-ic'); if (ic && ic !== popFor) showPop(ic); });
    root.addEventListener('mouseout', (e) => { const ic = e.target.closest('.iss-ic'); if (ic && !ic.contains(e.relatedTarget)) hidePop(); });
    root.addEventListener('focusin', (e) => { const ic = e.target.closest('.iss-ic'); if (ic) showPop(ic); });
    root.addEventListener('focusout', (e) => { if (e.target.closest('.iss-ic')) hidePop(); });
    // タッチ操作ではタップで開き、ほかの場所のタップで閉じる。見出しの中にあっても節は開閉しない
    root.addEventListener('click', (e) => {
      const ic = e.target.closest('.iss-ic');
      if (!ic) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      showPop(ic);
    });
    document.addEventListener('click', (e) => { if (popFor && !e.target.closest('.iss-ic')) hidePop(); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePop(); });
  }

  // チェック結果をステップと目次の丸、入力欄の近くの表示に出す（再描画はしない）
  function setChecks(checks) {
    lastChecks = checks;
    updateMarks();
    updateIssues();
  }

  // 自動トークンの表示値だけを更新（入力中のフォーカスを保つ）
  function refresh(R) {
    lastR = R;
    if (!root) return;
    updateMarks();
    schema.tokens.forEach((def) => {
      const hex = R.tokens[def.key];
      // 同じ色が複数の節に出ることがある（例: その他・非選択）。入力中の欄以外はすべて揃える
      root.querySelectorAll(`.tk[data-key="${def.key}"]`).forEach((row) => {
        row.querySelectorAll('input[type="color"], .tk-hex').forEach((inp) => {
          if (inp === document.activeElement) return;
          if (def.input || inp.disabled || inp.value.toUpperCase() !== hex) inp.value = hex;
        });
      });
    });
    // グラフの色の当て方の見本
    // 手で選んだ行の数と行の印も、選び直したときに合わせる
    let manualRoles = 0;
    root.querySelectorAll('table.roles tbody tr[data-ri]').forEach((tr) => {
      const cell = tr.querySelector('.role-sw');
      const rr = R.rolesList[Number(tr.dataset.ri)];
      if (cell && rr) cell.innerHTML = roleSwatch(rr, R);
      const isManual = !!rr && (!rr.colorAuto || !rr.lineAuto);
      if (isManual) manualRoles += 1;
      tr.classList.toggle('role-manual', isManual);
    });
    const rolesCnt = root.querySelector('[data-sec="roles"] > summary .cnt');
    if (rolesCnt) rolesCnt.textContent = manualRoles ? `手動 ${manualRoles}` : 'すべて自動';
    root.querySelectorAll('.cat').forEach((row) => {
      const i = Number(row.dataset.index);
      const c = R.categorical[i];
      const sh = row.querySelectorAll('.cat-shade i');
      if (c && sh.length === 2) { sh[0].style.background = c.light; sh[1].style.background = c.dark; }
    });
    root.querySelectorAll('.asg').forEach((row) => {
      const i = Number(row.dataset.index);
      const a = R.assignments[i];
      const chip = row.querySelector('.chipi');
      if (chip) chip.style.background = a && a.hex ? a.hex : 'transparent';
    });
    // スケールの各段と帯（補間結果を反映。入力中の欄は触らない）
    const rampColors = { sequential: R.sequential, diverging: R.diverging, scale: R.scale.colors };
    const pinned = R.pinned || {};
    Object.keys(rampColors).forEach((ramp) => {
      const colors = rampColors[ramp];
      root.querySelectorAll(`.ramp-grid[data-ramp="${ramp}"] .stepc`).forEach((cell) => {
        const i = Number(cell.dataset.index);
        if (colors[i] == null) return;
        cell.classList.toggle('pinned', (pinned[ramp] || []).includes(i));
        const chip = cell.querySelector('.ramp-chip');
        if (chip) chip.style.background = colors[i];
        cell.querySelectorAll('input').forEach((inp) => { if (inp !== document.activeElement) inp.value = colors[i]; });
      });
    });
  }

  // ---- イベント ----
  function readValue(el) {
    const kind = el.dataset.kind;
    if (el.value === AUTO) return null; // 「自動」の選択肢
    if (kind === 'hex') return C.normalizeHex(el.value);
    if (kind === 'number') { const n = Number(el.value); return Number.isFinite(n) ? n : null; }
    if (kind === 'bool') return !!el.checked;
    if (kind === 'lines') return el.value.split('\n').map((s) => s.trim()).filter(Boolean);
    return el.value;
  }

  // スケールの段の色: 表示中の色（colors）を直接書き換え、その段を固定にする。他の段は「更新」まで動かさない
  function setRampStep(ramp, i, hex) {
    const R = lastR || DSB.resolve(DSB.store.get());
    DSB.store.update((s) => {
      const cfg = s.colors[ramp];
      const shown = ramp === 'scale' ? R.scale.colors : R[ramp];
      if (!Array.isArray(cfg.colors) || cfg.colors.length !== shown.length) cfg.colors = shown.slice();
      cfg.colors[i] = hex;
      cfg.pins = cfg.pins || {};
      cfg.pins[i] = hex;
    });
    const cell = root.querySelector(`.ramp-grid[data-ramp="${ramp}"] .stepc[data-index="${i}"]`);
    if (cell) { cell.classList.add('pinned'); const b = cell.querySelector('.pin-toggle'); if (b) { b.setAttribute('aria-pressed', 'true'); b.innerHTML = DSB.icon('lock', '', 11); } }
    markStale(ramp);
  }
  // 「更新」ボタンに未反映の印を付ける
  function markStale(ramp) {
    const btn = root.querySelector(`[data-action="ramp-update"][data-ramp="${ramp}"]`);
    if (btn && !btn.classList.contains('primary')) { btn.classList.add('primary'); btn.innerHTML = `${DSB.icon('rotate-ccw')}自動の段を更新（未反映の変更あり）`; }
  }
  // 基準色や極が変わったら、表示中の色を捨てて自動計算に戻す（固定した段は残す）
  function clearRampCache(ramps) {
    DSB.store.update((s) => { ramps.forEach((r) => { if (s.colors[r]) s.colors[r].colors = []; }); });
  }

  function onInput(e) {
    const el = e.target;
    if (el.dataset.ramp && el.dataset.kind === 'hex') {
      const hex = C.normalizeHex(el.value);
      if (!hex) { el.classList.add('invalid'); return; }
      el.classList.remove('invalid');
      const cell = el.closest('.stepc');
      if (cell) cell.querySelectorAll('input').forEach((o) => { if (o !== el) o.value = hex; });
      const chip = cell && cell.querySelector('.ramp-chip');
      if (chip) chip.style.background = hex;
      setRampStep(el.dataset.ramp, Number(el.dataset.index), hex);
      return;
    }
    const path = el.dataset.path;
    if (!path || !el.dataset.kind) return;
    const value = readValue(el);
    const rampBase = /^colors\.(sequential|diverging)\.(base|negPole|posPole|mid)$/.exec(path) || (path === 'colors.brand.opposite' ? [path, 'diverging'] : null);
    if (rampBase && el.dataset.kind === 'hex' && value) {
      DSB.store.set(path, value);
      clearRampCache(rampBase[1] === 'sequential' ? ['sequential'] : ['diverging', 'scale']);
      // 反対色は主役と比較と発散の両方に表示されるので、他の入力欄もそろえる
      if (path === 'colors.brand.opposite') document.querySelectorAll(`[data-path="${path}"]`).forEach((o) => { if (o !== el) o.value = value; });
      const row = el.closest('.tk, .cpair, .stepc');
      if (row) row.querySelectorAll(`[data-path="${path}"]`).forEach((o) => { if (o !== el) o.value = value; });
      return;
    }
    if (el.dataset.kind === 'hex') {
      if (!value) { el.classList.add('invalid'); return; }
      el.classList.remove('invalid');
      const row = el.closest('.tk, .cpair, .stepc');
      if (row) row.querySelectorAll(`[data-path="${path}"]`).forEach((o) => { if (o !== el) o.value = value; });
      DSB.store.set(path, value);
      return;
    }
    if (el.dataset.kind === 'number' && value === null) return;
    DSB.store.set(path, value);
  }

  function onChange(e) {
    const el = e.target;
    if (el.tagName === 'SELECT' || el.type === 'checkbox') {
      const action = el.dataset.action;
      if (action) { handleAction(action, el); return; }
      if (el.dataset.path) {
        const value = readValue(el);
        const stepsMatch = /^colors\.(sequential|diverging)\.steps$/.exec(el.dataset.path);
        if (stepsMatch) {
          // 段数が変わると段の位置がずれるので固定と表示中の色は解除する
          DSB.store.update((s) => { s.colors[stepsMatch[1]].steps = value; s.colors[stepsMatch[1]].pins = {}; s.colors[stepsMatch[1]].colors = []; });
          rerender();
          return;
        }
        DSB.store.set(el.dataset.path, value);
      }
    }
  }

  function rerender() {
    const S = DSB.store.get();
    render(S, DSB.resolve(S));
  }

  function handleAction(action, el) {
    const S = DSB.store.get();
    const R = lastR || DSB.resolve(S);
    const idx = Number(el.dataset.index);
    switch (action) {
      case 'apply-suggest': {
        const target = DSB.suggest.parseTarget(el.dataset.sid);
        DSB.suggest.apply(target, el.dataset.hex);
        onNotify(`推奨の色 ${el.dataset.hex} にしました（元に戻すで戻せます）`);
        break;
      }
      case 'toggle-auto': {
        const path = el.dataset.path;
        const cur = DSB.store.getPath(path);
        DSB.store.set(path, cur ? null : R.tokens[el.dataset.key]);
        rerender();
        break;
      }
      case 'cat-add': {
        if ((S.colors.categorical || []).length >= 8) return;
        const next = DSB.palette.candidates(R.tokens.primary, 8)[(S.colors.categorical || []).length] || '#888888';
        DSB.store.update((s) => { s.colors.categorical = (s.colors.categorical || []).concat([{ hex: next, name: '' }]); });
        rerender();
        break;
      }
      case 'cat-remove':
        DSB.store.update((s) => { s.colors.categorical.splice(idx, 1); });
        rerender();
        break;
      case 'cat-optimize': {
        const list = S.colors.categorical || [];
        if (list.length < 3) { onNotify('3色以上で並び替えできます'); return; }
        const ordered = DSB.palette.bestOrder(list.map((c) => C.normalizeHex(c.hex) || '#888888'), true);
        DSB.store.update((s) => { s.colors.categorical = ordered.map((h) => list.find((c) => C.normalizeHex(c.hex) === h)); });
        rerender();
        onNotify('隣接ペアの差が最大になる順に並べ替えました（先頭は固定）');
        break;
      }
      case 'cat-candidates': {
        const n = Math.max(2, (S.colors.categorical || []).length || 6);
        const cands = DSB.palette.candidates(R.tokens.primary, n);
        DSB.store.update((s) => { s.colors.categorical = cands.map((h, i) => ({ hex: h, name: (s.colors.categorical[i] && s.colors.categorical[i].name) || '' })); });
        rerender();
        onNotify('主役色を起点にした候補で置き換えました。チェックタブで確認してください');
        break;
      }
      case 'cat-equalize': {
        const L = Number((root.querySelector('#cat-eq-l') || {}).value) || 0.6;
        DSB.store.update((s) => { s.colors.categorical = s.colors.categorical.map((c) => ({ hex: C.withLightness(C.normalizeHex(c.hex) || '#888888', L), name: c.name })); });
        rerender();
        break;
      }
      case 'seq-base-primary':
        DSB.store.set('colors.sequential.base', el.checked ? null : R.tokens.primary);
        clearRampCache(['sequential']);
        rerender();
        break;
      case 'div-pos-primary':
        DSB.store.set('colors.diverging.posPole', el.checked ? null : R.tokens.primary);
        clearRampCache(['diverging', 'scale']);
        rerender();
        break;
      case 'div-mid-bg':
        DSB.store.set('colors.diverging.mid', el.checked ? null : R.tokens.bg);
        clearRampCache(['diverging']);
        rerender();
        break;
      case 'pin-toggle': {
        const ramp = el.dataset.ramp;
        const shown = ramp === 'scale' ? R.scale.colors : R[ramp];
        const isOn = el.getAttribute('aria-pressed') === 'true';
        DSB.store.update((s) => {
          const cfg = s.colors[ramp];
          cfg.pins = cfg.pins || {};
          if (isOn) delete cfg.pins[idx];
          else {
            if (!Array.isArray(cfg.colors) || cfg.colors.length !== shown.length) cfg.colors = shown.slice();
            cfg.pins[idx] = shown[idx];
          }
        });
        rerender();
        break;
      }
      case 'ramp-update': {
        const ramp = el.dataset.ramp;
        const computed = (R.computed && R.computed[ramp]) || [];
        DSB.store.update((s) => { s.colors[ramp].colors = computed.slice(); });
        rerender();
        onNotify('固定していない段を計算し直しました');
        break;
      }
      case 'ramp-reset': {
        const ramp = el.dataset.ramp;
        DSB.store.update((s) => { if (s.colors[ramp]) { s.colors[ramp].pins = {}; s.colors[ramp].colors = []; } });
        rerender();
        onNotify('固定を外して自動生成に戻しました');
        break;
      }
      case 'asg-add':
        DSB.store.update((s) => { s.assignments = (s.assignments || []).concat([{ label: '', token: 'primary', note: '' }]); });
        rerender();
        break;
      case 'asg-remove':
        DSB.store.update((s) => { s.assignments.splice(idx, 1); });
        rerender();
        break;
      case 'roles-reset':
        DSB.store.update((s) => { s.chartRoles = []; });
        rerender();
        onNotify('グラフの色の当て方をすべて自動に戻しました');
        break;
      default:
        break;
    }
  }

  function onClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.tagName === 'INPUT') return;
    if (btn.dataset.action === 'step') { showStep(btn.dataset.step); return; }
    handleAction(btn.dataset.action, btn);
  }

  function mount(container, notify) {
    root = container;
    onNotify = notify || onNotify;
    bindPop();
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('click', onClick);
    const pane = root.closest('.editor-pane');
    let raf = 0;
    // 節の見出しはタブの下に固定する。タブの高さを測って渡す
    if (window.ResizeObserver) new ResizeObserver(() => { const bar = root.querySelector('.ed-tabbar'); if (bar) root.style.setProperty('--ed-tabs-h', `${bar.offsetHeight}px`); }).observe(root);
    if (pane) pane.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(hidePop); }, { passive: true });
  }

  DSB.editor = { mount, render, refresh, showStep, setChecks };
})();
