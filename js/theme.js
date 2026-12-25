// 表示テーマの適用。「システム」のときも data-theme に実際の明暗を入れ、共通トークンを切り替える
// 描画前に当てるため、head の中で最初に読み込む
window.DSB = window.DSB || {};
(function () {
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const hostTheme = root.getAttribute('data-theme'); // 埋め込み先（claude.ai など）が決めた明暗
  let current = 'system';

  function apply(pref) {
    current = pref === 'light' || pref === 'dark' ? pref : 'system';
    root.setAttribute('data-theme', current === 'system' ? hostTheme || (media.matches ? 'dark' : 'light') : current);
  }

  function savedPref() {
    try { return (JSON.parse(localStorage.getItem('dsb.prefs.v1') || 'null') || {}).theme; } catch (e) { return null; }
  }

  root.setAttribute('data-tool', 'palette');
  media.addEventListener('change', () => apply(current));
  apply(savedPref());
  DSB.theme = { apply, get: () => current };
})();
