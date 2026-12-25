// デザインシステム文書（HTML）の生成と、PDF / PNG への変換
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const schema = DSB.schema;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const r2 = (n) => (Math.round(n * 100) / 100).toFixed(2);
  const chip = (hex) => `<i class="chipi" style="background:${hex}"></i>`;
  const judge = (state) => `<span class="judge ${state}">${state === 'pass' ? 'OK' : state === 'warn' ? 'WARN' : 'NG'}</span>`;

  function swatch(label, key, hex, role, auto, rule) {
    const needBorder = C.contrast(hex, '#FFFFFF') < 1.3 ? 'border-bottom:1px solid rgba(0,0,0,.08)' : '';
    return `<div class="sw"><div class="chip" style="background:${hex};${needBorder}"></div><div class="m"><b>${esc(label)}</b><code>${hex}</code>${esc(role)}${auto ? `<br><span class="auto">自動: ${esc(rule || '')}</span>` : ''}<br><span style="opacity:.7">${esc(key)}</span></div></div>`;
  }
  function swatchLite(R, keys) {
    return `<div class="sw-grid">${keys.map((k) => schema.byKey[k]).filter(Boolean).map((t) => {
      const hex = R.tokens[t.key];
      const needBorder = C.contrast(hex, '#FFFFFF') < 1.3 ? 'border-bottom:1px solid rgba(0,0,0,.08)' : '';
      return `<div class="sw"><div class="chip" style="background:${hex};${needBorder}"></div><div class="m"><b>${esc(t.name)}</b><code>${hex}</code>${esc(t.role)}</div></div>`;
    }).join('')}</div>`;
  }
  function swatchKeys(R, keys) {
    return `<div class="sw-grid">${keys.map((k) => schema.byKey[k]).filter(Boolean).map((t) => swatch(`${t.name}（${t.label}）`, t.key, R.tokens[t.key], t.role, R.auto[t.key], t.rule)).join('')}</div>`;
  }
  const secKeys = (id) => {
    for (const a of schema.areas) { const s = a.sections.find((x) => x.id === id); if (s) return s.keys || []; }
    return [];
  };
  // グラフの色の当て方の表
  function rolesTable(R) {
    let prev = '';
    const sw = (r) => (r.colors ? `<span class="minisw">${r.colors.slice(0, 9).map((c) => `<i style="background:${c}"></i>`).join('')}</span>` : chip((r.color === 'same' ? R.roleHex('dual-same') : r.hex) || '#FFFFFF'));
    return `<table class="tbl"><tr><th>グラフ</th><th>要素</th><th>色</th><th>線種</th></tr>${R.rolesList.map((r) => {
      const first = r.chart !== prev;
      prev = r.chart;
      return `<tr><td>${first ? `<b>${esc(r.chart)}</b>` : ''}</td><td>${esc(r.element)}</td><td>${sw(r)}${esc(r.label)}</td><td>${esc(schema.lineTypes[r.line] || '−')}</td></tr>`;
    }).join('')}</table>`;
  }
  function hero(R, S, metaItems) {
    const m = S.meta || {};
    const t = R.tokens;
    const band = [t.primary, t.primaryLight, t.opposite, t.neutral].concat(R.categorical.map((c) => c.hex).filter((h) => h !== t.primary));
    const items = metaItems.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    return `<header class="hero"><div class="hero-eyebrow">Dashboard Design System<span>v${esc(m.version || '1.0')}</span></div><h1>${esc(m.name || 'Dashboard Design System')}</h1>${m.policy ? `<p class="hero-lead">${esc(m.policy)}</p>` : ''}<dl class="hero-meta">${items}</dl><div class="hero-band" aria-hidden="true">${band.map((c) => `<i style="background:${c}"></i>`).join('')}</div></header>`;
  }
  function strip(colors) {
    return `<div class="seq">${colors.map((c) => `<div style="background:${c}"></div>`).join('')}</div><div class="seqcodes">${colors.map((c) => `<span>${c}</span>`).join('')}</div>`;
  }


  function fragment(R, S, checks) {
    const m = S.meta || {};
    const t = R.tokens;
    const ty = S.typography || {};
    const sz = ty.sizes || {};
    const ly = S.layout || {};
    const rd = ly.radius || {};
    const bd = ly.bands || {};
    const width = ly.width || 1700;
    const zoom = (992 / width).toFixed(4);
    const th = R.scale.thresholds;
    const ranges = [`${th[0]}以上`, `${th[1]}–${th[0] - 1}`, `${th[2]}–${th[1] - 1}`, `${th[3]}–${th[2] - 1}`, `${th[3]}未満`];
    const prefix = m.palettePrefix || 'DS';
    const out = [];
    const push = (s) => out.push(s);
    const rules = S.rules || {};
    const principles = S.principles || [];
    const hasRules = principles.length || (rules.do || []).length || (rules.dont || []).length;
    const sections = [];
    const sec = (id, no, title) => { sections.push({ id, no, title }); return `<section id="doc-${id}"><h2>${no} — ${esc(title)}</h2>`; };

    push(`<div class="dsdoc" style="${DSB.preview.styleVars(R, S)}"><div class="wrap">`);
    push(hero(R, S, [['クライアント', m.client], ['更新', m.updated], ['Tableau のパレット名', `「${prefix} …」`], ['正本', 'tokens.json']]));

    // 要点: ひと目で分かる主要な色と、目次
    const KEY = [['primary', '主役'], ['primaryLight', '主役の次'], ['opposite', 'マイナス・未達'], ['neutral', '比較・前年'], ['heading', '見出し・数値'], ['body', '本文'], ['surface', 'カード'], ['bg', '背景']];
    const keyChips = KEY.map(([k, use]) => `<div class="kc"><i style="background:${t[k]}"></i><b>${esc(schema.nameOf(k))}</b><code>${t[k]}</code><span>${esc(use)}</span></div>`).join('');
    const tocItems = [];
    push('<section id="doc-summary"><h2>このパレットの要点</h2><div class="card summary">');
    push(`<div class="keycolors">${keyChips}</div>`);
    push(`<h3>系列（この順に使う）</h3>${strip(R.categorical.map((c) => c.hex).concat([t.deemphasis]))}<div class="seqcodes">${R.categorical.map((c) => `<span>${esc(c.name)}</span>`).join('')}<span>その他</span></div>`);
    push('<ul class="gist">'
      + '<li>グラフは主役色を基本にし、比べる相手は比較対象（灰）、マイナスと未達は反対色。状態の色（好調・注意・異常）はグラフに使わない</li>'
      + `<li>系列は最大 ${R.categorical.length} 色を固定順で使い、それより多いときは「その他」にまとめる</li>`
      + '<li>量の大小は「連続」、基準からの差は「発散」、評価の区分は「段階」の色を使う</li>'
      + `<li>Tableau では「${esc(prefix)} 主役と比較」「${esc(prefix)} 系列」などのパレットを選ぶだけで、この配色になる（Preferences.tps を登録）</li>`
      + '</ul>');
    push('<div class="toc" data-toc></div>');
    push('</div></section>');

    // 00 使い方のルール（原則と重なる「しないこと」は省く）
    if (hasRules) {
      push(sec('rules', '00', '使い方のルール'));
      if (principles.length) push(`<div class="princ">${principles.map((p, i) => { const parts = String(p).split(/。|\. /); return `<div><b>${i + 1}. ${esc(parts[0])}</b>${esc(parts.slice(1).join('。'))}</div>`; }).join('')}</div>`);
      const principleText = principles.join(' ');
      const dont = (rules.dont || []).filter((x) => principleText.indexOf(String(x).replace(/。$/, '')) < 0);
      if ((rules.do || []).length || dont.length) push(`<div class="card dodont" style="margin-top:14px"><div class="do"><h3>すること</h3><ul>${(rules.do || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div class="dont"><h3>しないこと</h3><ul>${dont.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`);
      push('</section>');
    }

    // 01 ベース
    push(sec('base', '01', 'ベース（画面の器）'));
    push(`<div class="card"><h3>画面の色</h3>${swatchLite(R, secKeys('base-colors'))}<h3>ヘッダー帯・操作帯</h3>${swatchLite(R, secKeys('base-bands'))}<h3>表</h3>${swatchLite(R, secKeys('base-table'))}`);
    push(`<h3>画面の構成</h3><table class="tbl"><tr><th>帯</th><th>高さ</th><th>背景</th><th>中身</th></tr>
<tr><td>ヘッダー</td><td><code>${bd.header}px</code></td><td>${chip(t.headerBg)}<code>${t.headerBg}</code></td><td>タイトル＋説明／データ期間／ヒント・出力。ブランド色は使わない</td></tr>
<tr><td>操作帯</td><td><code>${bd.control}px</code></td><td>${chip(t.controlBg)}<code>${t.controlBg}</code></td><td>選択ボタン・フィルター。常時操作するものだけ</td></tr>
<tr><td>本文</td><td>可変</td><td>${chip(t.bg)}<code>${t.bg}</code></td><td>カード（${t.surface}）を並べる。外周 ${ly.outer}px・カード間 ${ly.gap}px</td></tr>
<tr><td>フッター</td><td><code>${bd.footer}px</code></td><td>${chip(t.surface)}<code>${t.surface}</code></td><td>左に出典・注記、右に社名</td></tr></table>
<p class="note">幅 ${width}px 固定、縦は内容に応じて伸ばす。角丸: バッジ ${rd.badge}px／標準 ${rd.element}px／カード ${rd.card}px／モーダル ${rd.modal}px。影は${ly.shadow === 'soft' ? '薄く付ける' : '付けない（枠線 1px）'}。1行のカードは最大 ${ly.maxCardsPerRow} つ。</p></div></section>`);

    // 02 グラフ: まず「どこに何色」の表、次に色の一覧
    push(sec('chart', '02', 'グラフ'));
    push(`<div class="card"><h3>グラフの色の当て方</h3><p class="note" style="margin:0 0 8px">グラフの種類ごとに、どの要素にどの色と線種を使うか。迷ったらこの表に従う。</p>${rolesTable(R)}
<p class="note">二重軸は、同じ時間軸の上で量（棒）と率（線）を重ねるときだけ使う。表と裏の軸タイトルはその系列の色で書き、裏の軸の範囲は 0 から始める。</p>`);
    push(`<h3>主役と比較</h3>${swatchLite(R, secKeys('chart-focus'))}`);
    push(`<h3>系列（最大 ${R.categorical.length} 色・固定順。最後は「その他」）</h3>${strip(R.categorical.map((c) => c.hex).concat([t.deemphasis]))}<div class="seqcodes">${R.categorical.map((c) => `<span>${esc(c.name)}</span>`).join('')}<span>その他</span></div>`);
    push(`<p class="note">淡色（同じ系列の内訳・背景）</p>${strip(R.categorical.map((c) => c.light))}<p class="note">濃色（強調）</p>${strip(R.categorical.map((c) => c.dark))}`);
    push(`<p class="note">途中の色を飛ばさず、この順に割り当てる。系列が1つのグラフは主役色。</p>`);
    push(`<h3>量の大小: 連続 ${R.sequential.length} 段（ヒートマップなど）</h3>${strip(R.sequential)}`);
    push(`<h3>基準からの差: 発散 ${R.diverging.length} 段（前年差・予算差）</h3>${strip(R.diverging)}<p class="note">中央 ${R.poles.mid} を基準に、マイナス側 ${R.poles.neg}・プラス側 ${R.poles.pos}。両端は同じ明るさにそろえている。色だけで伝えず、ラベル・記号を併用する。表のセルの背景には極薄の5段を使う。</p>${strip(R.divergingPale)}`);
    push(`<h3>評価の区分: 段階 5（しきい値 ${th.join('／')}）</h3><div class="steps">${R.scale.colors.map((c, i) => `<div><i style="background:${c}"></i><code>${c}</code><br>${esc(R.scale.labels[i])}<br>${ranges[i]}</div>`).join('')}</div><p class="note">段数・しきい値・配色は共通にし、語だけ分析に合わせて言い換える。5段の語をラベルかツールチップに必ず出す。</p>`);
    if ((R.assignments || []).length) {
      push(`<h3>固定割当（繰り返し出てくる項目の色）</h3><table class="tbl"><tr><th>項目</th><th>色</th><th>備考</th></tr>${R.assignments.map((a) => `<tr><td>${esc(a.label)}</td><td>${a.hex ? chip(a.hex) + esc(schema.nameOf(a.token)) + ' ' + a.hex : esc(a.token)}</td><td>${esc(a.note)}</td></tr>`).join('')}</table>`);
    }
    push(`<h3>グラフの中の線と文字</h3>${swatchLite(R, secKeys('chart-inner'))}</div></section>`);

    // 03 文字
    push(sec('text', '03', '文字'));
    push(`<div class="card">
<div class="type-row"><span class="lbl">表題 / 700 / ${sz.display}px</span><span style="font-size:${sz.display}px;font-weight:700;color:${t.heading};line-height:1.2">売上分析レポート</span></div>
<div class="type-row"><span class="lbl">見出し1 / 700 / ${sz.h1}px</span><span style="font-size:${sz.h1}px;font-weight:700;color:${t.heading}">セクションタイトル</span></div>
<div class="type-row"><span class="lbl">見出し2 / 700 / ${sz.h2}px</span><span style="font-size:${sz.h2}px;font-weight:700;color:${t.heading}">カード見出し</span></div>
<div class="type-row"><span class="lbl">見出し3 / 700 / ${sz.h3}px</span><span style="font-size:${sz.h3}px;font-weight:700;color:${t.heading}">小見出し</span></div>
<div class="type-row"><span class="lbl">本文 / 400 / ${sz.body}px</span><span style="font-size:${sz.body}px;color:${t.body}">注釈・説明文。可読性を最優先。行間 1.5〜1.6。</span></div>
<div class="type-row"><span class="lbl">補足 / ${sz.caption}px</span><span style="font-size:${sz.caption}px;color:${t.muted}">目盛・補足・出典</span></div>
<div class="type-row"><span class="lbl">KPI 値 / 700 / ${sz.kpiValue}px</span><span style="font-size:${sz.kpiValue}px;font-weight:700;color:${t.heading};font-variant-numeric:tabular-nums">1,284<span style="font-size:14px">百万円</span> <span style="font-size:13px;font-weight:400;color:${t.pos}">+4.2%</span></span></div>
<p class="note">書体は ${esc(ty.family || 'Noto Sans JP')}。太さは ${(ty.weights || [400, 700]).join(' と ')} だけ。数値は${ty.tabularNums === false ? '比例幅' : '等幅数字'}で桁を揃える。</p>
<h3>文字の色</h3>${swatchLite(R, secKeys('text-colors'))}<p class="note">ヘッダー帯・表ヘッダー・目盛・データラベル・ツールチップの文字は、ここの色から決まる。</p>
<h3>状態の文字</h3>${swatchLite(R, secKeys('text-status'))}<p class="note">好調・注意・異常の色はアイコンや小さな印だけに使い、文字には「好調の文字」などを使う。グラフのマークには使わない。</p>
${S.numberFormat ? `<h3>数値書式</h3><p>${esc(S.numberFormat)}</p>` : ''}</div></section>`);

    // 04 Tableau への適用
    push(sec('tableau', '04', 'Tableau への適用'));
    const where = checks ? checks.groups.map((g) => `<tr><td><span class="chk-no">${g.no}</span>${esc(g.title)}</td><td>${esc(g.where)}</td></tr>`).join('') : '';
    push(`<div class="card"><h3>パレットの登録</h3><p>書き出した Preferences.tps を「マイ Tableau リポジトリ」に置き（既にある場合は &lt;preferences&gt; の中に追記用のブロックを貼り付け）、Tableau を開き直す。色の編集で「${esc(prefix)} …」のパレットが選べるようになる。</p>`);
    push(`<table class="tbl tps"><tr><th>パレット名</th><th>種類</th><th>色</th><th>使う場面</th></tr>${DSB.tpsPalettes(R, S).map((p) => `<tr><td><code>${esc(p.name)}</code></td><td>${p.type === 'regular' ? 'カテゴリ' : p.type === 'ordered-sequential' ? '連続' : '発散'}</td><td><span class="minisw">${p.colors.map((c) => `<i style="background:${c}"></i>`).join('')}</span></td><td>${esc(p.note)}</td></tr>`).join('')}</table>`);
    if (where) push(`<h3>どこで設定するか</h3><table class="tbl"><tr><th>区分</th><th>Tableau で設定する場所</th></tr>${where}</table>`);
    push('</div></section>');

    // 05 適用例
    push(sec('example', '05', '適用例'));
    push(`<div class="dash-wrap"><div style="zoom:${zoom}">${DSB.preview.html(R, S)}</div></div><p class="note">この配色で描いたダッシュボードの例。表示値はダミー。</p></section>`);

    // 06 検証結果: 要点だけ（全項目はツールのチェックタブ）
    if (checks) {
      push(sec('checks', '06', '検証結果'));
      push(`<div class="card">${checksHtml(R, checks, { issuesOnly: true })}</div></section>`);
    }

    // 付録: 全色一覧（英語名・キー・決まり方はここに集める）
    push(sec('all', '付録', '全色一覧'));
    const rows = [];
    schema.areas.forEach((area) => area.sections.forEach((s) => (s.keys || []).forEach((k, ki) => {
      const tk = schema.byKey[k];
      if (!tk) return;
      rows.push(`<tr${ki === 0 ? ' class="grp"' : ''}><td>${ki === 0 ? esc(s.label) : ''}</td><td><b>${esc(tk.name)}</b><br><span class="en">${esc(tk.label)}</span></td><td>${chip(t[k])}<code>${t[k]}</code></td><td>${esc(tk.role)}</td><td>${R.auto[k] ? `自動: ${esc(tk.rule || '')}` : '手で決める'}</td><td><code>${esc(k)}</code></td></tr>`);
    })));
    push(`<div class="card"><p class="note" style="margin:0 0 8px">CSS 変数・設定データ（tokens.json）で使うキーと、各色の決まり方の一覧。</p><div style="overflow-x:auto"><table class="tbl all"><tr><th>区分</th><th>名前</th><th>色</th><th>用途</th><th>決まり方</th><th>キー</th></tr>${rows.join('')}</table></div></div></section>`);

    push(`<div class="foot">${esc(m.name || '')} — Dashboard Palette で生成 ／ 更新 ${esc(m.updated || '')}</div></div></div>`);
    const html = out.join('\n');
    const toc = `<ol>${sections.map((x) => `<li><span>${esc(x.no)}</span>${esc(x.title)}</li>`).join('')}</ol>`;
    return html.replace('<div class="toc" data-toc></div>', `<div class="toc"><h3>目次</h3>${toc}</div>`);
  }

  // 検証結果の本体（文書とチェックタブで共用）
  // 検証結果の本体（文書とチェックタブで共用）。01 ベース / 02 グラフ / 03 文字 の区分ごとに表を出す
  function checksHtml(R, checks, opts) {
    const collapsible = opts && opts.collapsible;
    const sgBtn = !!(opts && opts.interactive);
    const sgRow = (x, span) => (x.suggestions && x.suggestions.length ? `<tr class="sg-row ${x.state}"><td colspan="${span}"><div class="sg-list">${DSB.suggest.html(x.suggestions, { button: sgBtn })}</div></td></tr>` : '');
    const sw = (arr) => (arr && arr.length ? `<span class="minisw">${arr.map((c) => `<i style="background:${c}"></i>`).join('')}</span>` : '');
    const sample = (x) => (x.fg && x.bg ? `<span style="display:inline-block;padding:1px 8px;border-radius:4px;background:${x.bg};color:${x.fg};font-weight:700;border:1px solid rgba(0,0,0,.08)">Aa 123</span>` : sw(x.swatches));
    if (opts && opts.issuesOnly) {
      const all = DSB.checks.summarize(checks);
      const bad = [];
      checks.groups.forEach((g) => g.items.forEach((x) => { if (x.state !== 'pass') bad.push({ g, x }); }));
      const head = `<p><span class="judge pass">OK ${all.pass}</span><span class="judge warn">WARN ${all.warn}</span><span class="judge fail">NG ${all.fail}</span>　観点ごとに ${all.pass + all.warn + all.fail} 項目を検査（面 ${checks.surface} を基準に計測）。${bad.length ? '基準に届かなかった項目と直し方を下に示す。' : 'すべての項目が基準を満たす。'}</p>`;
      if (!bad.length) return head;
      const rowsHtml = bad.map(({ g, x }) => {
        const parts = (x.parts || [x]).filter((p) => p.state !== 'pass');
        const why = parts.map((p) => `<div class="chk-why ${p.state}">${esc(p.why || p.detail)}</div>`).join('');
        const fix = parts.map((p) => p.fix).filter((v, i, arr) => v && arr.indexOf(v) === i).map((v) => `<div>${esc(v)}</div>`).join('');
        return `<tr class="chk-row ${x.state}"><td><span class="chk-no">${g.no}</span>${esc(x.name)}</td><td>${judge(x.state)}</td><td>${why}</td><td>${fix}</td></tr>${sgRow(x, 4)}`;
      }).join('');
      return `${head}<div style="overflow-x:auto"><table class="tbl chk-sum"><tr><th>観点</th><th>結果</th><th>理由</th><th>直し方</th></tr>${rowsHtml}</table></div><p class="note">WARN は使い方で補える注意（ラベルや形の併用など）。NG は直す必要がある。</p>`;
    }
    const out = [`<p class="note">面 ${checks.surface}（${checks.mode === 'dark' ? 'ダーク' : 'ライト'}）を基準に計測。各区分の先頭に Tableau で直す場所を示す。</p>`];
    checks.groups.forEach((g) => {
      const c = DSB.checks.groupCount(g);
      const counts = `<span class="judge pass">OK ${c.pass}</span>${c.warn ? `<span class="judge warn">WARN ${c.warn}</span>` : ''}${c.fail ? `<span class="judge fail">NG ${c.fail}</span>` : ''}`;
      // WARN・NG は「なぜその結果か」を先頭に、計測値はその下に小さく出す
      const reason = (x) => {
        if (x.state === 'pass') return esc(x.detail);
        // 観点にまとめた行は、基準に届かなかった検査ごとに理由と計測値を出す
        const bad = x.parts ? x.parts.filter((p) => p.state !== 'pass') : [x];
        return bad.map((p) => `<div class="chk-why ${p.state}">${x.parts ? `<b>${esc(p.name.replace(/^.*（参考）: /, ''))}</b> ` : ''}${esc(p.why || '')}</div><div class="chk-detail">${esc(p.detail)}</div>`).join('');
      };
      const fixes = (x) => (x.state === 'pass' ? '' : (x.parts ? x.parts.filter((p) => p.state !== 'pass' && p.fix).map((p) => p.fix) : [x.fix]).filter((v, i, a) => v && a.indexOf(v) === i).map((v) => `<div>${esc(v)}</div>`).join(''));
      const table = `<table class="tbl chk-tbl"><tr><th>検査</th><th>結果</th><th>見本</th><th>理由（計測値と基準）</th><th>直し方</th></tr>${g.items.map((x) => `<tr class="chk-row ${x.state}"><td>${esc(x.name)}</td><td>${judge(x.state)}</td><td>${sample(x)}</td><td>${reason(x)}</td><td>${fixes(x)}</td></tr>${sgRow(x, 5)}`).join('')}</table>`;
      const head = `<span class="chk-no">${g.no}</span>${esc(g.title)} ${counts}`;
      const where = `<p class="note chk-where">Tableau で直す場所: ${esc(g.where)}</p>`;
      if (collapsible) out.push(`<details class="chk-group" ${c.fail || c.warn ? 'open' : ''}><summary>${head}</summary>${where}<div style="overflow-x:auto">${table}</div></details>`);
      else out.push(`<h3>${head}</h3>${where}<div style="overflow-x:auto">${table}</div>`);
    });
    return out.join('\n');
  }

  // パレットシート（PNG 書き出し用）: 全色
  function paletteSheet(R, S) {
    const m = S.meta || {};
    const th = R.scale.thresholds;
    const ranges = [`${th[0]}以上`, `${th[1]}–${th[0] - 1}`, `${th[2]}–${th[1] - 1}`, `${th[3]}–${th[2] - 1}`, `${th[3]}未満`];
    return `<div class="dsdoc sheet" style="${DSB.preview.styleVars(R, S)}"><div class="wrap">
${hero(R, S, [['クライアント', m.client], ['更新', m.updated], ['種類', 'パレットシート']])}
<section><h2>01 ベース</h2><div class="card"><h3>画面の色</h3>${swatchKeys(R, secKeys('base-colors'))}<h3>ヘッダー帯・操作帯</h3>${swatchKeys(R, secKeys('base-bands'))}<h3>表</h3>${swatchKeys(R, secKeys('base-table'))}</div></section>
<section><h2>02 グラフ: 主役と比較・グラフの中の線と文字</h2><div class="card"><h3>主役と比較</h3>${swatchKeys(R, secKeys('chart-focus'))}<h3>グラフの中の線と文字</h3>${swatchKeys(R, secKeys('chart-inner'))}</div></section>
<section><h2>03 文字</h2><div class="card"><h3>文字の色</h3>${swatchKeys(R, secKeys('text-colors'))}<h3>状態の文字</h3>${swatchKeys(R, secKeys('text-status'))}</div></section>
<section><h2>グラフの配色</h2><div class="card">
<h3>カテゴリ（固定順）</h3>${strip(R.categorical.map((c) => c.hex))}<div class="seqcodes">${R.categorical.map((c) => `<span>${esc(c.name)}</span>`).join('')}</div>
<p class="note">淡色</p>${strip(R.categorical.map((c) => c.light))}<p class="note">濃色</p>${strip(R.categorical.map((c) => c.dark))}
<h3>連続</h3>${strip(R.sequential)}
<h3>発散</h3>${strip(R.diverging)}
<h3>発散の背景用</h3>${strip(R.divergingPale)}
<h3>段階5</h3><div class="steps">${R.scale.colors.map((c, i) => `<div><i style="background:${c}"></i><code>${c}</code><br>${esc(R.scale.labels[i])}<br>${ranges[i]}</div>`).join('')}</div>
</div></section>
</div></div>`;
  }

  function full(R, S, checks) {
    const title = esc((S.meta && S.meta.name) || 'Dashboard Design System');
    return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} デザインシステム</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
