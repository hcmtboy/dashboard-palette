// 左のサイドメニュー: 保存したパレットとテンプレートを色見本付きで並べる
// 開く・削除の判断（確認ダイアログや保存状態）は app.js が持ち、ここは表示と入力の受け渡しだけを行う
window.DSB = window.DSB || {};
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAX_SERIES = 6;

  let root = null;
  let handlers = {};
  let query = '';
  const swatchCache = new Map();

  // 色見本: 上段は主役・サブ主役・反対色・比較対象、下段はカテゴリ色（最大 6 色）
  function swatchHtml(R) {
    const t = R.tokens;
    const keys = [t.primary, t.primaryLight, t.opposite, t.neutral].filter(Boolean);
    const series = R.categorical.slice(0, MAX_SERIES).map((c) => c.hex);
    const cell = (hex) => `<i style="background:${hex}"></i>`;
    return `<span class="sw" style="--sw-bg:${t.bg}"><span class="sw-keys">${keys.map(cell).join('')}</span><span class="sw-series">${series.map(cell).join('')}</span></span>`;
  }
  function swatchFor(cacheKey, getState) {
    if (swatchCache.has(cacheKey)) return swatchCache.get(cacheKey);
    let html = '<span class="sw sw-empty"></span>';
    try { html = swatchHtml(DSB.resolve(DSB.store.normalize(getState()))); } catch (e) { /* 壊れた保存は色見本なしで出す */ }
    swatchCache.set(cacheKey, html);
    return html;
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function libraryHtml(currentId, unsaved, currentR) {
    const items = DSB.store.library.list();
    const q = query.trim().toLowerCase();
    const shown = q ? items.filter((it) => String(it.name || '').toLowerCase().includes(q)) : items;
    // まだ一度も保存していない編集は、一覧の先頭に「未保存」として出す
    const draft = !currentId || !items.some((it) => it.id === currentId)
      ? `<div class="pal-item on draft" aria-current="true"><span class="pal-main"><span class="pal-name">${esc(DSB.store.get().meta.name || '無題')}</span><span class="pal-meta"><span class="pal-tag warn">未保存</span>ヘッダーの「保存」で一覧に加わる</span>${swatchHtml(currentR)}</span></div>`
      : '';
    const rows = shown.map((it) => {
      const on = it.id === currentId;
      const tag = on ? `<span class="pal-tag${unsaved ? ' warn' : ''}">${unsaved ? '未保存の変更あり' : '編集中'}</span>` : '';
      // 編集中のものは今の色で見せる（保存前の変更も反映される）
      const sw = on ? swatchHtml(currentR) : swatchFor(`lib:${it.id}:${it.updated}`, () => it.data);
      return `<div class="pal-item${on ? ' on' : ''}"${on ? ' aria-current="true"' : ''}><button type="button" class="pal-main" data-open-lib="${esc(it.id)}" title="「${esc(it.name)}」を開く"><span class="pal-name">${esc(it.name)}</span><span class="pal-meta">${tag}${fmtDate(it.updated)}</span>${sw}</button><button type="button" class="pal-del" data-del-lib="${esc(it.id)}" title="「${esc(it.name)}」を削除" aria-label="「${esc(it.name)}」を削除">${DSB.icon('trash', '', 14)}</button></div>`;
    }).join('');
    const search = items.length > 5
      ? `<label class="side-search">${DSB.icon('search', '', 14)}<input id="side-search" class="in" type="search" placeholder="名前で絞り込む" value="${esc(query)}" aria-label="保存したパレットを名前で絞り込む"></label>`
      : '';
    const empty = !items.length ? '<p class="side-empty">保存したパレットはまだありません。</p>' : q && !shown.length ? '<p class="side-empty">一致するパレットはありません。</p>' : '';
    return `${search}<div class="pal-list">${draft}${rows}</div>${empty}`;
  }

  function templatesHtml() {
    return DSB.presets.groups().map((g) => `<div class="tpl-group"><div class="tpl-hue">${esc(g.hue)}</div><div class="pal-list">${g.items.map((p) => `<div class="pal-item tpl"><button type="button" class="pal-main" data-open-preset="${esc(p.id)}" title="${esc(p.desc || p.name)}"><span class="pal-name">${esc(p.name)}</span>${swatchFor(`preset:${p.id}`, () => DSB.store.fromPreset(p.id))}</button></div>`).join('')}</div></div>`).join('');
  }

  function render(info) {
    if (!root) return;
    const lib = root.querySelector('#side-library');
    const hadFocus = document.activeElement && document.activeElement.id === 'side-search';
    const caret = hadFocus ? document.activeElement.selectionStart : null;
    lib.innerHTML = libraryHtml(info.currentId, info.unsaved, info.R);
    const cnt = root.querySelector('#side-library-count');
    if (cnt) cnt.textContent = String(DSB.store.library.list().length);
    if (hadFocus) { const s = root.querySelector('#side-search'); if (s) { s.focus(); s.setSelectionRange(caret, caret); } }
    const tpl = root.querySelector('#side-templates');
    if (!tpl.dataset.ready) { tpl.innerHTML = templatesHtml(); tpl.dataset.ready = '1'; root.querySelector('#side-tpl-count').textContent = String(DSB.presets.list.length); }
  }

  // マイパレットとテンプレートは切り替えタブで1つずつ見せる。保存がまだなければテンプレートから
  function showList(id) {
    root.querySelectorAll('[data-side-tab]').forEach((b) => { const on = b.dataset.sideTab === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    root.querySelectorAll('[data-side-panel]').forEach((el) => { el.hidden = el.dataset.sidePanel !== id; });
    DSB.store.prefs.set({ sideList: id });
  }

  function mount(container, opts) {
    root = container;
    handlers = opts || {};
    const pref = DSB.store.prefs.get().sideList;
    showList(pref === 'mine' || pref === 'templates' ? pref : DSB.store.library.list().length ? 'mine' : 'templates');
    root.querySelectorAll('[data-side-tab]').forEach((b) => b.addEventListener('click', () => showList(b.dataset.sideTab)));
    root.addEventListener('click', (e) => {
      const lib = e.target.closest('[data-open-lib]');
      if (lib) { handlers.openLibrary(lib.dataset.openLib); return; }
      const del = e.target.closest('[data-del-lib]');
      if (del) { handlers.deleteLibrary(del.dataset.delLib); return; }
      const pre = e.target.closest('[data-open-preset]');
      if (pre) handlers.openPreset(pre.dataset.openPreset);
    });
    root.addEventListener('input', (e) => {
      if (e.target.id !== 'side-search') return;
      query = e.target.value;
      handlers.refresh();
    });
  }

  DSB.sidebar = { mount, render, showList };
})();
