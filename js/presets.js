// 配色テンプレート。値は過去案件から抽出し、名前は様式名にしている
window.DSB = window.DSB || {};
(function () {
  const PRINCIPLES = [
    '1画面に主メッセージは1つ。上から「全体の数字 → 主役のグラフ → 補助 → 明細」の順に置く',
    'ブランド色は主役の1〜2要素だけ。背景・罫線・軸ラベル・目盛は無彩色にする',
    '色と意味を1対1で固定する。同じ画面で同じ色に別の意味を持たせない',
    '数値を歪めない。棒グラフの軸は0から始め、立体表現と円グラフは使わない',
    '余白は数値で決める。外周24px、カード間16px、1行に並べるカードは最大4つ',
    '色だけで区別しない。色で分けた項目はラベルかシェイプでも分ける',
  ];
  const DO = [
    'グラフの色は「グラフの色の当て方」の表に従う。系列が1つのグラフは主役色',
    '対象 vs 全体は主役色と比較対象、当年 vs 前年の棒は二重軸で重ねて当年＝主役色の細い棒・前年＝サブ主役色の幅の広い棒、達成 vs 未達と増減は主役色と反対色で表す',
    'カテゴリ色は固定順に割り当て、途中で飛ばさない。「その他」は常に最後',
    '好調・注意・異常、プラス・マイナスは「状態の文字」の色で文字に使う',
    '二重軸は同じ時間軸の上で量（棒）と率（線）を重ねるときだけ使い、軸タイトルを系列の色で書く',
    '色付き面に文字を置くときは、その面の上の文字の色（白か見出し文字）を使う',
    '隣接するマークは面の色の 2px の隙間で分ける',
  ];
  const DONT = [
    '状態の色（好調・注意・異常）をグラフのマークに使わない。グラフの色が散り、系列の色と意味が混ざる',
    '目標線・基準線を色の付いた線にしない。基準線の色の点線か破線にする',
    '文字にデータ色を着けない。識別は文字の横の色付きマークで行う',
    '同じ画面で同じ色に別の意味を持たせない',
    '面に対して 3:1 を下回る色を細い線や小さい文字に使わない',
    '9系列目を作らない。「その他」にまとめる',
    '枠線と影を両方濃くしない',
  ];

  const base = {
    typography: { family: 'Noto Sans JP', weights: [400, 700], sizes: { display: 32, h1: 24, h2: 20, h3: 16, body: 14, caption: 12, kpiValue: 32, kpiLabel: 13 }, tabularNums: true },
    layout: { width: 1400, outer: 24, gap: 16, radius: { badge: 4, element: 6, card: 8, modal: 12 }, bands: { header: 64, control: 48, footer: 32 }, shadow: 'none', maxCardsPerRow: 4 },
    assignments: [
      { label: '自社・対象', token: 'primary', note: '比較軸の主役' },
      { label: '全体・他社', token: 'neutral', note: '比較対象' },
      { label: '当年・実績', token: 'primary', note: '' },
      { label: '前年', token: 'neutral', note: '破線' },
      { label: '目標・予算', token: 'referenceLine', note: '点線' },
    ],
    chartRoles: [], // すべて自動
    numberFormat: '金額は千円単位・カンマ区切り。比率は小数1桁。増減は符号つき（+4.2% / -0.8pt）。',
    principles: PRINCIPLES,
    rules: { do: DO, dont: DONT },
  };

  const SCALE_DEFAULT = { mode: 'auto', labels: ['強い', 'やや強い', '平均的', 'やや弱い', '弱い'], thresholds: [130, 110, 90, 70], colors: [] };

  const list = [
    {
      id: 'basic', name: 'Basic（ベーシック）', desc: '色味のない灰色の構造に標準の青。マイナスだけ赤。どの業種にも合わせやすい最小構成',
      data: {
        meta: { name: 'Basic', palettePrefix: 'Basic', policy: '構造は色味のない灰色、データは標準の青を主役にする。赤はマイナス・未達だけに使い、カテゴリ色には入れない。迷ったらここから始める。' },
        colors: {
          structure: { bg: '#F5F5F5', surface: '#FFFFFF', surfaceMuted: '#EEEEEE', line: '#E0E0E0', heading: '#212121', body: '#555555', muted: '#8C8C8C', headerBg: '#2B2B2B' },
          brand: { primary: '#1F6FB2', opposite: '#C62828' },
          semantic: { success: '#15632F', warning: '#965A00', error: '#C62828' },
          categorical: [
            { hex: '#1F6FB2', name: '青' }, { hex: '#E67339', name: 'オレンジ' }, { hex: '#529543', name: '緑' },
            { hex: '#A95EB5', name: '紫' }, { hex: '#CBB324', name: '黄' }, { hex: '#44AFC3', name: '水色' },
          ],
          sequential: { mode: 'auto', base: null, steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: null, posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'neutral-blue', name: 'Neutral Blue（標準）', desc: '墨のヘッダー、青の主役、7系列、青と赤の発散。汎用・中立',
      data: {
        meta: { name: '新しいデザインシステム', client: '', version: '1.0', palettePrefix: 'DS', policy: 'データが主役。静かで落ち着いた配色。高い情報密度でも混乱しない。計算された余白。' },
        colors: {
          structure: { bg: '#F7F8FA', surface: '#FFFFFF', surfaceMuted: '#E4E7EB', line: '#E4E7EB', heading: '#20242A', body: '#5A6169', muted: '#A4ABB4', headerBg: '#20242A' },
          brand: { primary: '#0C7CB8', opposite: '#DC2626' },
          semantic: { success: '#0E9F6E', warning: '#F59E0B', error: '#DC2626' },
          categorical: [
            { hex: '#0C7CB8', name: '青' }, { hex: '#DC2626', name: '赤' }, { hex: '#F59E0B', name: '黄' }, { hex: '#0E9F6E', name: '緑' },
            { hex: '#8955AA', name: '紫' }, { hex: '#E6127A', name: 'マゼンタ' }, { hex: '#004E80', name: '濃紺' },
          ],
          sequential: { mode: 'manual', base: null, steps: 8, colors: ['#E6F4FF', '#BCDEF8', '#93C8EE', '#61ADE1', '#0F8FD1', '#0C7CB8', '#006399', '#004E80'] },
          diverging: { mode: 'auto', steps: 9, negPole: null, posPole: null, mid: null, colors: [] },
          scale: { mode: 'auto', labels: ['強い', 'やや強い', '平均的', 'やや弱い', '弱い'], thresholds: [130, 110, 90, 70], colors: [] },
        },
      },
    },
    {
      id: 'navy-classic', name: 'Navy Classic', desc: 'ネイビーと青灰。金額の連続は青、利益率は緑と赤。卸・商社の経営ダッシュボード向け',
      data: {
        meta: { name: 'Navy Classic', palettePrefix: 'Navy', policy: 'ネイビーを基調にした落ち着いた経営指標の画面。金額は青の濃淡、利益率は緑と赤で読む。' },
        colors: {
          structure: { bg: '#F5F7FA', surface: '#FFFFFF', surfaceMuted: '#EEF2F7', line: '#E2E8F0', heading: '#1A2B45', body: '#5A6B80', muted: '#8FA3BB', headerBg: '#1F3A5F' },
          brand: { primary: '#235D9A' },
          table: { thSub: '#D4DCE8', trZebra: '#F8FAFC', trSelected: '#EEF3FA' },
          semantic: { success: '#26895A', warning: '#F5A623', error: '#A82222' },
          categorical: [{ hex: '#235D9A', name: '青' }, { hex: '#26895A', name: '緑' }, { hex: '#F5A623', name: 'アンバー' }, { hex: '#A82222', name: '赤' }, { hex: '#5A6B80', name: 'スレート' }],
          sequential: { mode: 'manual', base: null, steps: 7, colors: ['#EEF3FA', '#D3E1F2', '#B1CCEA', '#88B3DD', '#5E97CE', '#3879BC', '#235D9A'] },
          diverging: { mode: 'auto', steps: 9, negPole: '#A82222', posPole: null, mid: null, colors: [] },
          scale: { mode: 'auto', labels: ['高い', 'やや高い', '平均的', 'やや低い', '低い'], thresholds: [130, 110, 90, 70], colors: [] },
        },
      },
    },
    {
      id: 'teal-fresh', name: 'Teal Fresh', desc: 'ティール系の主役にマスタードの差し色。前年はグレー。店舗 KPI 向け',
      data: {
        meta: { name: 'Teal Fresh', palettePrefix: 'Teal', policy: 'ティールを主役に、前年比較はグレーで静かに、注意はマスタードで示す。' },
        colors: {
          structure: { bg: '#F4F7F7', surface: '#FFFFFF', surfaceMuted: '#E8EEEE', line: '#E0E7E7', heading: '#1E2B2D', body: '#56676A', muted: '#8A9A9D', headerBg: '#00695C' },
          brand: { primary: '#009688' },
          table: { thSub: '#E0F2F1' },
          semantic: { success: '#00796B', warning: '#F6BF26', error: '#D50000', neutral: '#B5C1C1', successBg: '#E0F2F1', errorBg: '#FFEBEE' },
          delta: { posBg: '#E0F2F1', negBg: '#FFEBEE' },
          categorical: [{ hex: '#009688', name: 'ティール' }, { hex: '#F6BF26', name: 'マスタード' }, { hex: '#4076CE', name: 'ブルー' }, { hex: '#00695C', name: 'ディープティール' }],
          sequential: { mode: 'auto', base: null, steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 7, negPole: '#D50000', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'vivid-multi', name: 'Vivid Multi', desc: '墨と白の構造に青赤緑黄紫の5色。導入率や達成度の区分表示向け',
      data: {
        meta: { name: 'Vivid Multi', palettePrefix: 'Vivid', policy: '構造は墨と白のみ。データ色は5色を固定順で使い、背景用の極薄版で面を塗る。' },
        typography: { family: 'Noto Sans JP' },
        layout: { radius: { badge: 4, element: 8, card: 16, modal: 16 }, shadow: 'soft' },
        colors: {
          structure: { bg: '#F3F4F6', surface: '#FFFFFF', surfaceMuted: '#F3F4F6', line: '#E5E7EB', heading: '#1F2937', body: '#6B7280', muted: '#9CA3AF', headerBg: '#1F2937' },
          brand: { primary: '#2563EB' },
          table: { thSub: '#D1D5DB', trZebra: '#F9FAFB' },
          semantic: { success: '#16A34A', warning: '#FACC15', error: '#E11D48' },
          categorical: [{ hex: '#2563EB', name: '青' }, { hex: '#E11D48', name: '赤' }, { hex: '#FACC15', name: '黄' }, { hex: '#7C3AED', name: '紫' }, { hex: '#16A34A', name: '緑' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#E11D48', posPole: null, mid: null, colors: [] },
          scale: { mode: 'auto', labels: ['達成', 'ほぼ達成', '平均的', '未達', '大幅未達'], thresholds: [100, 90, 80, 60], colors: [] },
        },
      },
    },
    {
      id: 'report-paper', name: 'Report Paper', desc: '紙の帳票を再現。色は最小限、マイナスだけ赤。数値が主役',
      data: {
        meta: { name: 'Report Paper', palettePrefix: 'Paper', policy: '帳票再現用。数値が主役で色は最小限。プラスは通常インク、マイナスだけ赤。' },
        typography: { family: 'Meiryo', sizes: { display: 24, h1: 20, h2: 16, h3: 14, body: 13, caption: 11, kpiValue: 24, kpiLabel: 12 } },
        layout: { width: 1400, radius: { badge: 2, element: 2, card: 2, modal: 4 }, shadow: 'none' },
        colors: {
          structure: { bg: '#F9F9F7', surface: '#FFFFFF', surfaceMuted: '#E6E4DE', line: '#E1E0D9', lineStrong: '#C3C2B7', heading: '#0B0B0B', body: '#52514E', muted: '#75736D', headerBg: '#2B2A27' },
          brand: { primary: '#184F95' },
          table: { thMain: '#F0EFEC', thSub: '#F7F6F3', trGroup: '#F0EFEC', trZebra: '#F7F6F3', trTotal: '#E6E4DE' },
          semantic: { success: '#2C5C2C', warning: '#B8860B', error: '#B82D2D' },
          delta: { pos: '#0B0B0B', neg: '#B82D2D' },
          categorical: [{ hex: '#184F95', name: '青' }, { hex: '#B82D2D', name: '赤' }, { hex: '#75736D', name: 'グレー' }, { hex: '#0B0B0B', name: '墨' }],
          sequential: { mode: 'auto', base: null, steps: 6, colors: [] },
          diverging: { mode: 'auto', steps: 7, negPole: '#B82D2D', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'pl-finance', name: 'PL Finance', desc: '増は青、減は赤。8系列。連結 PL やウォーターフォール向け',
      data: {
        meta: { name: 'PL Finance', palettePrefix: 'PL', policy: '増減を青と赤で固定し、セグメントは8系列の固定順で識別する。' },
        colors: {
          structure: { bg: '#F3F5F8', surface: '#FFFFFF', surfaceMuted: '#E3E7ED', line: '#E3E7ED', lineStrong: '#C5CCD6', heading: '#0B1220', body: '#41506B', muted: '#69748A', headerBg: '#0B1220' },
          brand: { primary: '#2A78D6' },
          semantic: { success: '#006300', warning: '#EDA100', error: '#D03B3B' },
          delta: { pos: '#2A78D6', neg: '#E34948' },
          categorical: [
            { hex: '#2A78D6', name: '青' }, { hex: '#EB6834', name: 'オレンジ' }, { hex: '#1BAF7A', name: 'アクア' }, { hex: '#EDA100', name: '黄' },
            { hex: '#E87BA4', name: 'マゼンタ' }, { hex: '#008300', name: '緑' }, { hex: '#4A3AA7', name: '紫' }, { hex: '#7B8695', name: 'グレー' },
          ],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#E34948', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'rfm-vivid', name: 'RFM Vivid', desc: 'ネイビーの構造に、4セグメントの鮮やかな色。顧客セグメント分析向け',
      data: {
        meta: { name: 'RFM Vivid', palettePrefix: 'RFM', policy: 'セグメントごとに色と意味を固定し、同じ色を3トーン（通常・薄・濃）で展開する。' },
        colors: {
          structure: { bg: '#F8FAFC', surface: '#FFFFFF', surfaceMuted: '#F1F5F9', line: '#E2E8F0', lineStrong: '#CBD5E1', heading: '#0F172A', body: '#475569', muted: '#94A3B8', headerBg: '#0F2A44' },
          brand: { primary: '#0F2A44' },
          table: { trSelected: '#E2EFFF' },
          semantic: { success: '#16A34A', warning: '#F59E0B', error: '#DC2626', info: '#0EA5E9' },
          categorical: [{ hex: '#00A884', name: '優良' }, { hex: '#F25C2A', name: '離反注意' }, { hex: '#3B82F6', name: '新規・育成' }, { hex: '#8794A8', name: '休眠' }],
          sequential: { mode: 'auto', base: '#1E5FCC', steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 7, negPole: '#F25C2A', posPole: '#00A884', mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'dark-board', name: 'Dark Board', desc: 'ダーク背景。運用監視や常時表示のボード向け',
      data: {
        meta: { name: 'Dark Board', palettePrefix: 'Dark', policy: '暗い面に明るいマーク。面の階層は明度差で作り、罫線は控えめにする。' },
        colors: {
          structure: { bg: '#0F141A', surface: '#171D25', surfaceMuted: '#222A35', line: '#2A3340', lineStrong: '#3C4654', heading: '#F2F5F8', body: '#C4CCD6', muted: '#8391A1', headerBg: '#0A0E13' },
          brand: { primary: '#3987E5' },
          semantic: { success: '#2EAE6A', warning: '#D9A21B', error: '#E66767' },
          categorical: [
            { hex: '#3987E5', name: '青' }, { hex: '#D95926', name: 'オレンジ' }, { hex: '#199E70', name: 'アクア' }, { hex: '#C98500', name: '黄' },
            { hex: '#D55181', name: 'マゼンタ' }, { hex: '#008300', name: '緑' }, { hex: '#9085E9', name: '紫' }, { hex: '#E66767', name: '赤' },
          ],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#E66767', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'forest-green', name: 'Forest Green', desc: '深い緑の主役に落ち着いた土色。環境・農業・物流向け',
      data: {
        meta: { name: 'Forest Green', palettePrefix: 'Forest', policy: '緑を主役に、補助色は土色と青灰で静かにまとめる。' },
        colors: {
          structure: { bg: '#F4F7F4', surface: '#FFFFFF', surfaceMuted: '#E3EAE3', line: '#DCE4DC', heading: '#1B2A1F', body: '#4A5B4F', muted: '#8C9A90', headerBg: '#1F3B2A' },
          brand: { primary: '#2E7D4F' },
          semantic: { success: '#1F8A5B', warning: '#D98E04', error: '#C4402F' },
          categorical: [{ hex: '#2E7D4F', name: '緑' }, { hex: '#7A5CA8', name: '紫' }, { hex: '#D98E04', name: '黄土' }, { hex: '#3B6FB6', name: '青' }, { hex: '#B5443A', name: '赤' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#C4402F', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'warm-earth', name: 'Warm Earth', desc: 'テラコッタと生成りの暖色。食品・小売・ホスピタリティ向け',
      data: {
        meta: { name: 'Warm Earth', palettePrefix: 'Earth', policy: '生成りの面にテラコッタの主役。増減は暖色と寒色で対比する。' },
        colors: {
          structure: { bg: '#FAF6F1', surface: '#FFFFFF', surfaceMuted: '#EFE6DC', line: '#E6DCD0', heading: '#2E2622', body: '#5E524A', muted: '#9A8C82', headerBg: '#3A2E28' },
          brand: { primary: '#B2522E' },
          semantic: { success: '#4F8A3E', warning: '#D9A21B', error: '#B5332E' },
          categorical: [{ hex: '#B2522E', name: 'テラコッタ' }, { hex: '#2A6FAE', name: '青' }, { hex: '#D9A21B', name: '黄' }, { hex: '#8E4F94', name: '紫' }, { hex: '#7A8F3E', name: 'オリーブ' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#2A6FAE', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'plum', name: 'Plum', desc: '深い紫の主役にアンバーの差し色。ブランド・マーケティング分析向け',
      data: {
        meta: { name: 'Plum', palettePrefix: 'Plum', policy: '紫を主役に、対比はアンバー。背景はわずかに紫がかったグレー。' },
        colors: {
          structure: { bg: '#F7F5F9', surface: '#FFFFFF', surfaceMuted: '#E9E4EE', line: '#E2DCE8', heading: '#251B2E', body: '#574C62', muted: '#948A9E', headerBg: '#2A1F36' },
          brand: { primary: '#6D3F8F' },
          semantic: { success: '#2F8F6A', warning: '#D7901C', error: '#C4384A' },
          categorical: [{ hex: '#6D3F8F', name: '紫' }, { hex: '#2A8FB8', name: 'シアン' }, { hex: '#C4384A', name: '赤' }, { hex: '#D7901C', name: 'アンバー' }, { hex: '#2F8F6A', name: '緑' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#D7901C', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'ocean-cyan', name: 'Ocean Cyan', desc: 'シアン系の主役にオレンジの対比。SaaS・Web 解析向け',
      data: {
        meta: { name: 'Ocean Cyan', palettePrefix: 'Ocean', policy: 'シアンを主役に、対比色はオレンジ。面は青みのある白。' },
        colors: {
          structure: { bg: '#F3F8FA', surface: '#FFFFFF', surfaceMuted: '#E1ECF1', line: '#DBE6EC', heading: '#12303B', body: '#44606B', muted: '#87A0AA', headerBg: '#0F2A36' },
          brand: { primary: '#0878A3' },
          semantic: { success: '#22895A', warning: '#E5A20F', error: '#D7443E' },
          categorical: [{ hex: '#0878A3', name: 'シアン' }, { hex: '#F28A2E', name: 'オレンジ' }, { hex: '#2B9A62', name: '緑' }, { hex: '#6C5CC8', name: '紫' }, { hex: '#D7443E', name: '赤' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#F28A2E', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'monotone-red', name: 'Monotone Red', desc: '無彩色の構造に朱色のアクセント 1 色。経営報告・印刷向け',
      data: {
        meta: { name: 'Monotone Red', palettePrefix: 'Mono', policy: '構造とデータの大半を無彩色で組み、強調だけに赤を使う。' },
        colors: {
          structure: { bg: '#F5F5F5', surface: '#FFFFFF', surfaceMuted: '#E8E8E8', line: '#E0E0E0', heading: '#111111', body: '#444444', muted: '#8A8A8A', headerBg: '#111111' },
          brand: { primary: '#B3261E' },
          semantic: { success: '#2E7D32', warning: '#B26A00', error: '#B3261E' },
          categorical: [{ hex: '#B3261E', name: '赤' }, { hex: '#3F78B0', name: '青灰' }, { hex: '#C98E3C', name: '砂' }, { hex: '#7B55A0', name: '紫' }, { hex: '#3F8A52', name: '深緑' }],
          sequential: { mode: 'auto', base: '#2B2B2B', steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 7, negPole: '#3F78B0', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'sunset-orange', name: 'Sunset Orange', desc: 'オレンジの主役に青の対比。EC・キャンペーン分析向け',
      data: {
        meta: { name: 'Sunset Orange', palettePrefix: 'Sunset', policy: 'オレンジを主役に、増減は青と赤で読む。面は暖かみのある白。' },
        colors: {
          structure: { bg: '#FBF7F3', surface: '#FFFFFF', surfaceMuted: '#F1E7DE', line: '#EADFD4', heading: '#2B2320', body: '#5C4F48', muted: '#9C8E85', headerBg: '#2B2320' },
          brand: { primary: '#C9551A' },
          semantic: { success: '#2F8F52', warning: '#E3B23C', error: '#C83A3A' },
          categorical: [{ hex: '#C9551A', name: 'オレンジ' }, { hex: '#2F6DB5', name: '青' }, { hex: '#D9A020', name: '黄' }, { hex: '#8B5CBF', name: '紫' }, { hex: '#3C9A5F', name: '緑' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#2F6DB5', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'corporate-red', name: 'Corporate Red', desc: 'コーポレートレッドと紺。製造・金融の経営ダッシュボード向け',
      data: {
        meta: { name: 'Corporate Red', palettePrefix: 'Corp', policy: 'ブランドの赤は主役と強調に限定し、比較は紺とグレーで行う。' },
        colors: {
          structure: { bg: '#F7F6F6', surface: '#FFFFFF', surfaceMuted: '#ECEAEA', line: '#E4E1E1', heading: '#1E1A1A', body: '#5A5252', muted: '#9A9090', headerBg: '#1E1A1A' },
          brand: { primary: '#C8102E' },
          semantic: { success: '#2E8B57', warning: '#E5A000', error: '#7A1E2E' },
          categorical: [{ hex: '#C8102E', name: '赤' }, { hex: '#1F5A9E', name: '紺' }, { hex: '#E5A000', name: '黄' }, { hex: '#7A3F93', name: '紫' }, { hex: '#2E8B57', name: '緑' }],
          sequential: { mode: 'auto', base: '#1F5A9E', steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#1F5A9E', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'pastel-soft', name: 'Pastel Soft', desc: '明るいパステル調。社内向け・ライトな KPI ボード向け',
      data: {
        meta: { name: 'Pastel Soft', palettePrefix: 'Pastel', policy: '明るく柔らかい配色。彩度を抑え、文字は濃いネイビーで締める。' },
        colors: {
          structure: { bg: '#FAFAFC', surface: '#FFFFFF', surfaceMuted: '#EEF0F5', line: '#E6E8EF', heading: '#2F3542', body: '#5B6373', muted: '#9AA3B2', headerBg: '#3D4B6B' },
          brand: { primary: '#3D6FD4' },
          semantic: { success: '#2E8F66', warning: '#E0A32B', error: '#D14F4C' },
          categorical: [{ hex: '#3D6FD4', name: '青' }, { hex: '#F28F7B', name: 'サーモン' }, { hex: '#9C86E0', name: 'ラベンダー' }, { hex: '#58B89C', name: 'ミント' }, { hex: '#E0A32B', name: '黄' }],
          sequential: { mode: 'auto', base: null, steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 7, negPole: '#F28F7B', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'high-contrast', name: 'High Contrast', desc: '白地に濃い色だけ。アクセシビリティ最優先、公共・行政向け',
      data: {
        meta: { name: 'High Contrast', palettePrefix: 'HC', policy: 'すべての文字とマークが白地で 4.5:1 以上になる濃い色だけを使う。' },
        colors: {
          structure: { bg: '#FFFFFF', surface: '#FFFFFF', surfaceMuted: '#EDEDED', line: '#BFBFBF', heading: '#000000', body: '#222222', muted: '#595959', headerBg: '#000000' },
          brand: { primary: '#1A4FB5' },
          semantic: { success: '#006B3F', warning: '#B35C00', error: '#B00020' },
          categorical: [{ hex: '#1A4FB5', name: '青' }, { hex: '#B00020', name: '赤' }, { hex: '#006B3F', name: '緑' }, { hex: '#6B3AA8', name: '紫' }, { hex: '#8A5A00', name: '茶' }],
          sequential: { mode: 'auto', base: null, steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 7, negPole: '#B00020', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'amber-gold', name: 'Amber Gold', desc: '琥珀色の主役に濃紺の対比。エネルギー・商社・プレミアム向け',
      data: {
        meta: { name: 'Amber Gold', palettePrefix: 'Amber', policy: '琥珀色を主役に、文字と対比は濃紺で締める。黄は面で使い、細い線には使わない。' },
        colors: {
          structure: { bg: '#FAF8F3', surface: '#FFFFFF', surfaceMuted: '#F0EBE0', line: '#E8E1D3', heading: '#1F2430', body: '#55594F', muted: '#968F80', headerBg: '#1F2430' },
          brand: { primary: '#96700C' },
          semantic: { success: '#3C8C5A', warning: '#D9731C', error: '#C0392B' },
          categorical: [{ hex: '#96700C', name: '琥珀' }, { hex: '#1F5A9E', name: '紺' }, { hex: '#C0392B', name: '赤' }, { hex: '#6D4C9F', name: '紫' }, { hex: '#3C8C5A', name: '緑' }],
          sequential: { mode: 'auto', base: null, steps: 7, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#1F5A9E', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
    {
      id: 'magenta-rose', name: 'Magenta Rose', desc: 'マゼンタの主役にティールの対比。美容・ファッション・会員分析向け',
      data: {
        meta: { name: 'Magenta Rose', palettePrefix: 'Rose', policy: 'マゼンタを主役に、対比はティール。背景はわずかに赤みのあるグレー。' },
        colors: {
          structure: { bg: '#FAF6F8', surface: '#FFFFFF', surfaceMuted: '#F0E6EB', line: '#EADEE4', heading: '#2C1F27', body: '#5F4F58', muted: '#9C8C94', headerBg: '#2C1F27' },
          brand: { primary: '#C2185B' },
          semantic: { success: '#2E8B6F', warning: '#D9931C', error: '#B3261E' },
          categorical: [{ hex: '#C2185B', name: 'マゼンタ' }, { hex: '#1877A6', name: '青緑' }, { hex: '#D9931C', name: '黄' }, { hex: '#5B4DB5', name: '紫' }, { hex: '#22906B', name: '緑' }],
          sequential: { mode: 'auto', base: null, steps: 8, colors: [] },
          diverging: { mode: 'auto', steps: 9, negPole: '#1877A6', posPole: null, mid: null, colors: [] },
          scale: SCALE_DEFAULT,
        },
      },
    },
  ];

  // 色相ベースの分類（選択肢をグループ表示するため）
  const HUE_ORDER = ['青系', 'シアン・ティール系', '緑系', '黄・アンバー系', 'オレンジ・茶系', '赤系', 'ピンク・マゼンタ系', '紫系', '無彩色・高コントラスト', 'ダーク'];
  const HUE = {
    basic: '青系', 'neutral-blue': '青系', 'navy-classic': '青系', 'pl-finance': '青系', 'pastel-soft': '青系', 'rfm-vivid': '青系',
    'ocean-cyan': 'シアン・ティール系', 'teal-fresh': 'シアン・ティール系',
    'forest-green': '緑系',
    'amber-gold': '黄・アンバー系',
    'sunset-orange': 'オレンジ・茶系', 'warm-earth': 'オレンジ・茶系',
    'corporate-red': '赤系', 'monotone-red': '赤系', 'vivid-multi': '赤系',
    'magenta-rose': 'ピンク・マゼンタ系',
    plum: '紫系',
    'report-paper': '無彩色・高コントラスト', 'high-contrast': '無彩色・高コントラスト',
    'dark-board': 'ダーク',
  };
  list.forEach((p) => { p.hue = HUE[p.id] || 'その他'; });

  DSB.presets = {
    list,
    base,
    hueOrder: HUE_ORDER,
    byId: (id) => list.find((p) => p.id === id) || null,
    // [{ hue, items }] の順序つき配列
    groups: () => HUE_ORDER.concat(['その他']).map((hue) => ({ hue, items: list.filter((p) => p.hue === hue) })).filter((g) => g.items.length),
  };
})();