${DSB.fonts.linkTag((S.typography && S.typography.family) || 'Noto Sans JP')}
<style>
*{margin:0;padding:0}
body{margin:0;background:${R.tokens.bg}}
${DSB.docCss}
${DSB.previewCss}
@media print{.dsdoc{padding:0}.dsdoc section{break-inside:avoid}}
</style>
</head>
<body>
${fragment(R, S, checks)}
</body>
</html>
`;
  }

  async function canvasOf(el, bg, scale) {
    if (typeof html2canvas !== 'function') throw new Error('画像化ライブラリ（html2canvas）が読み込まれていません。オンラインで再読み込みしてください');
    return html2canvas(el, { scale: scale || 2, useCORS: true, backgroundColor: bg || null, logging: false, windowWidth: Math.max(el.scrollWidth, document.documentElement.clientWidth) });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('画像の生成に失敗しました'))), type || 'image/png', quality));
  }

  // 文書を A4 縦の PDF にする。セクション単位で改ページ（1ページに収まらないセクションは分割）
  async function toPdf(docEl, bg) {
    if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('PDF ライブラリ（jsPDF）が読み込まれていません。オンラインで再読み込みしてください');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pageW = 210, pageH = 297, margin = 10;
    const contentW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const parts = Array.from(docEl.querySelectorAll('.wrap > header, .wrap > section, .wrap > .foot'));
    let y = margin;
    let first = true;
    for (const part of parts) {
      const canvas = await canvasOf(part, bg, 1.5);
      const ratio = contentW / canvas.width;
      const hMm = canvas.height * ratio;
      if (hMm <= maxH) {
        if (!first && y + hMm > pageH - margin) { pdf.addPage(); y = margin; }
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, y, contentW, hMm);
        y += hMm + 4;
      } else {
        const pagePx = Math.floor(maxH / ratio);
        let off = 0;
        while (off < canvas.height) {
          const h = Math.min(pagePx, canvas.height - off);
          const slice = document.createElement('canvas');
          slice.width = canvas.width; slice.height = h;
          slice.getContext('2d').drawImage(canvas, 0, off, canvas.width, h, 0, 0, canvas.width, h);
          if (!first || y > margin) { pdf.addPage(); y = margin; }
          pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', margin, y, contentW, h * ratio);
          y = margin + h * ratio + 4;
          off += h;
          first = false;
        }
      }
      first = false;
    }
    return pdf.output('blob');
  }

  async function toPng(el, bg) {
    const canvas = await canvasOf(el, bg);
    return canvasToBlob(canvas, 'image/png');
  }

  DSB.exportDoc = { fragment, full, toPdf, toPng, checksHtml, paletteSheet };
})();
