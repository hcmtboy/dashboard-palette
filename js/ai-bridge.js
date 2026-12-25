// AI 連携: AI 用プロンプトの生成、返答 JSON の取り込み（検証・差分・統合）
window.DSB = window.DSB || {};
(function () {
  const schema = DSB.schema;

  // 契約の要約（AI が読むための説明）。全キーに日本語の説明を付ける
  function contractText() {
    const lines = [];
    lines.push('# 契約 JSON v1（schemaVersion: 1）');
    lines.push('- 色はすべて 6桁 HEX（例 "#0C7CB8"）。null は「自動導出」。変更したいキーだけを含む部分 JSON でもよい');
    lines.push('- meta: { name, client, version, updated(YYYY-MM-DD), palettePrefix(Tableau パレット接頭辞), policy(方針の一文) }');
    lines.push('- typography: { family, weights:[400,700], sizes:{ display,h1,h2,h3,body,caption,kpiValue,kpiLabel }(px), tabularNums }');
    lines.push('- layout: { width, outer, gap, radius:{ badge,element,card,modal }, bands:{ header,control,footer }, shadow:"none"|"soft", maxCardsPerRow }');
    lines.push('- colors: 以下のグループ。「入力」は決めるべき色、「自動」は省略可');
    schema.groups.forEach((g) => {
      lines.push(`  - colors.${g.id}（${g.label}）`);
      g.tokens.forEach((t) => lines.push(`    - ${t.key}: ${t.role}${t.input ? '【入力】' : `【自動: ${t.rule || ''}】`}`));
    });
    lines.push('  - colors.categorical: [{ hex, name }] 2〜8色（推奨6以下）。固定順。隣り合う色は見分けられるよう色相と明度を離す。黄や淡い色は面で使う前提');
    lines.push('  - colors.sequential: { base(基準色|null=primary), steps(5〜9), pins:{ "段の番号(0始まり)": HEX } } 基準色と段数から自動生成し、pins で固定した段の間は補間される。通常は pins を空にしてよい');
    lines.push('  - colors.diverging: { steps(5|7|9), negPole(省略可。負の極は colors.brand.opposite＝反対色を使う。指定すると反対色として取り込む), posPole(null=primary), mid(null=bg), pins:{} } 負→中央→正');
    lines.push('  - colors.scale: { labels[5](強い→弱い), thresholds[4](降順), pins:{} } 発散の両極から自動生成');
    lines.push('- assignments: [{ label(項目名), token(トークンキー または cat1〜cat8), note }] 繰り返し登場する項目に色を固定する');
    lines.push(`- chartRoles: [{ id, color, line }] グラフの色の当て方。既定は全行が自動（主役色・反対色・系列など前の項目で決めた色から決まる）。変更したい行だけでよい。color・line に "auto" を指定すると自動に戻る。color は ${schema.roleTokens.join(' / ')} または ${Object.keys(schema.roleSpecial).join(' / ')}。line は ${Object.keys(schema.lineTypes).filter(Boolean).join(' / ')} / ""(線なし)`);
    lines.push(`  - id の一覧: ${schema.defaultRoles().map((r) => `${r.id}(${r.chart}・${r.element})`).join(', ')}`);
    lines.push('- numberFormat: 数値書式の説明文');
    lines.push('- principles: 設計原則の配列。rules: { do:[], dont:[] }');
    lines.push('');
    lines.push('# 色の目的別の整理（編集画面・書き出しの章立て）');
    schema.areas.forEach((a) => lines.push(`- ${a.no || ''} ${a.label}: ${a.sections.map((s) => s.label).join('、')}`));
    lines.push('');
    lines.push('# 設計上の制約');
    lines.push('- 文字色（heading / body / muted）は surface と bg に対して 4.5:1 以上。muted は目盛用で 3:1 以上あればよい');
    lines.push('- グラフのマーク色（primary / neutral / dualSub / categorical）は surface に対して 3:1 以上を目指す。満たせない色は棒や面に限定する');
    lines.push('- 状態の色（success / warning / error）はアイコンや小さな印の色。文字には successText / warningText / errorText（自動で 4.5:1 に補正）を使い、グラフのマークには使わない。カテゴリ色を状態の色に近づけない');
    lines.push('- 二重軸の表（dual-bar）と裏（dual-line）は明るさを離す。裏は墨（dualSub）が基本');
    lines.push('- 目標・予算の線は referenceLine の点線。主役色を使わない');
    lines.push('- headerBg はブランド色ではなく墨や濃いグレーが基本（主役色はデータ側に温存する）');
    lines.push('- 反対色 brand.opposite は主役色と対向する色相（温度の連想がある指標は赤↔青、ない指標は紫↔緑など）。前年差など発散の負の極にも使われ、そこでは明度を自動で揃える。サブ反対色は反対色から自動で決まる');
    lines.push('- 増減の pos/neg と意味色の success/error は分けて考える（帳票では pos を通常インクにすることもある）');
    return lines.join('\n');
  }

  function buildPrompt(S, brief) {
    const current = JSON.stringify(S, null, 2);
    return [
      'あなたはダッシュボードのデザインシステム（配色）を設計するデザイナーです。',
      '以下の契約 JSON の形式で、ダッシュボードの配色トークンを提案してください。',
      '出力は JSON のみ（```json コードフェンスで囲む）。説明文は JSON の外に書かず、必要なら meta.policy と rules に書いてください。',
      '変更したいキーだけを含む部分 JSON でも構いません。省略したキーは現在値が維持されます。',
      '',
      contractText(),
      '',
      '# 要望',
      brief && brief.trim() ? brief.trim() : '（ここに要望を書く。例: 食品卸の経営ダッシュボード。ブランド色は #1F3A5F。落ち着いた印象。増減は青と赤）',
      '',
      '# 現在の JSON（これをベースに変更する）',
      '```json',
      current,
      '```',
    ].join('\n');
  }

  // 返答テキスト（または JSON）を検証し、現在の状態へ統合した結果と差分を返す
  function prepareImport(text, currentState) {
    let json;
    try { json = typeof text === 'string' ? DSB.extractJson(text) : text; } catch (e) { return { ok: false, errors: [{ path: '', message: e.message }], warnings: [], merged: null, diff: [] }; }
    const v = DSB.validateInput(json);
    if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings, merged: null, diff: [] };
    const patch = Object.assign({}, v.value);
    // chartRoles は変更したい行だけでもよいので、現在の行に id で重ねる
    if (Array.isArray(patch.chartRoles)) {
      const cur = DSB.store.clone(currentState.chartRoles || []);
      patch.chartRoles.forEach((r) => {
        const m = cur.find((x) => x.id === r.id);
        if (m) Object.assign(m, r); else cur.push(r);
      });
      patch.chartRoles = cur;
    }
    const merged = DSB.store.normalize(DSB.store.deepMerge(DSB.store.clone(currentState), patch));
    const diff = DSB.diffStates(currentState, merged).filter((d) => d.path !== 'meta.updated');
    return { ok: true, errors: [], warnings: v.warnings, merged, diff };
  }

  DSB.ai = { contractText, buildPrompt, prepareImport };
})();
