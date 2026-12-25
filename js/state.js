// 状態の保持、変更通知、自動保存（localStorage）、保存一覧、JSON の読み書き
window.DSB = window.DSB || {};
(function () {
  const KEY_CURRENT = 'dsb.current.v1';
  const KEY_LIBRARY = 'dsb.library.v1';
  const KEY_PREFS = 'dsb.prefs.v1';

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const today = () => new Date().toISOString().slice(0, 10);

  // 配列は置き換え、オブジェクトは再帰的に統合。src の null は「自動」として採用する
  function deepMerge(target, src) {
    if (!isObj(src)) return src === undefined ? target : clone(src);
    const out = isObj(target) ? Object.assign({}, target) : {};
    Object.keys(src).forEach((k) => {
      const sv = src[k];
      if (sv === undefined) return;
      out[k] = isObj(sv) && isObj(out[k]) ? deepMerge(out[k], sv) : (Array.isArray(sv) ? clone(sv) : sv);
    });
    return out;
  }

  function skeleton() {
    const colors = {};
    DSB.schema.groups.forEach((g) => {
      colors[g.id] = {};
      g.tokens.forEach((t) => { colors[g.id][t.key] = null; });
    });
    colors.categorical = [];
    colors.sequential = { base: null, steps: 8, pins: {}, colors: [] };
    colors.diverging = { steps: 9, negPole: null, posPole: null, mid: null, pins: {}, colors: [] };
    colors.scale = { labels: ['強い', 'やや強い', '平均的', 'やや弱い', '弱い'], thresholds: [130, 110, 90, 70], pins: {}, colors: [] };
    return {
      schemaVersion: 1,
      meta: { name: '', client: '', version: '1.0', updated: today(), palettePrefix: 'DS', policy: '', presetId: '' },
      typography: { family: 'Noto Sans JP', weights: [400, 700], sizes: { display: 32, h1: 24, h2: 20, h3: 16, body: 14, caption: 12, kpiValue: 32, kpiLabel: 13 }, tabularNums: true },
      layout: { width: 1400, outer: 24, gap: 16, radius: { badge: 4, element: 6, card: 8, modal: 12 }, bands: { header: 64, control: 48, footer: 32 }, shadow: 'none', maxCardsPerRow: 4 },
      colors,
      assignments: [],
      chartRoles: [],
      numberFormat: '',
      principles: [],
      rules: { do: [], dont: [] },
    };
  }

  // 旧形式（mode: manual + colors[]）を「全段を固定（pins）」に変換する。colors は「表示中の色」として残す
  function migrateRamp(cfg, allowedSteps) {
    if (!cfg || typeof cfg !== 'object') return;
    if (cfg.mode === 'manual' && Array.isArray(cfg.colors) && cfg.colors.length >= 2) {
      const pins = Object.assign({}, cfg.pins || {});
      cfg.colors.forEach((h, i) => { if (h && pins[i] == null) pins[i] = h; });
      cfg.pins = pins;
      if (allowedSteps === 'any') cfg.steps = cfg.colors.length;
      else if (Array.isArray(allowedSteps) && allowedSteps.includes(cfg.colors.length)) cfg.steps = cfg.colors.length;
    }
    delete cfg.mode;
    if (!Array.isArray(cfg.colors)) cfg.colors = [];
    if (!cfg.pins || typeof cfg.pins !== 'object' || Array.isArray(cfg.pins)) cfg.pins = {};
  }

  // 旧標準テンプレート（主役色 #0C7CB8 と反対色マゼンタ #D6006E の組み合わせ）のままの保存データを、
  // 新しい既定（反対色 #DC2626）に置き換える。発散・段階は旧テンプレートの固定値だけを外して自動生成に戻す
  // （自分で固定した段は残す。表示中の色のキャッシュは作り直す）
  const LEGACY_NB = {
    diverging: ['#8B0045', '#D6006E', '#FF689D', '#FFECF1', '#F7F8FA', '#E6F4FF', '#61ADE1', '#0C7CB8', '#004E80'],
    scale: ['#0C7CB8', '#94C1E3', '#BAC3CF', '#FF93B6', '#D6006E'],
  };
  function upgradeLegacyNeutralBlue(colors) {
    const brand = colors.brand || {};
    const up = (v) => String(v || '').toUpperCase();
    if (up(brand.opposite) !== '#D6006E' || up(brand.primary) !== '#0C7CB8') return;
    brand.opposite = '#DC2626';
    ['diverging', 'scale'].forEach((k) => {
      const cfg = colors[k];
      if (!cfg) return;
      const pins = cfg.pins || {};
      Object.keys(pins).forEach((i) => { if (up(pins[i]) === LEGACY_NB[k][i]) delete pins[i]; });
      cfg.pins = pins;
      cfg.colors = [];
    });
  }

  function normalize(json) {
    const base = deepMerge(skeleton(), clone(DSB.presets.base));
    const s = deepMerge(base, json || {});
    s.schemaVersion = 1;
    migrateRamp(s.colors.sequential, 'any');
    migrateRamp(s.colors.diverging, [5, 7, 9]);
    // 発散の負の極は反対色（brand.opposite）に一本化。negPole が来たら反対色として受け取る
    if (s.colors.diverging && s.colors.diverging.negPole) {
      s.colors.brand = s.colors.brand || {};
      s.colors.brand.opposite = s.colors.diverging.negPole;
      s.colors.diverging.negPole = null;
    }
    migrateRamp(s.colors.scale, [5]);
    upgradeLegacyNeutralBlue(s.colors);
    // グラフの色の当て方: 色・線種が null の行は自動（既定の当て方で、前の手順で決めた色に追従する）。
    // 手で選び直した行だけ値を持つ。既定と同じ値は自動として扱う
    const saved = Array.isArray(s.chartRoles) ? s.chartRoles : [];
    const oldRoles = !(Number(s.chartRolesVersion) >= DSB.schema.rolesVersion);
    s.chartRoles = DSB.schema.defaultRoles().map((d) => {
      const row = { id: d.id, chart: d.chart, element: d.element, color: null, line: null };
      const m = saved.find((r) => r && r.id === d.id);
      if (!m) return row;
      // 古い版の保存データで、行が古い既定の色のままなら自動に戻す
      const stale = oldRoles && (DSB.schema.rolePrevDefaults[d.id] || []).includes(m.color);
      if (m.color && !stale && m.color !== d.color) row.color = m.color;
      if (m.line != null && m.line !== d.line) row.line = m.line;
      return row;
    });
    s.chartRolesVersion = DSB.schema.rolesVersion;
    return s;
  }

  function fromPreset(id) {
    const p = DSB.presets.byId(id) || DSB.presets.list[0];
    const s = normalize(clone(p.data));
    s.meta.presetId = p.id;
    s.meta.updated = today();
    return s;
  }

  function getPath(obj, path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      o = o[k];
    }
    o[keys[keys.length - 1]] = value;
  }

  function lsGet(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function lsSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }

  let state = null;
  const subs = new Set();
  let saveTimer = null;

  // 履歴（元に戻す／やり直す）。同じキーへの連続した変更（色の連続入力など）は 700ms 以内なら1回にまとめる
  const HISTORY_MAX = 100;
  const past = [];
  const future = [];
  let lastPath = null;
  let lastTime = 0;
  function remember(path) {
    const now = Date.now();
    const coalesce = path && path === lastPath && now - lastTime < 700;
    lastPath = path || null;
    lastTime = now;
    if (coalesce) return;
    past.push(JSON.stringify(state));
    if (past.length > HISTORY_MAX) past.shift();
    future.length = 0;
  }

  function emit(kind, detail) { subs.forEach((fn) => fn(state, kind, detail || {})); }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => lsSet(KEY_CURRENT, state), 300);
  }

  const store = {
    hadSaved: false,
    init() {
      const saved = lsGet(KEY_CURRENT);
      store.hadSaved = !!(saved && saved.colors);
      state = store.hadSaved ? normalize(saved) : fromPreset('neutral-blue');
      return state;
    },
    get: () => state,
    getPath: (path) => getPath(state, path),
    set(path, value) {
      remember(path);
      setPath(state, path, value);
      state.meta.updated = today();
      scheduleSave();
      emit('change', { path });
    },
    update(mutator) {
      remember(null);
      mutator(state);
      state.meta.updated = today();
      scheduleSave();
      emit('change', {});
    },
    replace(next, kind) {
      remember(null);
      state = normalize(next);
      scheduleSave();
      emit(kind || 'replace', {});
    },
    loadPreset(id) {
      remember(null);
      state = fromPreset(id);
      scheduleSave();
      emit('replace', { preset: id });
    },
    history: () => ({ canUndo: past.length > 0, canRedo: future.length > 0 }),
    undo() {
      if (!past.length) return false;
      future.push(JSON.stringify(state));
      state = normalize(JSON.parse(past.pop()));
      lastPath = null;
      scheduleSave();
      emit('replace', { history: 'undo' });
      return true;
    },
    redo() {
      if (!future.length) return false;
      past.push(JSON.stringify(state));
      state = normalize(JSON.parse(future.pop()));
      lastPath = null;
      scheduleSave();
      emit('replace', { history: 'redo' });
      return true;
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    normalize,
    fromPreset,
    skeleton,
    deepMerge,
    clone,
    toJSON: () => JSON.stringify(state, null, 2),
    fromJSON(text) {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') throw new Error('JSON のトップレベルがオブジェクトではありません');
      return parsed;
    },
    // 保存一覧（端末内）
    library: {
      list: () => (lsGet(KEY_LIBRARY) || []).sort((a, b) => (b.updated || '').localeCompare(a.updated || '')),
      save(name) {
        const items = lsGet(KEY_LIBRARY) || [];
        const id = 'ds_' + Date.now().toString(36);
        const entry = { id, name: name || state.meta.name || '無題', updated: new Date().toISOString(), data: clone(state) };
        items.push(entry);
        lsSet(KEY_LIBRARY, items);
        return entry;
      },
      overwrite(id) {
        const items = lsGet(KEY_LIBRARY) || [];
        const e = items.find((x) => x.id === id);
        if (!e) return null;
        e.data = clone(state);
        e.updated = new Date().toISOString();
        e.name = state.meta.name || e.name;
        lsSet(KEY_LIBRARY, items);
        return e;
      },
      open(id) {
        const e = (lsGet(KEY_LIBRARY) || []).find((x) => x.id === id);
        if (!e) return false;
        store.replace(e.data, 'replace');
        return true;
      },
      remove(id) {
        const items = (lsGet(KEY_LIBRARY) || []).filter((x) => x.id !== id);
        lsSet(KEY_LIBRARY, items);
      },
    },
    prefs: {
      get: () => lsGet(KEY_PREFS) || {},
      set(patch) { lsSet(KEY_PREFS, Object.assign(lsGet(KEY_PREFS) || {}, patch)); },
    },
  };

  DSB.store = store;
})();
