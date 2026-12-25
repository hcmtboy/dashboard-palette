// 取り込み JSON の検証（AI 連携・ファイル読み込み用）。全体でも一部（差分）でも受け付ける
window.DSB = window.DSB || {};
(function () {
  const C = DSB.color;
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

  const TOKEN_GROUPS = ['structure', 'brand', 'table', 'semantic', 'delta', 'chart'];

  function validate(input) {
    const errors = [];
    const warnings = [];
    const err = (path, message) => errors.push({ path, message });
    const warn = (path, message) => warnings.push({ path, message });

    if (!isObj(input)) {
      err('', 'トップレベルはオブジェクトである必要があります');
      return { ok: false, errors, warnings, value: null };
    }
    const v = JSON.parse(JSON.stringify(input));

    if (v.schemaVersion != null && Number(v.schemaVersion) !== 1) warn('schemaVersion', `未対応の schemaVersion ${v.schemaVersion}。1 として読み込みます`);
    delete v.$schema;

    if (v.meta != null) {
      if (!isObj(v.meta)) { err('meta', 'meta はオブジェクトである必要があります'); delete v.meta; }
      else Object.keys(v.meta).forEach((k) => { if (v.meta[k] != null && typeof v.meta[k] !== 'string') v.meta[k] = String(v.meta[k]); });
    }

    const fixHex = (path, val, allowNull) => {
      if (val == null) { if (!allowNull) err(path, '色が未指定です'); return null; }
      const h = C.normalizeHex(String(val));
      if (!h) { err(path, `HEX 形式ではありません: ${val}`); return undefined; }
      return h;
    };

    if (v.colors != null) {
      if (!isObj(v.colors)) { err('colors', 'colors はオブジェクトである必要があります'); delete v.colors; }
      else {
        TOKEN_GROUPS.forEach((g) => {
          const grp = v.colors[g];
          if (grp == null) return;
          if (!isObj(grp)) { err(`colors.${g}`, 'オブジェクトである必要があります'); delete v.colors[g]; return; }
          Object.keys(grp).forEach((k) => {
            const def = DSB.schema.byKey[k];
            if (!def || def.group !== g) { warn(`colors.${g}.${k}`, '未知のキーです。無視します'); delete grp[k]; return; }
            const h = fixHex(`colors.${g}.${k}`, grp[k], true);
            if (h === undefined) delete grp[k]; else grp[k] = h;
          });
        });
        Object.keys(v.colors).forEach((k) => {
          if (!TOKEN_GROUPS.includes(k) && !['categorical', 'sequential', 'diverging', 'scale'].includes(k)) { warn(`colors.${k}`, '未知のグループです。無視します'); delete v.colors[k]; }
        });

        if (v.colors.categorical != null) {
          if (!Array.isArray(v.colors.categorical)) { err('colors.categorical', '配列である必要があります'); delete v.colors.categorical; }
          else {
            const out = [];
            v.colors.categorical.forEach((c, i) => {
              const item = typeof c === 'string' ? { hex: c, name: '' } : c;
              if (!isObj(item)) { err(`colors.categorical.${i}`, '要素は {hex, name} である必要があります'); return; }
              const h = fixHex(`colors.categorical.${i}.hex`, item.hex, false);
              if (!h) return;
              out.push({ hex: h, name: String(item.name || '') });
            });
            if (out.length > 8) { warn('colors.categorical', '9色以上は使えません。先頭8色だけ読み込みます'); out.length = 8; }
            if (out.length === 1) warn('colors.categorical', 'カテゴリ色が1色です。2色以上を推奨します');
            v.colors.categorical = out;
          }
        }

        const ramp = (key, stepsOk, minColors) => {
          const r = v.colors[key];
          if (r == null) return;
          if (!isObj(r)) { err(`colors.${key}`, 'オブジェクトである必要があります'); delete v.colors[key]; return; }
          if (r.mode != null && !['auto', 'manual'].includes(r.mode)) { warn(`colors.${key}.mode`, 'auto か manual のみ。auto にします'); r.mode = 'auto'; }
          if (r.steps != null && !stepsOk(Number(r.steps))) { warn(`colors.${key}.steps`, `段数 ${r.steps} は使えません。既定値にします`); delete r.steps; }
          if (r.colors != null) {
            if (!Array.isArray(r.colors)) { err(`colors.${key}.colors`, '配列である必要があります'); delete r.colors; }
            else {
              r.colors = r.colors.map((c, i) => fixHex(`colors.${key}.colors.${i}`, c, false)).filter(Boolean);
              if (r.mode === 'manual' && r.colors.length < minColors) { warn(`colors.${key}`, `manual には ${minColors} 色以上が必要です。auto にします`); r.mode = 'auto'; }
            }
          }
          if (r.pins != null) {
            if (!isObj(r.pins)) { err(`colors.${key}.pins`, 'pins は { "段の番号": HEX } のオブジェクトである必要があります'); delete r.pins; }
            else Object.keys(r.pins).forEach((k) => {
              if (!/^\d+$/.test(k)) { warn(`colors.${key}.pins.${k}`, '段の番号（0 始まりの整数）ではないので無視します'); delete r.pins[k]; return; }
              const h = fixHex(`colors.${key}.pins.${k}`, r.pins[k], true);
              if (h === undefined || h === null) delete r.pins[k]; else r.pins[k] = h;
            });
          }
          ['base', 'negPole', 'posPole', 'mid'].forEach((k) => {
            if (k in r) { const h = fixHex(`colors.${key}.${k}`, r[k], true); if (h === undefined) delete r[k]; else r[k] = h; }
          });
        };
        ramp('sequential', (n) => n >= 5 && n <= 9, 2);
        ramp('diverging', (n) => [5, 7, 9].includes(n), 3);

        if (v.colors.scale != null) {
          const s = v.colors.scale;
          if (!isObj(s)) { err('colors.scale', 'オブジェクトである必要があります'); delete v.colors.scale; }
          else {
            if (s.labels != null) {
              if (!Array.isArray(s.labels) || s.labels.length !== 5) { warn('colors.scale.labels', 'ラベルは5つ必要です。既定値を使います'); delete s.labels; }
              else s.labels = s.labels.map((x) => String(x));
            }
            if (s.thresholds != null) {
              const th = Array.isArray(s.thresholds) ? s.thresholds.map(Number) : [];
              if (th.length !== 4 || th.some((n) => !Number.isFinite(n))) { warn('colors.scale.thresholds', 'しきい値は数値4つが必要です。既定値を使います'); delete s.thresholds; }
              else {
                const sorted = th.slice().sort((a, b) => b - a);
                if (sorted.some((n, i) => n !== th[i])) warn('colors.scale.thresholds', 'しきい値を降順に並べ替えました');
                s.thresholds = sorted;
              }
            }
            if (s.colors != null) {
              s.colors = (Array.isArray(s.colors) ? s.colors : []).map((c, i) => fixHex(`colors.scale.colors.${i}`, c, false)).filter(Boolean);
              if (s.mode === 'manual' && s.colors.length !== 5) { warn('colors.scale', 'manual には5色が必要です。auto にします'); s.mode = 'auto'; }
            }
            if (s.pins != null) {
              if (!isObj(s.pins)) { err('colors.scale.pins', 'pins は { "段の番号": HEX } のオブジェクトである必要があります'); delete s.pins; }
              else Object.keys(s.pins).forEach((k) => {
                if (!/^[0-4]$/.test(k)) { warn(`colors.scale.pins.${k}`, '段の番号は 0〜4 です。無視します'); delete s.pins[k]; return; }
                const h = fixHex(`colors.scale.pins.${k}`, s.pins[k], true);
                if (h === undefined || h === null) delete s.pins[k]; else s.pins[k] = h;
              });
            }
          }
        }
      }
    }

    if (v.assignments != null) {
      if (!Array.isArray(v.assignments)) { err('assignments', '配列である必要があります'); delete v.assignments; }
      else {
        v.assignments = v.assignments.filter((a, i) => {
          if (!isObj(a) || !a.label) { warn(`assignments.${i}`, 'label がない項目は無視します'); return false; }
          const ok = DSB.schema.byKey[a.token] || /^cat[1-8]$/.test(String(a.token));
          if (!ok) warn(`assignments.${i}.token`, `未知のトークン参照です: ${a.token}`);
          a.label = String(a.label); a.token = String(a.token || ''); a.note = String(a.note || '');
          return true;
        });
      }
    }

    // グラフの色の当て方: id は既定の行、color はトークンキー or 特別値、line は線種
    if (v.chartRoles != null) {
      if (!Array.isArray(v.chartRoles)) { err('chartRoles', '配列である必要があります'); delete v.chartRoles; }
      else {
        const ids = DSB.schema.defaultRoles().map((d) => d.id);
        const okColor = (c) => c === 'auto' || DSB.schema.roleTokens.includes(c) || Object.prototype.hasOwnProperty.call(DSB.schema.roleSpecial, c);
        v.chartRoles = v.chartRoles.filter((r, i) => {
          if (!isObj(r) || !ids.includes(r.id)) { warn(`chartRoles.${i}`, `未知の id です（${isObj(r) ? r.id : r}）。無視します`); return false; }
          if (r.color != null && !okColor(String(r.color))) { warn(`chartRoles.${i}.color`, `使えない色です: ${r.color}。既定に戻します`); delete r.color; }
          if (r.line != null && r.line !== 'auto' && !Object.prototype.hasOwnProperty.call(DSB.schema.lineTypes, String(r.line))) { warn(`chartRoles.${i}.line`, `使えない線種です: ${r.line}。既定に戻します`); delete r.line; }
          return true;
        }).map((r) => ({ id: r.id, ...(r.color != null ? { color: r.color === 'auto' ? null : String(r.color) } : {}), ...(r.line != null ? { line: r.line === 'auto' ? null : String(r.line) } : {}) }));
      }
    }

    ['principles'].forEach((k) => {
      if (v[k] != null && !Array.isArray(v[k])) { err(k, '文字列の配列である必要があります'); delete v[k]; }
      else if (v[k]) v[k] = v[k].map(String);
    });
    if (v.rules != null) {
      if (!isObj(v.rules)) { err('rules', 'rules は {do:[], dont:[]} である必要があります'); delete v.rules; }
      else ['do', 'dont'].forEach((k) => { if (v.rules[k] != null) v.rules[k] = Array.isArray(v.rules[k]) ? v.rules[k].map(String) : [String(v.rules[k])]; });
    }
    if (v.numberFormat != null && typeof v.numberFormat !== 'string') v.numberFormat = String(v.numberFormat);

    const numericTree = (obj, path) => {
      if (!isObj(obj)) return;
      Object.keys(obj).forEach((k) => {
        const val = obj[k];
        if (isObj(val)) numericTree(val, `${path}.${k}`);
        else if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val)) && !['family', 'shadow'].includes(k)) obj[k] = Number(val);
      });
    };
    if (v.layout != null) { if (!isObj(v.layout)) { err('layout', 'オブジェクトである必要があります'); delete v.layout; } else numericTree(v.layout, 'layout'); }
    if (v.typography != null) { if (!isObj(v.typography)) { err('typography', 'オブジェクトである必要があります'); delete v.typography; } else numericTree(v.typography, 'typography'); }

    return { ok: errors.length === 0, errors, warnings, value: v };
  }

  // 2つの状態のフラットな差分（取り込み前の確認用）
  function flatten(obj, prefix, out) {
    out = out || {};
    if (Array.isArray(obj)) obj.forEach((v, i) => flatten(v, `${prefix}.${i}`, out));
    else if (isObj(obj)) Object.keys(obj).forEach((k) => flatten(obj[k], prefix ? `${prefix}.${k}` : k, out));
    else out[prefix] = obj;
    return out;
  }
  function diff(before, after) {
    const a = flatten(before, '');
    const b = flatten(after, '');
    const keys = Array.from(new Set(Object.keys(a).concat(Object.keys(b)))).sort();
    return keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ({ path: k, from: a[k], to: b[k] }));
  }

  // 返答テキストから JSON を取り出す（コードフェンスや前後の文章を許容）
  function extractJson(text) {
    const s = String(text || '').trim();
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
    const body = fence ? fence[1] : s;
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start < 0 || end < start) throw new Error('JSON オブジェクトが見つかりません');
    return JSON.parse(body.slice(start, end + 1));
  }

  DSB.validateInput = validate;
  DSB.diffStates = diff;
  DSB.extractJson = extractJson;
})();
