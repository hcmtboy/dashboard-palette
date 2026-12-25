// 起動と配線: ツールバー、開始画面、履歴、タブ、プレビュー、パレット、チェック、文書、書き出し、AI 連携
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const ic = (name, cls) => DSB.icon(name, cls);

  let R = null;
  let checks = null;
  let activeTab = 'preview';
  let heavyTimer = null;
  let currentLibraryId = null;
  const dirty = { checks: true, doc: true, export: true, ai: true };

  // ---- 通知・確認 ----
  let toastTimer = null;
  function toast(msg, kind) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = `toast ${kind || ''}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }
  function confirmDialog(msg) {
    return new Promise((resolve) => {
      const modal = $('#modal');
      $('#modal-msg').textContent = msg;
      modal.hidden = false;
      const ok = $('#modal-ok'), cancel = $('#modal-cancel');
      const done = (v) => { modal.hidden = true; ok.removeEventListener('click', onOk); cancel.removeEventListener('click', onCancel); resolve(v); };
      const onOk = () => done(true), onCancel = () => done(false);
      ok.addEventListener('click', onOk);
      cancel.addEventListener('click', onCancel);
      ok.focus();
    });
  }
  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label || 'テキスト'}をコピーしました`);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
      toast(ok ? `${label || 'テキスト'}をコピーしました` : 'コピーできませんでした。テキストを選択して手動でコピーしてください', ok ? '' : 'error');
      return ok;
    }
  }
  async function saveFile(filename, data, label) {
    const r = await DSB.download.saveSmart(filename, data);
    if (r === 'folder') toast(`${label || filename} を「${DSB.download.folderName()}」に書き出しました`);
    else if (r === 'fallback') toast(`フォルダに書けなかったのでダウンロードしました（${DSB.download.lastError()}）`, 'error');
    else if (r === 'saved') toast(`${label || filename} を保存しました`);
    else if (r === 'declined') toast('保存をキャンセルしました');
    else toast('この環境では保存できませんでした', 'error');
  }

  // ---- スタイル注入 ----
  function injectStyles() {
    if ($('#dsb-doc-style')) return;
    const st = document.createElement('style');
    st.id = 'dsb-doc-style';
    st.textContent = DSB.previewCss + '\n' + DSB.docCss;
    document.head.appendChild(st);
  }

  // ---- プレビュー ----
  function renderPreview() {
    const S = DSB.store.get();
    $('#preview-root').innerHTML = DSB.preview.html(R, S);
    fitPreview();
  }
  // プレビューの見せ方
  // read: 縮小は READ_SCALE 倍までに抑え、足りない幅はグラフの段組み（3列 → 2列 → 1列）で吸収する
  // whole: 設定した幅のまま全体が入るよう縮小する（実際の配置の確認用）
  const READ_SCALE = 0.82;
  const previewMode = () => (DSB.store.prefs.get().previewMode === 'whole' ? 'whole' : 'read');
  function fitPreview() {
    const S = DSB.store.get();
    const vp = $('#preview-viewport');
    const scaler = $('#preview-scaler');
    const dash = $('#preview-root .dash');
    if (!vp || !dash) return;
    if (vp.clientWidth === 0) return; // 非表示タブのときは測れないので何もしない
    const full = S.layout.width || 1400;
    const avail = vp.clientWidth - 30;
    const read = previewMode() === 'read';
    const W = read ? Math.round(Math.min(full, avail / READ_SCALE)) : full;
    dash.style.width = `${W}px`;
    dash.classList.toggle('cols2', read && W < 1180 && W >= 720);
    dash.classList.toggle('cols1', read && W < 720);
    const s = Math.min(1, Math.max(0.1, avail / W));
    const label = $('#preview-scale');
    if (label) label.textContent = `表示 ${Math.round(s * 100)}%${read && W < full ? `（幅 ${full}px を ${W}px に組み替え）` : `（幅 ${full}px）`}`;
    $$('#preview-mode [data-mode]').forEach((b) => { const on = b.dataset.mode === previewMode(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    scaler.style.transform = `scale(${s})`;
    scaler.style.width = `${W}px`;
    scaler.style.height = `${dash.offsetHeight}px`;
    scaler.style.marginRight = `${Math.ceil(W * s) - W}px`;
    scaler.style.marginBottom = `${Math.ceil(dash.offsetHeight * s) - dash.offsetHeight}px`;
  }
  function syncWidthSeg() { /* 幅の切り替えはプレビューから外した（フォント・レイアウトで編集） */ }

  // 画像化用に実寸のクローンを一時的に置く
  async function withOffscreenClone(html, width, fn) {
    const host = document.createElement('div');
    host.className = 'offscreen-host';
    host.style.width = `${width}px`;
    host.innerHTML = html;
    document.body.appendChild(host);
    try { return await fn(host.firstElementChild); } finally { host.remove(); }
  }

  // ---- 各タブ ----
  function renderChecks() {
    const S = DSB.store.get();
    const sum = DSB.checks.summarize(checks);
    $('#checks-root').innerHTML = `${sum.fail === 0 ? `<p class="checks-ok">${DSB.icon('check', '', 14)}NG はありません。WARN はラベルや形状の併用で補ってください。</p>` : ''}<div class="dsdoc" style="${DSB.preview.styleVars(R, S)}"><div class="wrap">
<div class="summary"><span class="judge pass">OK ${sum.pass}</span><span class="judge warn">WARN ${sum.warn}</span><span class="judge fail">NG ${sum.fail}</span><span class="note" style="margin:0 0 0 10px">編集パネルと同じ 01 ベース / 02 グラフ / 03 文字 の順。WARN や NG がある区分だけ開いている</span></div>
<div class="card">${DSB.exportDoc.checksHtml(R, checks, { collapsible: true, interactive: true })}</div></div></div>`;
    dirty.checks = false;
  }

  function renderDoc() {
    const S = DSB.store.get();
    $('#doc-root').innerHTML = DSB.exportDoc.fragment(R, S, checks);
    dirty.doc = false;
  }

  function exportCard(id, iconName, title, desc, filename, getText) {
    return `<div class="xcard" data-x="${id}"><div class="xhead"><div class="xtitle">${ic(iconName, 'xic')}<div><b>${esc(title)}</b><div class="hint">${esc(desc)}</div></div></div><div class="xacts"><button class="btn sm" data-xcopy="${id}">${ic('copy')}コピー</button><button class="btn sm" data-xsave="${id}" data-filename="${esc(filename)}">${ic('download')}保存</button></div></div><details><summary>内容を見る</summary><textarea class="xpre mono" readonly spellcheck="false">${esc(getText())}</textarea></details></div>`;
  }

  // 一括書き出しの形式一覧とセット
  const EXPORT_FORMATS = [
    { id: 'md', label: 'DESIGN.md', file: 'DESIGN.md' },
    { id: 'tps', label: 'Preferences.tps（単体）', file: 'Preferences.tps' },
    { id: 'tpsAppend', label: 'Preferences.tps（追記用）', file: 'Preferences_append.tps' },
    { id: 'html', label: 'design-system.html', file: 'design-system.html' },
    { id: 'json', label: 'tokens.json', file: 'tokens.json' },
    { id: 'css', label: 'tokens.css', file: 'tokens.css' },
    { id: 'pdf', label: 'PDF（文書）', file: 'design-system.pdf', slow: true },
    { id: 'pngPreview', label: 'PNG（プレビュー）', file: 'preview.png', slow: true },
    { id: 'pngPalette', label: 'PNG（パレットシート）', file: 'palette.png', slow: true },
  ];
  const EXPORT_SETS = {
    tableau: { label: 'Tableau 開発用', ids: ['md', 'tps', 'tpsAppend', 'html', 'json'] },
    web: { label: 'Web 開発用', ids: ['md', 'css', 'json', 'html'] },
    deliver: { label: '納品用', ids: ['html', 'pdf', 'pngPreview', 'pngPalette', 'md'] },
    all: { label: 'すべて', ids: EXPORT_FORMATS.map((f) => f.id) },
  };
  let exportSelection = null;

  async function buildExport(id) {
    const S = DSB.store.get();
    switch (id) {
      case 'md': return DSB.exportMd(R, S, checks);
      case 'tps': return DSB.exportTps(R, S, { full: true });
      case 'tpsAppend': return DSB.exportTps(R, S, { full: false });
      case 'css': return DSB.exportCss(R, S);
      case 'json': return DSB.exportJson(S);
      case 'html': return DSB.exportDoc.full(R, S, checks);
      case 'pdf': return withOffscreenClone(DSB.exportDoc.fragment(R, S, checks), 1100, (el) => DSB.exportDoc.toPdf(el, R.tokens.bg));
      case 'pngPreview': return withOffscreenClone(DSB.preview.html(R, S), S.layout.width, (el) => DSB.exportDoc.toPng(el, R.tokens.bg));
      case 'pngPalette': return withOffscreenClone(DSB.exportDoc.paletteSheet(R, S), 1100, (el) => DSB.exportDoc.toPng(el, R.tokens.bg));
      default: return null;
    }
  }

  async function exportBatch() {
    const ids = $$('#export-batch input[data-fmt]:checked').map((c) => c.dataset.fmt);
    if (!ids.length) { toast('書き出す形式を選んでください', 'error'); return; }
    const btn = $('#x-batch');
    btn.disabled = true;
    try {
      const files = [];
      const toFolder = !!DSB.download.folderName();
      let ok = 0;
      const errors = [];
      for (const id of ids) {
        const f = EXPORT_FORMATS.find((x) => x.id === id);
        toast(`${f.label} を作成中…（${files.length + 1} / ${ids.length}）`);
        let data;
        try { data = await buildExport(id); } catch (e) { errors.push(`${f.label}: ${e.message}`); continue; }
        if (data == null) continue;
        files.push({ name: f.file, data });
        if (toFolder) {
          // 1 件ずつその場で書き込む（途中で失敗しても、できた分は残る）
          const r = await DSB.download.saveSmart(f.file, data);
          if (r === 'folder') ok++; else errors.push(`${f.file}: ${DSB.download.lastError() || r}`);
        }
      }
      if (toFolder) {
        if (errors.length) toast(`${ok} / ${files.length} 件を書き出し。失敗: ${errors.join(' / ')}`, 'error');
        else toast(`${ok} 件を「${DSB.download.folderName()}」に書き出しました`);
      } else {
        const S = DSB.store.get();
        const r = await DSB.download.saveZip(`${(S.meta.name || 'design-system').replace(/[\\/:*?"<>|]/g, '_')}_export.zip`, files);
        if (r === 'saved') toast(`${files.length} 件を ZIP にまとめて保存しました`);
        else if (r === 'declined') toast('保存をキャンセルしました');
        else toast('この環境では保存できませんでした', 'error');
      }
    } catch (e) { toast(e.message, 'error'); } finally { btn.disabled = false; }
  }

  function renderBatchCard() {
    if (!exportSelection) exportSelection = new Set(EXPORT_SETS.tableau.ids);
    const folder = DSB.download.folderName();
    const canPick = DSB.download.canPickFolder();
    return `<div class="xcard xbatch" id="export-batch"><div class="xhead"><div class="xtitle">${ic('download', 'xic')}<div><b>一括書き出し</b><div class="hint">形式を選んでまとめて書き出す。${canPick ? 'フォルダを選ぶとそこへ直接書き込み、選ばなければ ZIP でダウンロードする' : 'この環境ではフォルダを直接選べないので ZIP でダウンロードする'}</div></div></div></div>
<div class="xacts" style="margin:6px 0 10px">${Object.keys(EXPORT_SETS).map((k) => `<button class="btn sm" data-xset="${k}">${esc(EXPORT_SETS[k].label)}</button>`).join('')}<button class="btn sm ghost" data-xset="none">すべて外す</button></div>
<div class="fmt-grid">${EXPORT_FORMATS.map((f) => `<label class="chk"><input type="checkbox" data-fmt="${f.id}" ${exportSelection.has(f.id) ? 'checked' : ''}> ${esc(f.label)}${f.slow ? ' <span class="hint">（数秒）</span>' : ''}</label>`).join('')}</div>
<div class="xacts" style="margin-top:12px;align-items:center">
${canPick ? `<button class="btn sm" id="x-folder">${ic('folder-open')}書き出し先フォルダを選ぶ</button>` : ''}
<span class="hint" id="x-folder-name">${folder ? `書き出し先: ${esc(folder)}` : '書き出し先: ZIP でダウンロード'}</span>
${folder ? `<button class="btn sm ghost" id="x-folder-clear">${ic('x')}フォルダ指定を解除</button>` : ''}
<span class="spacer"></span>
<button class="btn sm primary" id="x-batch">${ic('download')}選択した形式を書き出す</button>
</div></div>`;
  }

  function renderExport() {
    const S = DSB.store.get();
    const texts = {
      md: () => DSB.exportMd(R, S, checks),
      tps: () => DSB.exportTps(R, S, { full: true }),
      tpsAppend: () => DSB.exportTps(R, S, { full: false }),
      css: () => DSB.exportCss(R, S),
      json: () => DSB.exportJson(S),
      html: () => DSB.exportDoc.full(R, S, checks),
    };
    $('#export-root').innerHTML = `<p class="panel-lead">同じ設定データから、文書・Tableau パレット・CSS・画像を書き出します。</p>${renderBatchCard()}<div class="xgrid">
${exportCard('md', 'file-text', 'DESIGN.md', 'design-system.html と同じ構成の Markdown。要点・使い方のルール・各色・Tableau への適用・検証結果・全色一覧（キー付き）', 'DESIGN.md', texts.md)}
${exportCard('tps', 'table', 'Preferences.tps（単体ファイル）', 'Tableau のカスタムカラーパレット。そのまま「マイ Tableau リポジトリ」に置く場合', 'Preferences.tps', texts.tps)}
${exportCard('tpsAppend', 'table', 'Preferences.tps（追記用ブロック）', '既存の Preferences.tps の <preferences> 内に貼り付ける', 'Preferences_append.tps', texts.tpsAppend)}
${exportCard('css', 'file-code', 'tokens.css', 'CSS 変数（--ds-*）。Web ダッシュボード向け', 'tokens.css', texts.css)}
${exportCard('json', 'braces', 'tokens.json（設定データ）', 'このツールの設定そのもの。保存・AI との受け渡し・コマンドラインの入力に使う。正本として案件フォルダに置く', 'tokens.json', texts.json)}
${exportCard('html', 'file-text', 'design-system.html', '単体で開ける文書。CSS とフォント指定を内包。納品用', 'design-system.html', texts.html)}
<div class="xcard"><div class="xhead"><div class="xtitle">${ic('image', 'xic')}<div><b>PDF / 画像</b><div class="hint">文書を A4 複数ページの PDF にする。プレビュー・文書・パレットシートは PNG にする（生成に数秒かかる）</div></div></div><div class="xacts"><button class="btn sm" id="x-pdf">${ic('file-pdf')}PDF を保存</button><button class="btn sm" id="x-png-preview">${ic('layout-dashboard')}プレビュー PNG</button><button class="btn sm" id="x-png-doc">${ic('file-text')}文書 PNG</button><button class="btn sm" id="x-png-palette">${ic('palette')}パレット PNG</button></div></div></div>
</div>`;
    $$('[data-xcopy]').forEach((b) => b.addEventListener('click', () => copyText(texts[b.dataset.xcopy](), b.dataset.xcopy)));
    $$('[data-xsave]').forEach((b) => b.addEventListener('click', () => saveFile(b.dataset.filename, texts[b.dataset.xsave]())));
    $('#x-pdf').addEventListener('click', exportPdf);
    $('#x-png-preview').addEventListener('click', exportPreviewPng);
    $('#x-png-palette').addEventListener('click', exportPalettePng);
    $('#x-png-doc').addEventListener('click', exportDocPng);
    // 一括書き出し
    $$('#export-batch input[data-fmt]').forEach((c) => c.addEventListener('change', () => { if (c.checked) exportSelection.add(c.dataset.fmt); else exportSelection.delete(c.dataset.fmt); }));
    $$('#export-batch [data-xset]').forEach((b) => b.addEventListener('click', () => {
      const set = EXPORT_SETS[b.dataset.xset];
      exportSelection = new Set(set ? set.ids : []);
      $$('#export-batch input[data-fmt]').forEach((c) => { c.checked = exportSelection.has(c.dataset.fmt); });
    }));
    const pick = $('#x-folder');
    if (pick) pick.addEventListener('click', async () => {
      const h = await DSB.download.pickFolder();
      if (h) { toast(`書き出し先を「${h.name}」にしました`); dirty.export = true; renderExport(); }
    });
    const clear = $('#x-folder-clear');
    if (clear) clear.addEventListener('click', () => { DSB.download.clearFolder(); dirty.export = true; renderExport(); });
    $('#x-batch').addEventListener('click', exportBatch);
    dirty.export = false;
  }

  async function exportDocPng() {
    try { toast('画像を生成しています…'); const blob = await withOffscreenClone(DSB.exportDoc.fragment(R, DSB.store.get(), checks), 1100, (el) => DSB.exportDoc.toPng(el, R.tokens.bg)); await saveFile('design-system.png', blob, '文書の画像'); } catch (e) { toast(e.message, 'error'); }
  }

  async function exportPdf() {
    const S = DSB.store.get();
    try {
      toast('PDF を生成しています（10 秒ほどかかります）…');
      const blob = await withOffscreenClone(DSB.exportDoc.fragment(R, S, checks), 1100, (el) => DSB.exportDoc.toPdf(el, R.tokens.bg));
      await saveFile('design-system.pdf', blob, 'PDF');
    } catch (e) { toast(e.message, 'error'); }
  }
  async function exportPreviewPng() {
    const S = DSB.store.get();
    try {
      toast('画像を生成しています…');
      const blob = await withOffscreenClone(DSB.preview.html(R, S), S.layout.width, (el) => DSB.exportDoc.toPng(el, R.tokens.bg));
      await saveFile('preview.png', blob, 'プレビュー画像');
    } catch (e) { toast(e.message, 'error'); }
  }
  async function exportPalettePng() {
    const S = DSB.store.get();
    try {
      toast('画像を生成しています…');
      const blob = await withOffscreenClone(DSB.exportDoc.paletteSheet(R, S), 1100, (el) => DSB.exportDoc.toPng(el, R.tokens.bg));
      await saveFile('palette.png', blob, 'パレットシート');
    } catch (e) { toast(e.message, 'error'); }
  }

  function renderAi() {
    const root = $('#ai-root');
    const brief = root.dataset.brief || '';
    const pasted = root.dataset.pasted || '';
    root.innerHTML = `<div class="aigrid">
<div class="xcard"><div class="xhead"><div class="xtitle">${ic('sparkles', 'xic')}<div><b>1. AI に依頼する</b><div class="hint">要望を書いてプロンプトをコピーし、Claude や ChatGPT に貼る。設定データの書き方と現在の値が同梱される</div></div></div></div>
<textarea id="ai-brief" class="in" rows="4" placeholder="例: 食品卸の経営ダッシュボード。ブランド色は #1F3A5F。落ち着いた印象。増減は青と赤。系列は5色まで">${esc(brief)}</textarea>
<div class="xacts" style="margin-top:8px"><button class="btn sm primary" id="ai-copy-prompt">${ic('copy')}プロンプトをコピー</button><button class="btn sm" id="ai-copy-contract">${ic('file-text')}設定データの書き方だけコピー</button><button class="btn sm" id="ai-copy-json">${ic('braces')}現在の設定データをコピー</button></div></div>
<div class="xcard"><div class="xhead"><div class="xtitle">${ic('clipboard', 'xic')}<div><b>2. 返ってきた設定データ（JSON）を取り込む</b><div class="hint">全体でも一部（変更したい項目だけ）でもよい。取り込み前に変更点を一覧で確認できる</div></div></div></div>
<textarea id="ai-paste" class="in mono" rows="10" placeholder='{"colors": {"brand": {"primary": "#1F3A5F"}}}' spellcheck="false">${esc(pasted)}</textarea>
<div class="xacts" style="margin-top:8px"><button class="btn sm primary" id="ai-check">${ic('circle-check')}取り込みを確認</button><label class="btn sm">${ic('upload')}ファイルから<input id="ai-file" type="file" accept="application/json,.json,.txt,.md" hidden></label></div>
<div id="ai-result"><p class="ai-empty">返ってきた設定データを貼り付けて「取り込みを確認」を押すと、変更点がここに出ます。</p></div></div>
<div class="xcard"><div class="xhead"><div class="xtitle">${ic('bot', 'xic')}<div><b>Claude Code から使う</b><div class="hint">案件フォルダに設定データ（tokens.json）を置くと、コマンドラインで書き出し物を作れる</div></div></div></div>
<pre class="xpre mono small">node cli/export.js --contract                     設定データの書き方（Claude Code に渡す）
node cli/export.js --init neutral-blue > tokens.json
node cli/export.js tokens.json --out ./design --all</pre>
<div class="hint">設定データの形式定義は schema/design-system.schema.json。</div></div>
</div>`;
    $('#ai-brief').addEventListener('input', (e) => { root.dataset.brief = e.target.value; });
    $('#ai-paste').addEventListener('input', (e) => { root.dataset.pasted = e.target.value; });
    $('#ai-copy-prompt').addEventListener('click', () => copyText(DSB.ai.buildPrompt(DSB.store.get(), $('#ai-brief').value), 'プロンプト'));
    $('#ai-copy-contract').addEventListener('click', () => copyText(DSB.ai.contractText(), '設定データの書き方'));
    $('#ai-copy-json').addEventListener('click', () => copyText(DSB.exportJson(DSB.store.get()), '設定データ'));
    $('#ai-file').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { $('#ai-paste').value = String(fr.result); root.dataset.pasted = $('#ai-paste').value; checkImport(); };
      fr.readAsText(f);
      e.target.value = '';
    });
    $('#ai-check').addEventListener('click', checkImport);
    dirty.ai = false;
  }

  function checkImport() {
    const text = $('#ai-paste').value;
    const res = DSB.ai.prepareImport(text, DSB.store.get());
    const out = $('#ai-result');
    if (!res.ok) {
      out.innerHTML = `<div class="ai-box error"><b>取り込めません</b><ul>${res.errors.map((e) => `<li><code>${esc(e.path || '(root)')}</code> ${esc(e.message)}</li>`).join('')}</ul></div>`;
      return;
    }
    const warn = res.warnings.length ? `<div class="ai-box warn"><b>警告 ${res.warnings.length} 件</b><ul>${res.warnings.map((w) => `<li><code>${esc(w.path)}</code> ${esc(w.message)}</li>`).join('')}</ul></div>` : '';
    const fmtv = (v) => (v === null ? '自動' : v === undefined ? '（なし）' : typeof v === 'string' && C.normalizeHex(v) ? `<i class="chipi" style="background:${C.normalizeHex(v)}"></i>${esc(v)}` : esc(JSON.stringify(v)));
    const rows = res.diff.slice(0, 200).map((d) => `<tr><td><code>${esc(d.path)}</code></td><td>${fmtv(d.from)}</td><td>${fmtv(d.to)}</td></tr>`).join('');
    out.innerHTML = `${warn}<div class="ai-box"><b>変更点 ${res.diff.length} 件</b>${res.diff.length ? `<div style="overflow:auto;max-height:320px"><table class="difftbl"><tr><th>キー</th><th>現在</th><th>取り込み後</th></tr>${rows}</table></div>` : '<div class="hint">変更はありません</div>'}<div class="xacts" style="margin-top:10px"><button class="btn sm primary" id="ai-apply" ${res.diff.length ? '' : 'disabled'}>${ic('check')}適用する</button></div></div>`;
    const applyBtn = $('#ai-apply');
    if (applyBtn) applyBtn.addEventListener('click', () => {
      DSB.store.replace(res.merged, 'replace');
      toast(`${res.diff.length} 件の変更を適用しました（元に戻すで取り消せます）`);
      $('#ai-result').innerHTML = `<p class="ai-empty">返ってきた設定データを貼り付けて「取り込みを確認」を押すと、変更点がここに出ます。</p>`;
    });
  }

  // ---- 右から開く画面（書き出し・AI 連携） ----
  const SHEETS = { export: '書き出し', ai: 'AI 連携' };
  let openSheetId = null;
  function openSheet(id) {
    openSheetId = id;
    $('#sheet-title').textContent = SHEETS[id];
    $$('.sheet-panel').forEach((p) => { p.hidden = p.dataset.sheet !== id; });
    $('#sheet').hidden = false;
    if (id === 'ai' && dirty.ai) renderAi();
    renderActiveTab();
    $('#sheet-close').focus();
  }
  function closeSheet() {
    openSheetId = null;
    $('#sheet').hidden = true;
  }
  function bindSheet() {
    $('#btn-open-export').addEventListener('click', () => openSheet('export'));
    $('#btn-open-ai').addEventListener('click', () => openSheet('ai'));
    $('#sheet-close').addEventListener('click', closeSheet);
    $('#sheet').addEventListener('click', (e) => { if (e.target === $('#sheet')) closeSheet(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openSheetId && $('#modal').hidden) closeSheet(); });
  }

  // ---- ファイルのメニュー ----
  function bindFileMenu() {
    const btn = $('#btn-file');
    const menu = $('#file-menu');
    const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
    document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('.menu-wrap')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });
    // 押したら閉じる（選択欄は選んだときに閉じる）
    menu.addEventListener('click', (e) => { if (e.target.closest('button.menu-item')) close(); });
    menu.addEventListener('change', (e) => { if (e.target.matches('select, input[type="file"]')) close(); });
  }

  // ---- タブ（見るもの: プレビュー・ドキュメント・チェック） ----
  function showTab(id) {
    if (SHEETS[id]) { openSheet(id); return; }
    activeTab = id;
    $$('.view-tabs .tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
    $$('.panel').forEach((p) => p.classList.toggle('on', p.dataset.panel === id));
    DSB.store.prefs.set({ tab: id });
    renderActiveTab();
    if (id === 'preview') fitPreview();
  }
  function renderActiveTab() {
    if (!checks) return;
    if (activeTab === 'checks' && dirty.checks) renderChecks();
    if (activeTab === 'doc' && dirty.doc) renderDoc();
    if (openSheetId === 'export' && dirty.export) renderExport();
    if (openSheetId === 'ai' && dirty.ai) renderAi();
  }

  function scheduleHeavy() {
    clearTimeout(heavyTimer);
    heavyTimer = setTimeout(() => {
      checks = DSB.checks.run(R);
      DSB.editor.setChecks(checks);
      const sum = DSB.checks.summarize(checks);
      const badge = $('#checks-badge');
      badge.textContent = sum.fail ? `NG ${sum.fail}` : sum.warn ? `WARN ${sum.warn}` : 'OK';
      badge.className = `badge ${sum.fail ? 'fail' : sum.warn ? 'warn' : 'pass'}`;
      dirty.checks = dirty.doc = dirty.export = true;
      renderActiveTab();
      refreshSidebar();
    }, 150);
  }

  // ---- 開始画面 ----
  function presetCard(p) {
    const S = DSB.store.normalize(DSB.store.clone(p.data));
    const r = DSB.resolve(S);
    const t = r.tokens;
    const strip = [t.headerBg, t.bg, t.surface, t.primary, t.success, t.warning, t.error].concat(r.categorical.slice(0, 6).map((c) => c.hex));
    return `<button type="button" class="pcard" data-preset="${p.id}"><span class="pcard-strip">${strip.map((h) => `<i style="background:${h}"></i>`).join('')}</span><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></button>`;
  }
  function openStart(fromButton) {
    const start = $('#start');
    $('#start-close').hidden = !fromButton && !DSB.store.hadSaved;
    $('#start-presets').hidden = true;
    $('#start-ai').hidden = true;
    $$('.start-card').forEach((c) => c.classList.remove('on'));
    start.hidden = false;
    start.dataset.fromButton = fromButton ? '1' : '';
  }
  function closeStart() { $('#start').hidden = true; }
  async function startWith(kind) {
    const fromButton = $('#start').dataset.fromButton === '1';
    $$('.start-card').forEach((c) => c.classList.toggle('on', c.dataset.start === kind));
    if (kind === 'template') {
      const box = $('#start-presets');
      box.innerHTML = DSB.presets.groups().map((g) => `<h3 class="pgroup">${esc(g.hue)}</h3><div class="pgrid">${g.items.map(presetCard).join('')}</div>`).join('');
      box.hidden = false;
      $('#start-ai').hidden = true;
      $$('.pcard', box).forEach((b) => b.addEventListener('click', async () => {
        if (fromButton && !(await confirmDialog('現在の編集内容を置き換えます。保存していない変更は「元に戻す」で取り消せます。'))) return;
        setCurrentLibrary(null);
        DSB.store.loadPreset(b.dataset.preset);
        refreshSidebar();
        closeStart();
        showTab('preview');
        toast(`${DSB.presets.byId(b.dataset.preset).name} から始めます`);
      }));
      return;
    }
    if (kind === 'ai') {
      $('#start-presets').hidden = true;
      $('#start-ai').hidden = false;
      $('#start-brief').focus();
      return;
    }
    if (kind === 'free') {
      if (fromButton && !(await confirmDialog('現在の編集内容を置き換えます。保存していない変更は「元に戻す」で取り消せます。'))) return;
      setCurrentLibrary(null);
      DSB.store.loadPreset('neutral-blue');
      DSB.store.update((s) => { s.meta.name = '無題のデザインシステム'; s.meta.presetId = ''; s.meta.palettePrefix = 'DS'; });
      refreshSidebar();
      closeStart();
      showTab('preview');
      const pane = $('#editor-pane');
      pane.classList.add('open');
      DSB.editor.showStep('base');
      const input = $('#editor-root #ed-sec-base-colors .tk-hex');
      if (input) input.focus();
      toast('標準値から始めます。左の編集パネルで色を決めてください');
    }
  }
  function bindStart() {
    $$('.start-card').forEach((c) => c.addEventListener('click', () => startWith(c.dataset.start)));
    $('#start-close').addEventListener('click', closeStart);
    $('#start').addEventListener('click', (e) => { if (e.target === $('#start') && !$('#start-close').hidden) closeStart(); });
    // 閉じるボタンが出ているとき（新規作成から開いたとき）は Esc でも閉じる
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#start').hidden && !$('#start-close').hidden) closeStart(); });
    $('#start-ai-copy').addEventListener('click', async () => {
      const brief = $('#start-brief').value;
      $('#ai-root').dataset.brief = brief;
      dirty.ai = true;
      await copyText(DSB.ai.buildPrompt(DSB.store.get(), brief), 'プロンプト');
      closeStart();
      showTab('ai');
    });
    $('#start-ai-paste').addEventListener('click', () => { closeStart(); showTab('ai'); const ta = $('#ai-paste'); if (ta) ta.focus(); });
    $('#btn-new').addEventListener('click', () => openStart(true));
  }

  // ---- 履歴 ----
  function updateHistoryButtons() {
    const h = DSB.store.history();
    $('#btn-undo').disabled = !h.canUndo;
    $('#btn-redo').disabled = !h.canRedo;
  }
  function bindHistory() {
    $('#btn-undo').addEventListener('click', () => { if (DSB.store.undo()) toast('元に戻しました'); });
    $('#btn-redo').addEventListener('click', () => { if (DSB.store.redo()) toast('やり直しました'); });
    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); if (DSB.store.undo()) toast('元に戻しました'); }
      else if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); if (DSB.store.redo()) toast('やり直しました'); }
    });
  }

  // ---- サイドメニュー（編集の手順・マイパレット・テンプレート） ----
  // 開いている保存は再読み込み後も分かるように覚えておく
  function setCurrentLibrary(id) {
    currentLibraryId = id;
    DSB.store.prefs.set({ libraryId: id });
  }
  // 保存と今の状態を比べる。読み込み時の整形で差が出ないよう、保存側も同じ整形をしてから比べる
  const savedJsonCache = new Map();
  function savedJson(entry) {
    const key = `${entry.id}:${entry.updated}`;
    if (!savedJsonCache.has(key)) savedJsonCache.set(key, JSON.stringify(DSB.store.normalize(DSB.store.clone(entry.data))));
    return savedJsonCache.get(key);
  }
  function currentEntry() {
    return currentLibraryId ? DSB.store.library.list().find((x) => x.id === currentLibraryId) || null : null;
  }
  function hasUnsaved() {
    const e = currentEntry();
    return !e || savedJson(e) !== JSON.stringify(DSB.store.get());
  }
  function refreshSidebar() {
    if (!R) return;
    DSB.sidebar.render({ currentId: currentLibraryId, unsaved: hasUnsaved(), R });
    $('#btn-save').classList.toggle('unsaved', hasUnsaved());
  }
  // 保存していない変更があるときだけ確かめる（保存済みなら気軽に切り替えられるように）
  async function confirmReplace(what) {
    if (!hasUnsaved()) return true;
    return confirmDialog(`${what}を開くと、保存していない今の編集内容は置き換わります（「元に戻す」で取り消せます）。`);
  }
  function closeSideDrawer() {
    $('#sidenav').classList.remove('open');
    $('#btn-side-toggle').setAttribute('aria-expanded', 'false');
  }
  async function openLibrary(id) {
    const e = DSB.store.library.list().find((x) => x.id === id);
    if (!e) return;
    if (id === currentLibraryId && !hasUnsaved()) { closeSideDrawer(); return; }
    if (!(await confirmReplace(`「${e.name}」`))) return;
    DSB.store.library.open(id);
    setCurrentLibrary(id);
    refreshSidebar();
    closeSideDrawer();
    toast(`「${e.name}」を開きました`);
  }
  async function openPreset(id) {
    const p = DSB.presets.byId(id);
    if (!p) return;
    if (!(await confirmReplace(`テンプレート「${p.name}」`))) return;
    setCurrentLibrary(null);
    DSB.store.loadPreset(id);
    closeSideDrawer();
    toast(`テンプレート「${p.name}」を読み込みました`);
  }
  async function deleteLibrary(id) {
    const e = DSB.store.library.list().find((x) => x.id === id);
    if (!e) return;
    if (!(await confirmDialog(`保存したパレット「${e.name}」を削除します。元に戻せません。`))) return;
    DSB.store.library.remove(id);
    if (id === currentLibraryId) setCurrentLibrary(null);
    refreshSidebar();
    toast('削除しました');
  }
  function bindSidebar() {
    DSB.sidebar.mount($('#sidenav'), { openLibrary, openPreset, deleteLibrary, refresh: refreshSidebar });
    const prefs = DSB.store.prefs.get();
    if (prefs.libraryId && DSB.store.library.list().some((x) => x.id === prefs.libraryId)) currentLibraryId = prefs.libraryId;
    // 広い画面ではサイドメニューを表示・非表示（状態は覚えておく）。狭い画面では引き出しにする
    const btn = $('#btn-side-toggle');
    const narrow = window.matchMedia('(max-width: 1180px)');
    const body = $('.app-body');
    const sync = () => btn.setAttribute('aria-expanded', String(narrow.matches ? $('#sidenav').classList.contains('open') : !body.classList.contains('side-hidden')));
    body.classList.toggle('side-hidden', !!prefs.sideHidden);
    sync();
    btn.addEventListener('click', () => {
      if (narrow.matches) $('#sidenav').classList.toggle('open');
      else DSB.store.prefs.set({ sideHidden: body.classList.toggle('side-hidden') });
      sync();
    });
    narrow.addEventListener('change', () => { closeSideDrawer(); sync(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#sidenav').classList.contains('open')) closeSideDrawer(); });
  }

  // ---- ツールバー ----
  function bindToolbar() {
    const nameInput = $('#meta-name');
    nameInput.addEventListener('input', () => DSB.store.set('meta.name', nameInput.value));

    $('#btn-save').addEventListener('click', () => {
      const S = DSB.store.get();
      if (currentLibraryId && DSB.store.library.overwrite(currentLibraryId)) toast(`「${S.meta.name}」を上書き保存しました`);
      else { const e = DSB.store.library.save(S.meta.name); setCurrentLibrary(e.id); DSB.sidebar.showList('mine'); toast(`「${e.name}」として保存しました`); }
      refreshSidebar();
    });
    $('#btn-save-as').addEventListener('click', () => {
      const S = DSB.store.get();
      const e = DSB.store.library.save(S.meta.name);
      setCurrentLibrary(e.id);
      refreshSidebar();
      toast(`「${e.name}」として新しく保存しました`);
    });
    $('#btn-json-dl').addEventListener('click', () => {
      const S = DSB.store.get();
      saveFile(`${(S.meta.name || 'design-system').replace(/[\\/:*?"<>|]/g, '_')}.tokens.json`, DSB.exportJson(S), 'JSON');
    });
    $('#json-file').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = async () => {
        try {
          const json = DSB.extractJson(String(fr.result));
          const v = DSB.validateInput(json);
          if (!v.ok) { toast(`読み込めません: ${v.errors[0].path} ${v.errors[0].message}`, 'error'); return; }
          if (await confirmDialog(`「${f.name}」を読み込みます。現在の編集内容は置き換わります（「元に戻す」で取り消せます）。`)) {
            setCurrentLibrary(null);
            DSB.store.replace(v.value, 'replace');
            refreshSidebar();
            toast(`${f.name} を読み込みました${v.warnings.length ? `（警告 ${v.warnings.length} 件）` : ''}`);
          }
        } catch (err) { toast(`読み込めません: ${err.message}`, 'error'); }
      };
      fr.readAsText(f);
      e.target.value = '';
    });
    $('#btn-theme').addEventListener('click', () => {
      const cur = DSB.theme.get();
      const next = cur === 'system' ? 'light' : cur === 'light' ? 'dark' : 'system';
      DSB.theme.apply(next);
      DSB.store.prefs.set({ theme: next });
      toast(`表示テーマ: ${{ system: 'システムに従う', light: 'ライト', dark: 'ダーク' }[next]}`);
    });
    // ヘッダーは折り返すと高さが変わる。後ろを通る内容の位置を合わせるため、実際の高さを渡す
    const appbar = $('.appbar');
    new ResizeObserver(() => document.documentElement.style.setProperty('--appbar-h-now', `${appbar.offsetHeight}px`)).observe(appbar);
    $('#btn-editor-toggle').addEventListener('click', () => { $('#editor-pane').classList.toggle('open'); });
    $$('.view-tabs .tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  }

  // ---- 起動 ----
  function onState(S, kind) {
    R = DSB.resolve(S);
    DSB.fonts.ensure(S.typography && S.typography.family);
    if (kind === 'replace') {
      DSB.editor.render(S, R);
      $('#meta-name').value = S.meta.name || '';
      syncWidthSeg();
    } else {
      DSB.editor.refresh(R);
      if ($('#meta-name').value !== (S.meta.name || '') && document.activeElement !== $('#meta-name')) $('#meta-name').value = S.meta.name || '';
    }
    updateHistoryButtons();
    renderPreview();
    scheduleHeavy();
  }

  function init() {
    injectStyles();
    DSB.icons.apply(document);
    const prefs = DSB.store.prefs.get();
    const S = DSB.store.init();
    DSB.editor.mount($('#editor-root'), toast);
    bindToolbar();
    bindHistory();
    bindSidebar();
    // チェックタブの推奨の色
    $('#checks-root').addEventListener('click', (e) => {
      const b = e.target.closest('[data-action="apply-suggest"]');
      if (!b) return;
      DSB.suggest.apply(DSB.suggest.parseTarget(b.dataset.sid), b.dataset.hex);
      toast(`推奨の色 ${b.dataset.hex} にしました（元に戻すで戻せます）`);
    });
    bindStart();
    bindSheet();
    bindFileMenu();
    refreshSidebar();
    DSB.store.subscribe(onState);
    onState(S, 'replace');
    showTab(prefs.tab && $(`.tab[data-tab="${prefs.tab}"]`) ? prefs.tab : 'preview');
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fitPreview);
    if (window.ResizeObserver) new ResizeObserver(() => fitPreview()).observe($('#preview-viewport'));
    $('#preview-mode').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      DSB.store.prefs.set({ previewMode: b.dataset.mode });
      fitPreview();
    });
    window.addEventListener('resize', fitPreview);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPreview);
    if (!DSB.store.hadSaved) openStart(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  DSB.app = { toast, confirmDialog, showTab, openStart };
})();
