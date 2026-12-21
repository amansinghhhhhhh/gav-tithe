// ── Maharashtra map tuning — SAB kuch ek jagah ──

export const STATUS_COLORS = {
    high: "#F97316", // High registrations — orange
    medium: "#16a34a", // Medium registrations — green
    low: "#3b82f6", // Low registrations — blue
};

export const STATUS_LABELS = {
    high: "High registrations",
    medium: "Medium registrations",
    low: "Low registrations",
};

export const MAP_STYLE = {
    districtFill: "#ffffff",
    districtBorder: "#d1d5db",
    hoverFill: "#f1f5f9",
    hoverBorder: "#94a3b8",
    selectedFill: "#dbeafe",
    selectedBorder: "#142952",
    markerStroke: "#ffffff",
};

// API district name → GeoJSON district name (jo geojson me alag naam se hai)
export const DISTRICT_MAPPING = {
    "Mumbai City": "Mumbai",
    SANGLI: "Sangli",
};

export function toGeoDistrict(name) {
    return DISTRICT_MAPPING[name] || name;
}

export function activityPct(d) {
    if (!d || !d.total) return 0;
    return ((d.high + d.medium) / d.total) * 100;
}

// Rank-based thirds: highest registrations → high, middle → medium, lowest → low.
// Ties get the same tier. Returns Map<geoDistrict, tier>.
export function assignTiers(statsByGeo) {
    const entries = [...statsByGeo.entries()].filter(([, s]) => s.total > 0);
    const totals = entries.map(([, s]) => s.total).sort((a, b) => b - a);
    const n = totals.length;
    const tiers = new Map();
    if (!n) return tiers;
    const highCut = totals[Math.ceil(n / 3) - 1];
    const medCut = totals[Math.ceil((2 * n) / 3) - 1];
    for (const [geo, s] of entries) {
        tiers.set(geo, s.total >= highCut ? "high" : s.total >= medCut ? "medium" : "low");
    }
    return tiers;
}

// Circle marker radius (px) — sqrt scale: count badhne pe size dheere-dheere badhe
export function markerRadius(total, maxTotal) {
    if (!total) return 4;
    return 5 + Math.sqrt(total / (maxTotal || 1)) * 10;
}
