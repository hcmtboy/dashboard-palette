// tokens.css と tokens.json の生成。純関数
window.DSB = window.DSB || {};
(function () {
  function exportCss(R, S) {
    const schema = DSB.schema;
    const lines = [];
    const name = (S.meta && S.meta.name) || 'Dashboard';
    lines.push(`/* ${name} design tokens (generated ${S.meta.updated || ''}) */`);
    lines.push(':root {');
    schema.groups.forEach((g) => {
      lines.push(`  /* ${g.label}: ${g.desc} */`);
      g.tokens.forEach((t) => {
        const autoMark = R.auto[t.key] ? ` /* auto: ${t.rule || ''} */` : '';
        lines.push(`  ${schema.cssVar(t.key)}: ${R.tokens[t.key]};${autoMark}`);
      });
    });
    lines.push('  /* カテゴリ色（固定順） */');
    R.categorical.forEach((c, i) => {
      lines.push(`  --ds-cat-${i + 1}: ${c.hex}; /* ${c.name} */`);
      lines.push(`  --ds-cat-${i + 1}-light: ${c.light};`);
      lines.push(`  --ds-cat-${i + 1}-dark: ${c.dark};`);
    });
    lines.push(`  --ds-focus: ${R.focus};`);
    lines.push(`  --ds-total: ${R.total};`);
    lines.push('  /* 連続（薄→濃） */');
    R.sequential.forEach((h, i) => lines.push(`  --ds-seq-${i + 1}: ${h};`));
    lines.push('  /* 発散（負→中央→正） */');
    R.diverging.forEach((h, i) => lines.push(`  --ds-div-${i + 1}: ${h};`));
    lines.push('  /* 発散の背景用（極薄） */');
    R.divergingPale.forEach((h, i) => lines.push(`  --ds-div-pale-${i + 1}: ${h};`));
    lines.push(`  /* 段階5: ${R.scale.labels.join(' / ')} */`);
    R.scale.colors.forEach((h, i) => lines.push(`  --ds-scale-${i + 1}: ${h};`));
    const ty = S.typography || {};
    const ly = S.layout || {};
    lines.push('  /* タイポグラフィ */');
    lines.push(`  --ds-font-family: "${ty.family || 'Noto Sans JP'}", sans-serif;`);
    Object.keys(ty.sizes || {}).forEach((k) => lines.push(`  --ds-fs-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}: ${ty.sizes[k]}px;`));
    lines.push('  /* レイアウト */');
    lines.push(`  --ds-width: ${ly.width}px;`);
    lines.push(`  --ds-outer: ${ly.outer}px;`);
    lines.push(`  --ds-gap: ${ly.gap}px;`);
    Object.keys(ly.radius || {}).forEach((k) => lines.push(`  --ds-radius-${k}: ${ly.radius[k]}px;`));
    Object.keys(ly.bands || {}).forEach((k) => lines.push(`  --ds-band-${k}: ${ly.bands[k]}px;`));
    lines.push('}');
    return lines.join('\n') + '\n';
  }

  function exportJson(S) {
    return JSON.stringify(S, null, 2) + '\n';
  }

  DSB.exportCss = exportCss;
  DSB.exportJson = exportJson;
})();
