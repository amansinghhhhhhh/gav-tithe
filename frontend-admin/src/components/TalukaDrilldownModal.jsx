import { useCallback, useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Marker, Pane, useMap } from "react-leaflet";
import { divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowRight, MapPin, X } from "lucide-react";
import C from "../constants/colors";
import { MAP_STYLE, STATUS_COLORS, STATUS_LABELS, activityPct } from "../constants/mapConfig";
import { escapeHtml, heatmapTooltipHtml } from "../utils/heatmapTooltip";
import { buildTalukaDrilldown } from "../utils/talukaDrilldown";
import { loadTalukaFeatures } from "../utils/talukaGeo";

function polygonCenter(ring) {
    const pts =
        ring.length > 1 &&
        ring[0][0] === ring[ring.length - 1][0] &&
        ring[0][1] === ring[ring.length - 1][1]
            ? ring.slice(0, -1)
            : ring;
    if (pts.length < 3) return null;
    let crossSum = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        const cross = x1 * y2 - x2 * y1;
        crossSum += cross;
        cx += (x1 + x2) * cross;
        cy += (y1 + y2) * cross;
    }
    if (Math.abs(crossSum) > 1e-12) {
        return { center: [cy / (3 * crossSum), cx / (3 * crossSum)], area: Math.abs(crossSum) };
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }
    return { center: [(minY + maxY) / 2, (minX + maxX) / 2], area: 0 };
}

function featureCenter(feature) {
    const geometry = feature?.geometry;
    if (!geometry) return null;
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates || [];
    let best = null;
    for (const polygon of polygons) {
        const res = polygonCenter(polygon?.[0] || []);
        if (res && (!best || res.area > best.area)) best = res;
    }
    return best?.center || null;
}

function featuresBounds(features) {
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    const walk = (c) => {
        if (typeof c[0] === "number") {
            if (c[0] < minLng) minLng = c[0];
            if (c[0] > maxLng) maxLng = c[0];
            if (c[1] < minLat) minLat = c[1];
            if (c[1] > maxLat) maxLat = c[1];
        } else if (Array.isArray(c)) {
            c.forEach(walk);
        }
    };
    for (const f of features) if (f?.geometry?.coordinates) walk(f.geometry.coordinates);
    if (!Number.isFinite(minLat)) return null;
    return [[minLat, minLng], [maxLat, maxLng]];
}

