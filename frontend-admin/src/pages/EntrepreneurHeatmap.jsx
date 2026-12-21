import { useEffect, useState, useMemo, useRef } from "react";
import { getEntrepreneurHeatmap, getPublicEntrepreneurHeatmap } from "../services/api";
import MaharashtraMap from "../components/MaharashtraMap";
import C from "../constants/colors";
import { override } from "../constants/placeRename";
import { Map as MapIcon, X } from "lucide-react";

const renameDist = (s) => override("district", "en", s) || s;
const renameTaluka = (s) => override("taluka", "en", s) || s;

const selectStyle = {
    padding: "10px 14px",
    borderRadius: 8,
    border: "1.5px solid #d1d5db",
    fontSize: 14,
    fontWeight: 600,
    color: C.navy,
    background: "#fff",
    cursor: "pointer",
    minWidth: 160,
};

export default function EntrepreneurHeatmap({ embedded = false }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selDist, setSelDist] = useState("");
    const [selTaluka, setSelTaluka] = useState("");
    const [selVillage, setSelVillage] = useState("");
    const embedRef = useRef(null);

    useEffect(() => {
        const fetcher = embedded ? getPublicEntrepreneurHeatmap : getEntrepreneurHeatmap;
        setLoading(true);
        fetcher()
            .then((res) => {
                if (res.success) setData(res);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, [embedded]);

    // Embedded mode: iframe parent ko content height bhejo (auto-resize)
    useEffect(() => {
        if (!embedded || loading || !data) return;
        const el = embedRef.current;
        if (!el || window.parent === window) return;
        const send = () => {
            const height = Math.ceil(el.getBoundingClientRect().height);
            if (height > 0) window.parent.postMessage({ type: "gu-heatmap-height", height }, "*");
        };
        send();
        const ro = new ResizeObserver(send);
        ro.observe(el);
        window.addEventListener("resize", send);
        return () => {
            ro.disconnect();
            window.removeEventListener("resize", send);
        };
    }, [embedded, loading, data]);

    // Cascade: district → taluka options (with registration count)
    const talukaOptions = useMemo(() => {
        if (!selDist || !data) return [];
        const map = new Map();
        data.byTaluka.forEach((t) => {
            if (t.district !== selDist) return;
            map.set(t.taluka, (map.get(t.taluka) || 0) + t.total);
        });
        return [...map.entries()]
            .map(([name, total]) => ({ name, total }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [selDist, data]);

    // Cascade: district + taluka → village options (with registration count)
    const villageOptions = useMemo(() => {
        if (!selDist || !selTaluka || !data) return [];
        const map = new Map();
        data.byVillage.forEach((v) => {
            if (v.district !== selDist || v.taluka !== selTaluka) return;
            map.set(v.village, (map.get(v.village) || 0) + v.total);
        });
        return [...map.entries()]
            .map(([name, total]) => ({ name, total }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [selDist, selTaluka, data]);

    // District-wise counts honoring active filters (aggregated rows se — users array ki zaroorat nahi)
    const filteredByDistrict = useMemo(() => {
        if (!data) return [];
        let rows;
        if (selVillage) {
            rows = (data.byVillage || []).filter(
                (v) => v.district === selDist && v.taluka === selTaluka && v.village === selVillage
            );
        } else if (selTaluka) {
            rows = (data.byTaluka || []).filter(
                (t) => t.district === selDist && t.taluka === selTaluka
            );
        } else if (selDist) {
            rows = (data.byDistrict || []).filter((d) => d.district === selDist);
        } else {
            rows = data.byDistrict || [];
        }
        const map = new Map();
        for (const r of rows) {
            if (!r.district) continue;
            const prev = map.get(r.district) || {
                district: r.district,
                total: 0,
                assessed: 0,
                t1: 0,
                t2: 0,
                t3: 0,
                t4: 0,
                na: 0,
                high: 0,
                medium: 0,
                low: 0,
            };
            prev.total += r.total || 0;
            prev.assessed += r.assessed || 0;
            prev.t1 += r.t1 || 0;
            prev.t2 += r.t2 || 0;
            prev.t3 += r.t3 || 0;
            prev.t4 += r.t4 || 0;
            prev.na += r.na || 0;
            prev.high += r.high || 0;
            prev.medium += r.medium || 0;
            prev.low += r.low || 0;
            map.set(r.district, prev);
        }
        return [...map.values()].sort((a, b) => b.total - a.total);
    }, [data, selDist, selTaluka, selVillage]);

    const clearFilters = () => {
        setSelDist("");
        setSelTaluka("");
        setSelVillage("");
    };

    if (loading) {
        return (
            <div
                style={{
                    padding: embedded ? "24px 16px" : "60px 24px",
                    textAlign: "center",
                    color: C.textopa,
                    background: embedded ? C.light : "transparent",
                }}
            >
                Loading heatmap...
            </div>
        );
    }

    if (!data) {
        return (
            <div
                style={{
                    padding: embedded ? "24px 16px" : "60px 24px",
                    textAlign: "center",
                    color: "#dc2626",
                    background: embedded ? C.light : "transparent",
                }}
            >
                Failed to load heatmap data.
            </div>
        );
    }

    const { summary } = data;

    return (
        <div
            ref={embedRef}
            style={{
                padding: embedded ? "16px 14px" : "28px 24px",
                maxWidth: 1400,
                margin: "0 auto",
                background: embedded ? C.light : "transparent",
            }}
        >
            <h2
                style={{
                    color: C.navy,
                    fontWeight: 800,
                    marginBottom: embedded ? 16 : 24,
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    fontSize: embedded ? 20 : undefined,
                }}
            >
                <MapIcon size={22} /> Entrepreneur Heatmap
            </h2>

            {/* ── Summary Cards ── */}
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
                {[
                    { label: "Total Registrations", value: summary.total, color: C.navy },
                    { label: "Assessed", value: summary.assessed, color: "#16a34a" },
                    { label: "Track 1 · Spark", value: summary.t1, color: "#3b82f6" },
                    { label: "Track 2 · Start", value: summary.t2, color: "#F97316" },
                    { label: "Track 3 · Run", value: summary.t3, color: "#7c3aed" },
                    { label: "Track 4 · Scale", value: summary.t4, color: "#0f766e" },
                ].map((c) => (
                    <div
                        key={c.label}
                        style={{
                            background: C.white,
                            borderRadius: 12,
                            padding: "18px 24px",
                            flex: "1 1 150px",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
                            borderTop: `4px solid ${c.color}`,
                        }}
                    >
                        <div style={{ fontSize: 28, fontWeight: 800, color: c.color }}>{c.value}</div>
                        <div style={{ fontSize: 13, color: C.textopa }}>{c.label}</div>
                    </div>
                ))}
            </div>

            {/* ── Filters (map se upar) ── */}
            <div
                style={{
                    background: C.white,
                    borderRadius: 12,
                    padding: "16px 20px",
                    marginBottom: 24,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                }}
            >
                <span style={{ fontSize: 13, fontWeight: 700, color: C.navy }}>Filters:</span>
                <select
                    style={selectStyle}
                    value={selDist}
                    onChange={(e) => { setSelDist(e.target.value); setSelTaluka(""); setSelVillage(""); }}
                >
                    <option value="">All Districts</option>
                    {data.byDistrict.map((d) => (
                        <option key={d.district} value={d.district}>{renameDist(d.district)} ({d.total})</option>
                    ))}
                </select>
                <select
                    style={{ ...selectStyle, opacity: selDist ? 1 : 0.5 }}
                    value={selTaluka}
                    disabled={!selDist}
                    onChange={(e) => { setSelTaluka(e.target.value); setSelVillage(""); }}
                >
                    <option value="">All Talukas</option>
                    {talukaOptions.map((t) => (
                        <option key={t.name} value={t.name}>{renameTaluka(t.name)} ({t.total})</option>
                    ))}
                </select>
                <select
                    style={{ ...selectStyle, opacity: selTaluka ? 1 : 0.5 }}
                    value={selVillage}
                    disabled={!selTaluka}
                    onChange={(e) => setSelVillage(e.target.value)}
                >
                    <option value="">All Villages</option>
                    {villageOptions.map((v) => (
                        <option key={v.name} value={v.name}>{v.name} ({v.total})</option>
                    ))}
                </select>
                {(selDist || selTaluka || selVillage) && (
                    <button
                        onClick={clearFilters}
                        style={{
                            padding: "8px 16px",
                            background: "#f0f0f0",
                            border: "none",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                            color: C.textopa,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                        }}
                    >
                        <X size={13} /> Clear
                    </button>
                )}
            </div>

            {/* ── Map ── */}
            <MaharashtraMap
                data={filteredByDistrict}
                talukaData={data.byTaluka || []}
                villageData={data.byVillage || []}
                selectedDistrict={selDist}
                embedded={embedded}
                onApplyFilter={(dist) => {
                    setSelDist(dist);
                    setSelTaluka("");
                    setSelVillage("");
                }}
            />
        </div>
    );
}
