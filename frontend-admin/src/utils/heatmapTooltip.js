import { STATUS_COLORS, STATUS_LABELS, activityPct } from "../constants/mapConfig";

export const escapeHtml = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function heatmapTooltipHtml(displayName, stats, tier) {
    if (!stats) {
        return (
            `<div style="font-family:Segoe UI,sans-serif;min-width:130px">` +
            `<div style="font-weight:700;font-size:13px">${escapeHtml(displayName)}</div>` +
            `<div style="font-size:12px;color:#94a3b8">No applications yet</div></div>`
        );
    }
    const pct = activityPct(stats);
    const tierKey = tier || "low";
    return (
        `<div style="font-family:Segoe UI,sans-serif;min-width:150px">` +
        `<div style="font-weight:700;font-size:13px;margin-bottom:4px">${escapeHtml(displayName)}</div>` +
        `<div style="font-size:12px">Applications: <b>${stats.total}</b></div>` +
        `<div style="font-size:12px">Assessed: <b>${stats.assessed || 0}</b></div>` +
        `<div style="font-size:12px">Run/Scale: <b>${stats.high || 0}</b></div>` +
        `<div style="font-size:12px;margin-top:2px">Activity: <b>${pct.toFixed(0)}%</b></div>` +
        `<div style="font-size:12px">Tier: ` +
        `<span style="color:${STATUS_COLORS[tierKey]};font-weight:700">${STATUS_LABELS[tierKey]}</span></div>` +
        `</div>`
    );
}