function FitTalukaBounds({ features }) {
    const map = useMap();
    useEffect(() => {
        const bounds = featuresBounds(features);
        if (!bounds) return undefined;
        map.fitBounds(bounds, { padding: [16, 16], animate: false });
        const t1 = setTimeout(() => map.invalidateSize(), 80);
        const t2 = setTimeout(() => {
            map.invalidateSize();
            map.fitBounds(bounds, { padding: [16, 16], animate: false });
        }, 280);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [features, map]);
    return null;
}

function talukaLabelIcon(key, label, total) {
    return divIcon({
        className: "taluka-label-anchor",
        html:
            `<div class="taluka-label" data-key="${escapeHtml(key)}" data-total="${Number(total) || 0}">` +
            `<span>${escapeHtml(label)}</span>` +
            (total > 0 ? `<b>${total}</b>` : "") +
            `</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
    });
}

function boxesOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function DeclutterTalukaLabels({ selectedKey, boundaryEntries }) {
    const map = useMap();

    useEffect(() => {
        let frame = 0;
        let timers = [];

        const apply = () => {
            const labels = Array.from(map.getContainer().querySelectorAll(".taluka-label"));
            const items = [];
            for (const label of labels) {
                const anchor = label.parentElement;
                if (!anchor) continue;
                anchor.style.visibility = "visible";
                const rect = label.getBoundingClientRect();
                if (!rect.width || !rect.height) continue;
                items.push({
                    anchor,
                    key: label.dataset.key || "",
                    total: Number(label.dataset.total) || 0,
                    rect,
                });
            }
            items.sort((a, b) => {
                const selectedDiff = (b.key === selectedKey) - (a.key === selectedKey);
                if (selectedDiff !== 0) return selectedDiff;
                return b.total - a.total;
            });
            const placed = [];
            for (const item of items) {
                const box = {
                    left: item.rect.left - 2,
                    right: item.rect.right + 2,
                    top: item.rect.top - 1,
                    bottom: item.rect.bottom + 1,
                };
                if (placed.some((other) => boxesOverlap(box, other))) {
                    item.anchor.style.visibility = "hidden";
                } else {
                    placed.push(box);
                }
            }
        };

        const schedule = () => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(apply);
        };

        schedule();
        timers = [window.setTimeout(schedule, 80), window.setTimeout(schedule, 320)];
        map.on("zoomend moveend resize", schedule);
        window.addEventListener("resize", schedule);
        return () => {
            window.cancelAnimationFrame(frame);
            timers.forEach((id) => window.clearTimeout(id));
            map.off("zoomend moveend resize", schedule);
            window.removeEventListener("resize", schedule);
        };
    }, [map, selectedKey, boundaryEntries]);

    return null;
}

function TalukaGeoMap({ features, boundaryEntries, entryByKey, selectedKey, onSelect }) {
    const [hoverKey, setHoverKey] = useState(null);

    const geoJsonData = useMemo(() => ({ type: "FeatureCollection", features }), [features]);

    const centers = useMemo(() => {
        const map = new Map();
        for (const f of features) {
            const name = f?.properties?.taluka;
            if (!name) continue;
            const center = featureCenter(f);
            if (center) map.set(name, center);
        }
        return map;
    }, [features]);

    const labelMarkers = useMemo(
        () =>
            boundaryEntries
                .map((entry) => {
                    const center = centers.get(entry.boundaryName);
                    if (!center) return null;
                    return (
                        <Marker
                            key={entry.key}
                            position={center}
                            icon={talukaLabelIcon(entry.key, entry.label, entry.stats?.total || 0)}
                            interactive={false}
                            keyboard={false}
                        />
                    );
                })
                .filter(Boolean),
        [boundaryEntries, centers]
    );

    const styleFor = useCallback(
        (feature) => {
            const key = `boundary:${feature.properties.taluka}`;
            const entry = entryByKey.get(key);
            const hasStats = (entry?.stats?.total || 0) > 0;
            const isSelected = selectedKey === key;
            const isHover = hoverKey === key;
            return {
                fillColor: hasStats ? STATUS_COLORS[entry.tier || "low"] : "#e2e8f0",
                fillOpacity: hasStats ? (isSelected ? 0.96 : 0.82) : 1,
                color: isSelected ? MAP_STYLE.selectedBorder : isHover ? "#64748b" : "#ffffff",
                weight: isSelected ? 2.6 : isHover ? 2 : 1,
                fillRule: "evenodd",
            };
        },
        [entryByKey, hoverKey, selectedKey]
    );

    const onEachFeature = useCallback(
        (feature, layer) => {
            const boundaryName = feature.properties.taluka;
            const key = `boundary:${boundaryName}`;
            const entry = entryByKey.get(key);
            layer.bindTooltip(heatmapTooltipHtml(entry?.label || boundaryName, entry?.stats || null, entry?.tier), {
                sticky: true,
                direction: "auto",
                opacity: 0.96,
            });
            layer.on({
                mouseover: () => setHoverKey(key),
                mouseout: () => setHoverKey((prev) => (prev === key ? null : prev)),
                click: () => onSelect(key),
            });
        },
        [entryByKey, onSelect]
    );

    return (
        <MapContainer
            center={[19.2, 75.7]}
            zoom={7}
            minZoom={5}
            scrollWheelZoom={false}
            zoomAnimation={false}
            className="taluka-map"
            style={{ height: "100%", width: "100%", background: "#f8fafc" }}
        >
            <FitTalukaBounds features={features} />
            <GeoJSON data={geoJsonData} style={styleFor} onEachFeature={onEachFeature} />
            <Pane name="talukaLabels" style={{ zIndex: 640 }}>
                {labelMarkers}
            </Pane>
            <DeclutterTalukaLabels selectedKey={selectedKey} boundaryEntries={boundaryEntries} />
        </MapContainer>
    );
}

function Metric({ label, value, color = C.navy, title }) {
    return (
        <div className="taluka-metric" title={title}>
            <div className="taluka-metric-value" style={{ color }}>
                {value}
            </div>
            <div className="taluka-metric-label">{label}</div>
        </div>
    );
}

export default function TalukaDrilldownModal({
    district,
    districtLabel,
    districtStats,
    talukaData = [],
    villageData = [],
    onClose,
    onApplyFilter,
}) {
    const [geoState, setGeoState] = useState({ status: "loading", features: [] });
    const [selectedKey, setSelectedKey] = useState("");

    useEffect(() => {
        let active = true;
        setGeoState({ status: "loading", features: [] });
        setSelectedKey("");
        loadTalukaFeatures(district)
            .then((collection) => {
                if (active) setGeoState({ status: "ready", features: collection.features || [] });
            })
            .catch(() => {
                if (active) setGeoState({ status: "error", features: [] });
            });
        return () => {
            active = false;
        };
    }, [district]);

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    const result = useMemo(
        () =>
            buildTalukaDrilldown({
                district,
                features: geoState.features,
                talukaRows: talukaData,
                villageRows: villageData,
            }),
        [district, geoState.features, talukaData, villageData]
    );

    const entryByKey = useMemo(() => {
        const map = new Map();
        for (const entry of result.boundaryEntries) map.set(entry.key, entry);
        for (const entry of result.fallbackEntries) map.set(entry.key, entry);
        return map;
    }, [result]);

    const selectedEntry = selectedKey ? entryByKey.get(selectedKey) || null : null;
    const selectedBoundary = selectedEntry?.boundaryName || null;

    const fallbackEntries = geoState.status === "loading" ? [] : result.fallbackEntries;
    const stats = selectedEntry?.stats;
    const applyFilterDistrict = districtStats?.apiDistricts?.[0] || null;

    return (
        <div
            className="taluka-modal-backdrop modal-fade"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                className="taluka-modal modal-rise"
                role="dialog"
                aria-modal="true"
                aria-labelledby="taluka-modal-title"
            >
                <div className="taluka-modal-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <span
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: 9,
                                background: "#eff6ff",
                                color: C.navy,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                            }}
                        >
                            <MapPin size={18} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                            <div id="taluka-modal-title" style={{ fontSize: 16, fontWeight: 800, color: C.navy }}>
                                {districtLabel}
                            </div>
                            <div style={{ fontSize: 11.5, color: C.textopa }}>
                                Taluka map · click a taluka to see registered villages
                            </div>
                        </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                        {onApplyFilter && districtStats && (
                            <button
                                type="button"
                                onClick={() => {
                                    onApplyFilter(applyFilterDistrict);
                                    onClose();
                                }}
                                style={{
                                    padding: "7px 12px",
                                    background: C.navy,
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 8,
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 5,
                                }}
                            >
                                Apply Filter <ArrowRight size={13} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close taluka map"
                            style={{
                                width: 32,
                                height: 32,
                                border: "1px solid #e5e7eb",
                                background: "#fff",
                                borderRadius: 8,
                                color: C.textopa,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <X size={17} />
                        </button>
                    </div>
                </div>

                <div className="taluka-modal-body">
                    <div className="taluka-map-wrap">
                        {geoState.status === "ready" ? (
                            <>
                                <TalukaGeoMap
                                    features={geoState.features}
                                    boundaryEntries={result.boundaryEntries}
                                    entryByKey={entryByKey}
                                    selectedKey={selectedKey}
                                    onSelect={setSelectedKey}
                                />
                                <div className="taluka-legend">
                                    {[
                                        ["High", STATUS_COLORS.high],
                                        ["Medium", STATUS_COLORS.medium],
                                        ["Low", STATUS_COLORS.low],
                                        ["No registrations", "#e2e8f0"],
                                    ].map(([label, color]) => (
                                        <span key={label} className="taluka-legend-item">
                                            <i style={{ background: color, border: color === "#e2e8f0" ? "1px solid #cbd5e1" : "none" }} />
                                            {label}
                                        </span>
                                    ))}
                                </div>
                            </>
                        ) : geoState.status === "error" ? (
                            <div className="taluka-map-state" style={{ color: "#dc2626" }}>
                                Failed to load taluka map. Pick a taluka from the list.
                            </div>
                        ) : (
                            <div className="taluka-map-state" style={{ color: C.textopa }}>
                                Loading taluka map…
                            </div>
                        )}
                    </div>

                    <div className="taluka-panel">
                        <div className="taluka-panel-summary">
                            <Metric label="Applications" value={districtStats?.total || 0} />
                            <Metric label="Assessed" value={districtStats?.assessed || 0} color="#16a34a" />
                            <Metric label="Talukas" value={result.registeredTalukas} title="Registered talukas" />
                            <Metric
                                label="Villages"
                                value={result.registeredVillages}
                                title="Registered villages (excludes Other/unlisted)"
                            />
                        </div>
                        {result.otherVillages > 0 && (
                            <div className="taluka-summary-note">
                                Village count excludes Other / unlisted ({result.otherVillages} registrations).
                            </div>
                        )}

                        <div className="taluka-panel-body">
                            {selectedEntry ? (
                                <>
                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "flex-start",
                                            justifyContent: "space-between",
                                            gap: 10,
                                        }}
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontSize: 15.5, fontWeight: 800, color: C.navy }}>
                                                {selectedEntry.label}
                                            </div>
                                            <div style={{ fontSize: 11, color: C.textopa, marginTop: 1 }}>
                                                {selectedEntry.hasBoundary
                                                    ? "Taluka"
                                                    : "Registered taluka (not shown on boundary map)"}
                                            </div>
                                        </div>
                                        {selectedEntry.tier && (
                                            <span
                                                style={{
                                                    flexShrink: 0,
                                                    background:
                                                        selectedEntry.tier === "high"
                                                            ? "#fff7ed"
                                                            : selectedEntry.tier === "medium"
                                                              ? "#dcfce7"
                                                              : "#eff6ff",
                                                    color: STATUS_COLORS[selectedEntry.tier],
                                                    fontSize: 10.5,
                                                    fontWeight: 700,
                                                    padding: "3px 9px",
                                                    borderRadius: 20,
                                                    whiteSpace: "nowrap",
                                                }}
                                            >
                                                {STATUS_LABELS[selectedEntry.tier]}
                                            </span>
                                        )}
                                    </div>

                                    {stats ? (
                                        <div className="taluka-detail-stats">
                                            <Metric label="Applications" value={stats.total || 0} />
                                            <Metric label="Assessed" value={stats.assessed || 0} color="#16a34a" />
                                            <Metric label="Run/Scale" value={stats.high || 0} color="#F97316" />
                                            <Metric label="Activity" value={`${activityPct(stats).toFixed(0)}%`} />
                                        </div>
                                    ) : (
                                        <div style={{ fontSize: 12, color: C.textopa, marginTop: 10 }}>
                                            No applications yet in this taluka.
                                        </div>
                                    )}

                                    <div className="taluka-village-head">
                                        <span>Registered villages</span>
                                        <span>
                                            <b>{selectedEntry.villages.length}</b>{" "}
                                            {selectedEntry.villages.length === 1 ? "village" : "villages"}
                                        </span>
                                    </div>

                                    {selectedEntry.villages.length > 0 ? (
                                        <div className="taluka-village-list">
                                            {selectedEntry.villages.map((village, index) => (
                                                <div key={`${village.name}-${index}`} className="taluka-village-row">
                                                    <span>{village.name}</span>
                                                    <b>{village.total}</b>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="taluka-empty-note">No registered villages yet.</div>
                                    )}

                                    {selectedEntry.otherTotal > 0 && (
                                        <div className="taluka-other-note">
                                            Other / unlisted: <b>{selectedEntry.otherTotal}</b>{" "}
                                            {selectedEntry.otherTotal === 1 ? "registration" : "registrations"}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="taluka-hint">
                                    Click a taluka on the map to see how many villages are registered and their
                                    registration counts.
                                </div>
                            )}

                            {fallbackEntries.length > 0 && (
                                <div className="taluka-fallback">
                                    <div className="taluka-fallback-title">
                                        Other registered talukas
                                        <span>not on boundary map</span>
                                    </div>
                                    <div className="taluka-fallback-list">
                                        {fallbackEntries.map((entry) => {
                                            const active = selectedKey === entry.key;
                                            return (
                                                <button
                                                    key={entry.key}
                                                    type="button"
                                                    onClick={() => setSelectedKey(entry.key)}
                                                    className={active ? "taluka-fallback-chip active" : "taluka-fallback-chip"}
                                                >
                                                    {entry.label} <b>{entry.stats?.total || 0}</b>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
