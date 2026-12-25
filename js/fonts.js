// 書体の候補。Google Fonts にあるものはプレビュー用に動的に読み込む
window.DSB = window.DSB || {};
(function () {
  const LIST = [
    { family: 'Noto Sans JP', google: 'Noto+Sans+JP', label: 'Noto Sans JP（ゴシック・標準）', serif: false },
    { family: 'BIZ UDPGothic', google: 'BIZ+UDPGothic', label: 'BIZ UDPGothic（UD ゴシック）', serif: false },
    { family: 'Zen Kaku Gothic New', google: 'Zen+Kaku+Gothic+New', label: 'Zen Kaku Gothic New', serif: false },
    { family: 'M PLUS 1p', google: 'M+PLUS+1p', label: 'M PLUS 1p', serif: false },
    { family: 'IBM Plex Sans JP', google: 'IBM+Plex+Sans+JP', label: 'IBM Plex Sans JP', serif: false },
    { family: 'Murecho', google: 'Murecho', label: 'Murecho', serif: false },
    { family: 'Noto Serif JP', google: 'Noto+Serif+JP', label: 'Noto Serif JP（明朝）', serif: true },
    { family: 'BIZ UDPMincho', google: 'BIZ+UDPMincho', label: 'BIZ UDPMincho（UD 明朝）', serif: true },
    { family: 'Meiryo', google: null, label: 'Meiryo（Windows 標準）', serif: false },
    { family: 'Yu Gothic UI', google: null, label: 'Yu Gothic UI（Windows 標準）', serif: false },
    { family: 'Hiragino Sans', google: null, label: 'Hiragino Sans（Mac 標準）', serif: false },
    { family: 'Segoe UI', google: null, label: 'Segoe UI（欧文・Windows）', serif: false },
    { family: 'Inter', google: 'Inter', label: 'Inter（欧文）', serif: false },
    { family: 'Roboto', google: 'Roboto', label: 'Roboto（欧文）', serif: false },
    { family: 'system-ui', google: null, label: 'システム標準（system-ui）', serif: false },
  ];
  const byFamily = (f) => LIST.find((x) => x.family === f) || null;

  // Google Fonts の読み込み（同じ書体は一度だけ）
  const loaded = new Set();
  function ensure(family) {
    if (typeof document === 'undefined') return;
    const f = byFamily(family);
    if (!f || !f.google || loaded.has(f.family)) return;
    loaded.add(f.family);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${f.google}:wght@400;700&display=swap`;
    document.head.appendChild(link);
  }

  // CSS の font-family 値（フォールバックつき）
  function stack(family) {
    const f = byFamily(family);
    const generic = f && f.serif ? '"Noto Serif JP", "Yu Mincho", serif' : '"Yu Gothic UI", Meiryo, sans-serif';
    if (family === 'system-ui') return `system-ui, -apple-system, "Segoe UI", ${generic}`;
    return `"${family}", ${generic}`;
  }

  // 書き出し HTML 用の Google Fonts リンク（なければ空）
  function linkTag(family) {
    const f = byFamily(family);
    return f && f.google ? `<link href="https://fonts.googleapis.com/css2?family=${f.google}:wght@400;700&display=swap" rel="stylesheet">` : '';
  }

  DSB.fonts = { list: LIST, byFamily, ensure, stack, linkTag };
})();
