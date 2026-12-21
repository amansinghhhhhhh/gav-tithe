import { useEffect, useState } from "react";
import { getPublicEntrepreneurHeatmap } from "../services/api";
import MaharashtraMap from "../components/MaharashtraMap";
import C from "../constants/colors";

const HEIGHT = 750;

export default function EmbedHeatmapMap() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getPublicEntrepreneurHeatmap()
            .then((res) => {
                if (res.success) setData(res);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div
                style={{
                    height: HEIGHT,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: C.textopa,
                    fontSize: 14,
                    fontWeight: 600,
                }}
            >
                Loading map...
            </div>
        );
    }

    if (!data) {
        return (
            <div
                style={{
                    height: HEIGHT,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#dc2626",
                    fontSize: 14,
                    fontWeight: 600,
                }}
            >
                Failed to load map data.
            </div>
        );
    }

    return (
        <MaharashtraMap
            data={data.byDistrict}
            talukaData={data.byTaluka || []}
            villageData={data.byVillage || []}
            embedded
            mapHeight={HEIGHT}
        />
    );
}
