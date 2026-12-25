// デザインシステム文書（HTML 書き出し・ドキュメントタブ）の CSS。--ds-* 変数で文書自体もその配色で描く
window.DSB = window.DSB || {};
DSB.docCss = `
.dsdoc{box-sizing:border-box;background:var(--ds-bg);color:var(--ds-body);font-family:var(--ds-font-family);font-size:14px;line-height:1.7;padding:40px 32px 64px}
.dsdoc *{box-sizing:border-box}
.dsdoc .wrap{max-width:1040px;margin:0 auto}
.dsdoc .hero{position:relative;overflow:hidden;background:var(--ds-surface);border:1px solid var(--ds-line);border-radius:14px;padding:36px 40px 30px;margin-bottom:28px}
.dsdoc .hero-eyebrow{display:flex;align-items:center;gap:10px;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--ds-muted);margin-bottom:14px}
.dsdoc .hero-eyebrow span{letter-spacing:.04em;text-transform:none;font-weight:600;padding-left:10px;border-left:1px solid var(--ds-line)}
.dsdoc .hero h1{font-size:34px;line-height:1.25;font-weight:700;letter-spacing:.01em;color:var(--ds-heading);margin:0}
.dsdoc .hero-lead{margin:12px 0 0;max-width:46em;font-size:15px;line-height:1.75;color:var(--ds-body)}
.dsdoc .hero-meta{display:flex;flex-wrap:wrap;gap:10px 36px;margin:26px 0 0;padding-top:18px;border-top:1px solid var(--ds-line)}
.dsdoc .hero-meta div{min-width:0}
.dsdoc .hero-meta dt{font-size:10px;font-weight:700;letter-spacing:.08em;color:var(--ds-muted);margin:0 0 2px}
.dsdoc .hero-meta dd{margin:0;font-size:13px;color:var(--ds-heading);font-variant-numeric:tabular-nums}
.dsdoc .hero-band{position:absolute;left:0;right:0;bottom:0;display:flex;height:6px}
.dsdoc .hero-band i{flex:1}
.dsdoc section{margin-bottom:28px}
.dsdoc h2{font-size:12px;letter-spacing:.12em;color:var(--ds-muted);font-weight:700;border-left:3px solid var(--ds-primary);padding-left:10px;margin:0 0 16px;text-transform:uppercase}
.dsdoc h3{font-size:13px;font-weight:700;color:var(--ds-heading);margin:22px 0 8px}
.dsdoc h3:first-child{margin-top:0}
.dsdoc .card{background:var(--ds-surface);border:1px solid var(--ds-line);border-radius:10px;padding:22px 24px}
.dsdoc .card + .card{margin-top:16px}
.dsdoc p{margin:0 0 10px}
.dsdoc .note{font-size:12px;color:var(--ds-muted);margin:8px 0 0}
.dsdoc .sw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.dsdoc .sw{border:1px solid var(--ds-line);border-radius:8px;overflow:hidden;background:var(--ds-surface)}
.dsdoc .sw .chip{height:64px;border-bottom:1px solid var(--ds-line)}
.dsdoc .sw .m{padding:8px 10px;font-size:11px;color:var(--ds-muted)}
.dsdoc .sw .m b{display:block;font-size:12px;color:var(--ds-heading)}
.dsdoc .sw .m code{display:block;font-family:ui-monospace,Consolas,monospace;font-size:11px;color:var(--ds-body);margin:2px 0}
.dsdoc .sw .m .auto{display:inline-block;font-size:10px;padding:0 5px;border-radius:3px;background:var(--ds-surface-muted);color:var(--ds-body);margin-top:3px}
.dsdoc .seq{display:flex;height:36px;border-radius:6px;overflow:hidden;border:1px solid var(--ds-line)}
.dsdoc .seq div{flex:1}
.dsdoc .seqcodes{display:flex;margin-top:5px}
.dsdoc .seqcodes span{flex:1;text-align:center;font-family:ui-monospace,Consolas,monospace;font-size:10px;color:var(--ds-muted)}
.dsdoc .steps{display:flex;gap:10px;flex-wrap:wrap}
.dsdoc .steps div{text-align:center;font-size:11px;color:var(--ds-muted)}
.dsdoc .steps i{display:block;width:64px;height:36px;border-radius:6px;margin-bottom:4px;border:1px solid var(--ds-line)}
.dsdoc .steps code{font-size:10px;font-family:ui-monospace,Consolas,monospace;color:var(--ds-body)}
.dsdoc .tbl{border-collapse:collapse;width:100%;font-size:12px}
.dsdoc .tbl th,.dsdoc .tbl td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--ds-line);vertical-align:top}
.dsdoc .tbl th{color:var(--ds-muted);font-weight:700;font-size:11px;white-space:nowrap}
.dsdoc .tbl code{font-family:ui-monospace,Consolas,monospace;font-size:11px;background:var(--ds-surface-muted);padding:1px 5px;border-radius:3px;color:var(--ds-heading)}
.dsdoc .tbl .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.dsdoc .chipi{display:inline-block;width:14px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.08);vertical-align:-2px;margin-right:6px}
.dsdoc .minisw{display:inline-flex;gap:3px;flex-wrap:wrap;vertical-align:middle;margin-right:6px}
.dsdoc .minisw i{width:16px;height:16px;border-radius:3px;border:1px solid rgba(0,0,0,.06);display:inline-block}
.dsdoc .princ{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.dsdoc .princ div{padding:16px 18px;border:1px solid var(--ds-line);border-radius:10px;background:var(--ds-surface);font-size:13px;color:var(--ds-body)}
.dsdoc .princ b{display:block;color:var(--ds-heading);margin-bottom:4px;font-size:13px}
.dsdoc .dodont{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.dsdoc .dodont ul{margin:0;padding-left:18px;font-size:13px}
.dsdoc .dodont li{margin:4px 0}
.dsdoc .dodont .do h3{color:var(--ds-success)}
.dsdoc .dodont .dont h3{color:var(--ds-error)}
.dsdoc .judge{display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:700;margin-left:6px}
.dsdoc .judge.pass{background:var(--ds-success-bg);color:var(--ds-success-text)}
.dsdoc .judge.warn{background:var(--ds-warning-bg);color:var(--ds-warning-text)}
.dsdoc .judge.fail{background:var(--ds-error-bg);color:var(--ds-error-text)}
.dsdoc .chk-group{border:1px solid var(--ds-line);border-radius:8px;margin:0 0 10px;background:var(--ds-surface)}
.dsdoc .chk-group>summary{cursor:pointer;display:flex;align-items:center;gap:6px;padding:10px 14px;font-size:13px;font-weight:700;color:var(--ds-heading)}
.dsdoc .chk-group[open]>summary{border-bottom:1px solid var(--ds-line)}
.dsdoc .chk-group>.chk-where,.dsdoc .chk-group>div{margin:8px 14px}
.dsdoc .chk-no{display:inline-block;min-width:22px;padding:0 5px;border-radius:4px;background:var(--ds-surface-muted);color:var(--ds-muted);font-size:11px;text-align:center;margin-right:2px}
.dsdoc .chk-where{font-size:11px}
.dsdoc .chk-tbl td:first-child{min-width:13em}
.dsdoc .chk-why{line-height:1.6;color:var(--ds-body)}
.dsdoc .chk-detail{margin-top:3px;font-size:11px;color:var(--ds-muted)}
.dsdoc .chk-row.warn td:first-child{box-shadow:inset 3px 0 0 var(--ds-warning)}
.dsdoc .chk-row.fail td:first-child{box-shadow:inset 3px 0 0 var(--ds-error)}
.dsdoc .chk-tbl td:nth-child(2),.dsdoc .chk-tbl td:nth-child(3){white-space:nowrap}
.dsdoc .chk-tbl td:nth-child(4),.dsdoc .chk-tbl td:nth-child(5){min-width:180px}
.dsdoc .cmatrix td.c{text-align:center;font-variant-numeric:tabular-nums;font-size:11px}
.dsdoc .dash-wrap{border:1px solid var(--ds-line);border-radius:10px;overflow:hidden;background:var(--ds-bg)}
.dsdoc .type-row{display:flex;align-items:baseline;gap:18px;padding:10px 0;border-bottom:1px solid var(--ds-line)}
.dsdoc .type-row:last-child{border-bottom:0}
.dsdoc .type-row .lbl{width:150px;font-size:11px;color:var(--ds-muted);flex-shrink:0}
.dsdoc .foot{margin-top:40px;text-align:center;font-size:11px;color:var(--ds-muted)}
.dsdoc .keycolors{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}
.dsdoc .kc{display:grid;grid-template-columns:44px 1fr;column-gap:10px;align-items:center;font-size:11px;color:var(--ds-muted)}
.dsdoc .kc i{grid-row:span 3;width:44px;height:44px;border-radius:8px;border:1px solid rgba(0,0,0,.08)}
.dsdoc .kc b{font-size:12px;color:var(--ds-heading)}
.dsdoc .kc code{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:var(--ds-body)}
.dsdoc .gist{margin:16px 0 0;padding-left:18px;font-size:13px}
.dsdoc .gist li{margin:4px 0}
.dsdoc .toc{margin-top:16px;padding-top:14px;border-top:1px solid var(--ds-line)}
.dsdoc .toc ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12px}
.dsdoc .toc li span{display:inline-block;min-width:22px;margin-right:4px;color:var(--ds-muted);font-weight:700}
.dsdoc .tbl.all td:nth-child(1),.dsdoc .tbl.all td:nth-child(2),.dsdoc .tbl.all td:nth-child(3){white-space:nowrap}
.dsdoc .tbl.all tr.grp td{border-top:1px solid var(--ds-line-strong,var(--ds-line))}
.dsdoc .tbl.all td:nth-child(1){font-weight:700;color:var(--ds-heading)}
.dsdoc .tbl.tps td:nth-child(1),.dsdoc .tbl.tps td:nth-child(2){white-space:nowrap}
.dsdoc .chk-sum td:first-child{min-width:12em}
.dsdoc .chk-sum td:nth-child(2){white-space:nowrap}
.dsdoc .chk-sum td:nth-child(4){min-width:14em}
.dsdoc .chk-sum .chk-why+.chk-why{margin-top:4px}
.dsdoc .tbl .en{font-size:10px;color:var(--ds-muted)}
.dsdoc .sg{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:12px}
.dsdoc .sg-k{font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:var(--ds-surface-muted,rgba(0,0,0,.06));letter-spacing:.04em}
.dsdoc .sg-name{font-weight:700}
.dsdoc .sg-chip{display:inline-block;width:16px;height:16px;border-radius:4px;border:1px solid rgba(0,0,0,.12)}
.dsdoc .sg-arrow{opacity:.6}
.dsdoc .sg code{font-family:ui-monospace,Consolas,monospace;font-size:11px}
.dsdoc .sg-list{display:flex;flex-wrap:wrap;gap:8px 18px}
.dsdoc .chk-row:has(+ .sg-row) td{border-bottom:0}
.dsdoc .sg-row td{padding-top:0;padding-bottom:12px}
.dsdoc .sg-row.fail td:first-child{box-shadow:inset 3px 0 0 var(--ds-error)}
.dsdoc .sg-row .sg{padding:5px 10px;border-radius:8px;background:var(--ds-surface-muted)}
.dsdoc .sg-apply{font:inherit;font-size:11px;font-weight:700;padding:2px 10px;border-radius:6px;border:1px solid var(--ds-line);background:var(--ds-surface);color:var(--ds-heading);cursor:pointer}
.dsdoc .sg-apply:hover{border-color:var(--ds-primary)}
@media (max-width:720px){.dsdoc .keycolors{grid-template-columns:repeat(2,1fr)}.dsdoc{padding:24px 16px 48px}.dsdoc .princ,.dsdoc .dodont{grid-template-columns:1fr}.dsdoc .hero{padding:26px 22px 24px}.dsdoc .hero h1{font-size:26px}}
`;
