// Tableau カスタムカラーパレット（Preferences.tps）の生成。純関数
window.DSB = window.DSB || {};
(function () {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const uniq = (arr) => arr.filter((v, i) => v && arr.indexOf(v) === i);

  function palettes(R, S) {
    const prefix = String((S.meta && S.meta.palettePrefix) || 'DS').trim() || 'DS';
    const t = R.tokens;
    const labels = R.scale.labels;
    // 01 ベース → 02 グラフ → 03 文字 の順。Tableau の色の編集画面で目的から選べるよう日本語名にする
    return [
      { name: `${prefix} 背景`, type: 'regular', colors: uniq([t.bg, t.surface, t.surfaceMuted, t.trZebra, t.trTotal, t.trSelected, t.successBg, t.warningBg, t.errorBg]), note: '01 ベース: 背景・面・控えめな面・縞行・合計行・選択行・状態の背景。ハイライト表のセル背景に' },
      { name: `${prefix} 主役と比較`, type: 'regular', colors: [t.primary, t.primaryLight, t.opposite, t.oppositeLight, t.neutral, t.deemphasis], note: '02 グラフ: 主役色 / サブ主役色 / 反対色 / サブ反対色 / 比較対象 / その他・非選択。単一系列・強調・当年前年・達成未達・増減' },
      { name: `${prefix} 二重軸`, type: 'regular', colors: uniq([R.roleHex('dual-bar', t.primaryLight), R.roleHex('dual-line', t.dualSub), R.roleHex('bar-cur', t.primary), R.roleHex('bar-prev', t.primaryLight)]), note: '02 グラフ: 二重軸の表（棒） / 裏（線）、当年（細い棒） / 前年（幅の広い棒）' },
      { name: `${prefix} 系列`, type: 'regular', colors: R.categorical.map((c) => c.hex).concat([t.deemphasis]), note: `02 グラフ: カテゴリ色（最大${R.categorical.length}系列）固定順: ${R.categorical.map((c) => c.name).join('・')}。最後の1色は「その他」` },
      { name: `${prefix} 系列（淡）`, type: 'regular', colors: R.categorical.map((c) => c.light), note: '02 グラフ: カテゴリの淡色（同系列の内訳・背景）' },
      { name: `${prefix} 系列（濃）`, type: 'regular', colors: R.categorical.map((c) => c.dark), note: '02 グラフ: カテゴリの濃色（強調）' },
      { name: `${prefix} 連続`, type: 'ordered-sequential', colors: R.sequential, note: `02 グラフ: 連続（量の大小・ヒートマップ）薄→濃 ${R.sequential.length}段` },
      { name: `${prefix} 発散`, type: 'ordered-diverging', colors: R.diverging, note: `02 グラフ: 発散（前年差・予算差）負←中央→正 ${R.diverging.length}段` },
      { name: `${prefix} 発散（背景用）`, type: 'ordered-diverging', colors: R.divergingPale, note: '02 グラフ: 発散の背景用（極薄5段）' },
      { name: `${prefix} 段階`, type: 'regular', colors: R.scale.colors, note: `02 グラフ: 段階5（離散）: ${labels.join(' / ')}。しきい値 ${R.scale.thresholds.join(' / ')}` },
      { name: `${prefix} 段階（連続表示）`, type: 'ordered-diverging', colors: R.scale.colors.slice().reverse(), note: `02 グラフ: 段階の連続表示（${labels[4]}→${labels[0]}）` },
      { name: `${prefix} 状態の文字`, type: 'regular', colors: [t.successText, t.warningText, t.errorText, t.pos, t.neg], note: '03 文字: 好調 / 注意 / 異常 / プラス / マイナスの文字色。文字専用（グラフのマークに使わない）' },
      {
        name: `${prefix} すべて`, type: 'regular',
        colors: uniq([t.bg, t.surface, t.surfaceMuted, t.line, t.headerBg, t.primary, t.primaryLight, t.opposite, t.oppositeLight, t.neutral, t.deemphasis, t.dualSub, t.referenceLine].concat(R.categorical.map((c) => c.hex), [R.sequential[0], R.sequential[R.sequential.length - 1], R.poles.neg, t.heading, t.body, t.muted, t.successText, t.warningText, t.errorText])),
        note: '全色搭載（ベース・グラフ・文字）。個別指定用',
      },
    ];
  }

  function blocks(R, S) {
    return palettes(R, S).map((p) => {
      const colors = p.colors.map((c) => `      <color>${c}</color>`).join('\n');
      return `    <!-- ${esc(p.note)} -->\n    <color-palette name="${esc(p.name)}" type="${p.type}">\n${colors}\n    </color-palette>`;
    }).join('\n\n');
  }

  // full=true で単体の Preferences.tps、false で追記用ブロックのみ
  function exportTps(R, S, opts) {
    const full = !opts || opts.full !== false;
    const name = (S.meta && S.meta.name) || 'Dashboard';
    const updated = (S.meta && S.meta.updated) || '';
    const header = `<!--\n  ${esc(name)} カスタムカラーパレット（${esc(updated)}）\n  使い方: 下の <color-palette> ブロックを「マイ Tableau リポジトリ\\Preferences.tps」の <preferences> 内に追記し、Tableau を再起動する。\n  既存の Preferences.tps を上書きしないこと。\n-->`;
    if (!full) return `${header}\n${blocks(R, S)}`;
    return `<?xml version='1.0' encoding='utf-8' ?>\n${header}\n<workbook>\n  <preferences>\n\n${blocks(R, S)}\n\n  </preferences>\n</workbook>\n`;
  }

  DSB.exportTps = exportTps;
  DSB.tpsPalettes = palettes;
})();
