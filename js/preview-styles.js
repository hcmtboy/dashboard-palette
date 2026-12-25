// ダッシュボードプレビューの CSS（--ds-* 変数で描く）。書き出し HTML にも同じ文字列を内包する
window.DSB = window.DSB || {};
DSB.previewCss = `
.dash{position:relative;box-sizing:border-box;background:var(--ds-bg);color:var(--ds-body);font-family:var(--ds-font-family);font-size:var(--ds-fs-body);line-height:1.5;overflow:hidden}
.dash *{box-sizing:border-box}
.dash .tnum{font-variant-numeric:tabular-nums}
.dash-header{display:flex;align-items:center;height:var(--ds-band-header);background:var(--ds-header-bg);color:var(--ds-header-text);padding:0 var(--ds-outer);gap:14px}
.dash-logo{width:22px;height:22px;border-radius:5px;background:var(--ds-primary);flex:0 0 auto}
.dash-sep{width:1px;height:24px;background:var(--ds-header-text);opacity:.35}
.dash-title{font-size:16px;font-weight:700;white-space:nowrap}
.dash-desc{font-size:11px;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.dash-meta{margin-left:auto;font-size:11px;opacity:.72;text-align:right;line-height:1.4;white-space:nowrap}
.dash-control{display:flex;align-items:center;gap:8px;height:var(--ds-band-control);padding:0 var(--ds-outer);background:var(--ds-control-bg);border-bottom:1px solid var(--ds-line)}
.dash-btn{display:inline-flex;align-items:center;height:28px;padding:0 14px;border-radius:var(--ds-radius-element);background:var(--ds-surface-muted);color:var(--ds-heading);font-size:12px;font-weight:700;border:1px solid var(--ds-line)}
.dash-btn.on{background:var(--ds-primary);color:var(--ds-on-primary);border-color:var(--ds-primary)}
.dash-btn.disabled{color:var(--ds-disabled);background:var(--ds-surface);border-color:var(--ds-line)}
.dash-filter{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:1px solid var(--ds-line);border-radius:var(--ds-radius-element);background:var(--ds-surface);font-size:12px;color:var(--ds-body);margin-left:4px}
.dash-filter b{color:var(--ds-heading);font-weight:700;margin-left:6px}
.dash-link{margin-left:auto;font-size:12px;color:var(--ds-link);text-decoration:underline}
.dash-body{padding:var(--ds-outer);display:flex;flex-direction:column;gap:var(--ds-gap)}
.dash-row{display:grid;gap:var(--ds-gap);grid-template-columns:1fr}
.dash-row.kpis{grid-template-columns:repeat(4,1fr)}
.dash-row.three{grid-template-columns:repeat(3,1fr)}
.dash.cols2 .dash-body,.dash.cols1 .dash-body{display:grid;gap:var(--ds-gap);grid-template-columns:repeat(2,minmax(0,1fr))}
.dash.cols1 .dash-body{grid-template-columns:minmax(0,1fr)}
.dash.cols2 .dash-row.three,.dash.cols1 .dash-row.three{display:contents}
.dash.cols2 .dash-row:not(.three),.dash.cols1 .dash-row:not(.three){grid-column:1/-1}
.dash.cols2 .dash-row.three:nth-child(4)>.dash-card:last-child{grid-column:1/-1}
.dash.cols1 .dash-row.kpis{grid-template-columns:repeat(2,1fr)}
.dash-card{background:var(--ds-surface);border:1px solid var(--ds-line);border-radius:var(--ds-radius-card);padding:16px 18px;min-width:0;box-shadow:var(--ds-shadow);display:flex;flex-direction:column}
.dash-card.span2{grid-column:span 2}
.card-head{display:flex;align-items:baseline;gap:10px;margin-bottom:10px;min-width:0}
.card-title{font-size:13px;font-weight:700;color:var(--ds-heading);white-space:nowrap}
.card-sub{font-size:11px;color:var(--ds-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.card-hint{margin-left:auto;flex:0 0 auto;width:14px;height:14px;border-radius:50%;border:1.5px solid var(--ds-muted);color:var(--ds-muted);font-size:9px;display:inline-flex;align-items:center;justify-content:center;font-weight:700}
.kpi-label{font-size:var(--ds-fs-kpi-label);color:var(--ds-muted);letter-spacing:.02em}
.kpi-value{font-size:var(--ds-fs-kpi-value);font-weight:700;color:var(--ds-heading);line-height:1.15;margin-top:4px}
.kpi-value .unit{font-size:14px;font-weight:700;margin-left:3px}
.kpi-delta{font-size:12px;margin-top:4px}
.kpi-delta .d{font-weight:700;padding:1px 6px;border-radius:var(--ds-radius-badge)}
.kpi-delta .d.pos{color:var(--ds-pos);background:var(--ds-pos-bg)}
.kpi-delta .d.neg{color:var(--ds-neg);background:var(--ds-neg-bg)}
.kpi-delta .vs{color:var(--ds-muted);margin-left:6px}
.kpi-spark{margin-top:8px;display:block;width:100%;height:28px}
.legend{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:11px;color:var(--ds-body);margin-top:8px;min-height:17px}
.legend-note{color:var(--ds-muted)}
.legend-item{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.legend .sw{width:10px;height:10px;border-radius:2px;display:inline-block}
.legend .ln{width:16px;height:0;border-top:2px solid;display:inline-block}
.legend .ln.dash{border-top-style:dashed}
.legend .ln.dot{border-top-style:dotted}
.chart{display:block;width:100%;height:auto}
.dash-table{width:100%;border-collapse:collapse;font-size:12px}
.dash-table th,.dash-table td{padding:6px 10px;border-bottom:1px solid var(--ds-line);text-align:left;white-space:nowrap}
.dash-table th.main{background:var(--ds-th-main);color:var(--ds-th-main-text);font-weight:700}
.dash-table th.sub{background:var(--ds-th-sub);color:var(--ds-heading);font-weight:700;font-size:11px}
.dash-table tr.group td{background:var(--ds-tr-group);color:var(--ds-heading);font-weight:700}
.dash-table tr.zebra td{background:var(--ds-tr-zebra)}
.dash-table tr.total td{background:var(--ds-tr-total);color:var(--ds-heading);font-weight:700;border-top:1px solid var(--ds-line-strong)}
.dash-table tr.selected td{background:var(--ds-tr-selected)}
.dash-table td.num{text-align:right;font-variant-numeric:tabular-nums}
.dash-table td.num.pos{color:var(--ds-pos)}
.dash-table td.num.neg{color:var(--ds-neg)}
.dash-table td.indent{padding-left:22px;color:var(--ds-body)}
.dash-table td.nodata{color:var(--ds-disabled)}
.dash-table td.why{font-weight:700;text-decoration:underline;text-underline-offset:3px}
.dash-table td.why.warning{color:var(--ds-warning-text)}
.dash-table td.why.error{color:var(--ds-error-text)}
.dash-table td.why.success{color:var(--ds-success-text)}
.status-cell{display:inline-flex;align-items:center;gap:8px}
.status-why{font-size:11px;color:var(--ds-muted);white-space:nowrap}
.table-note{margin:8px 0 0;font-size:11px;color:var(--ds-muted)}
.pill{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}
.pill::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.pill.success{color:var(--ds-success-text);background:var(--ds-success-bg)}
.pill.success::before{background:var(--ds-success)}
.pill.warning{color:var(--ds-warning-text);background:var(--ds-warning-bg)}
.pill.warning::before{background:var(--ds-warning)}
.pill.error{color:var(--ds-error-text);background:var(--ds-error-bg)}
.pill.error::before{background:var(--ds-error)}
.pill.neutral{color:var(--ds-body);background:var(--ds-surface-muted)}
.dash-footer{display:flex;align-items:center;justify-content:space-between;height:var(--ds-band-footer);padding:0 var(--ds-outer);background:var(--ds-surface);border-top:1px solid var(--ds-line);font-size:10px;color:var(--ds-muted)}
.scale-legend{display:flex;gap:6px;margin-top:6px}
.scale-legend div{flex:1;text-align:center;font-size:10px;color:var(--ds-body)}
.scale-legend i{display:block;height:10px;border-radius:2px;margin-bottom:3px}
.matrix{width:100%;border-collapse:separate;border-spacing:3px;font-size:11px;flex:1;table-layout:fixed}
.matrix th{font-weight:400;color:var(--ds-muted);padding:2px 4px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.matrix th.col{text-align:center}
.matrix td{text-align:center;padding:4px 2px;border-radius:3px;font-variant-numeric:tabular-nums;font-weight:700}
.tip{position:absolute;background:var(--ds-tooltip-bg);color:var(--ds-tooltip-text);font-size:11px;line-height:1.5;padding:7px 10px;border-radius:var(--ds-radius-element);box-shadow:0 2px 8px rgba(0,0,0,.18);white-space:nowrap;pointer-events:none}
.tip b{font-weight:700}
.tip .row{display:flex;justify-content:space-between;gap:14px}
.chart-wrap{position:relative}
`;
