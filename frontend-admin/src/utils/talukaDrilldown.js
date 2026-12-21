import { assignTiers, toGeoDistrict } from "../constants/mapConfig";
import { override } from "../constants/placeRename";

const STAT_KEYS = ["total", "assessed", "t1", "t2", "t3", "t4", "na", "high", "medium", "low"];

const TALUKA_ALIASES = {
    Ahmednagar: { Nagar: ["Ahmadnagar"] },
    Mumbai: { "Greater Mumbai": ["Mumbai", "Mumbai City"] },
    Nanded: { "Naigaon (Khairgaon)": ["Naigaon"] },
    Nandurbar: { Shahade: ["Shahada"] },
    Nashik: { Chandvad: ["Chandwad"] },
    Pune: { Mawal: ["Maval"], "Pune City": ["Pune"] },
    Sangli: { Khanapur: ["Khanapur (Vita)"] },
    Sindhudurg: { Vaibhavvadi: ["Vaibhavwadi"] },
};

const normalize = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

const ALIAS_INDEX = new Map();
for (const [district, aliases] of Object.entries(TALUKA_ALIASES)) {
    for (const [boundaryName, apiNames] of Object.entries(aliases)) {
        ALIAS_INDEX.set(`${district}|${normalize(boundaryName)}`, apiNames);
    }
}

const emptyStats = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));

const addStats = (target, row) => {
    for (const key of STAT_KEYS) target[key] += Number(row?.[key]) || 0;
};

export const talukaLabel = (name) => override("taluka", "en", name) || name;

function sortedVillages(map) {
    return [...map.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

function collectVillages(apiNames, apiTalukas) {
    const villages = new Map();
    let otherTotal = 0;
    for (const name of apiNames) {
        const info = apiTalukas.get(normalize(name));
        if (!info) continue;
        otherTotal += info.otherTotal;
        for (const [key, village] of info.villages) {
            const prev = villages.get(key);
            if (prev) prev.total += village.total;
            else villages.set(key, { ...village });
        }
    }
    return { villages: sortedVillages(villages), otherTotal };
}

export function buildTalukaDrilldown({ district, features = [], talukaRows = [], villageRows = [] }) {
    const apiTalukas = new Map();
    for (const row of talukaRows) {
        if (toGeoDistrict(row?.district) !== district) continue;
        const name = String(row?.taluka || "").trim();
        const key = normalize(name);
        if (!name || !key) continue;
        let info = apiTalukas.get(key);
        if (!info) {
            info = { name, key, stats: emptyStats(), villages: new Map(), otherTotal: 0 };
            apiTalukas.set(key, info);
        }
        addStats(info.stats, row);
    }

    for (const row of villageRows) {
        if (toGeoDistrict(row?.district) !== district) continue;
        if (!(Number(row?.total) > 0)) continue;
        const info = apiTalukas.get(normalize(row?.taluka));
        if (!info) continue;
        const villageName = String(row?.village || "").trim();
        const villageKey = normalize(villageName);
        if (!villageName || !villageKey) continue;
        if (villageKey === "other") {
            info.otherTotal += Number(row.total) || 0;
            continue;
        }
        const prev = info.villages.get(villageKey);
        if (prev) prev.total += Number(row.total) || 0;
        else info.villages.set(villageKey, { name: villageName, total: Number(row.total) || 0 });
    }

    const usedApiKeys = new Set();
    const boundaryEntries = [];
    for (const feature of features) {
        const boundaryName = String(feature?.properties?.taluka || "").trim();
        if (!boundaryName) continue;
        const aliasNames = ALIAS_INDEX.get(`${district}|${normalize(boundaryName)}`) || [];
        const candidateNames = [boundaryName, ...aliasNames];
        const apiNames = [];
        for (const candidate of candidateNames) {
            const info = apiTalukas.get(normalize(candidate));
            if (!info || apiNames.includes(info.name)) continue;
            apiNames.push(info.name);
            usedApiKeys.add(info.key);
        }
        const stats = emptyStats();
        for (const name of apiNames) addStats(stats, apiTalukas.get(normalize(name))?.stats);
        const hasStats = stats.total > 0;
        const { villages, otherTotal } = collectVillages(apiNames, apiTalukas);
        const baseName = apiNames[0] || boundaryName;
        boundaryEntries.push({
            key: `boundary:${boundaryName}`,
            boundaryName,
            apiNames,
            name: baseName,
            label: talukaLabel(baseName),
            stats: hasStats ? stats : null,
            tier: null,
            villages,
            otherTotal,
            hasBoundary: true,
        });
    }

    const tierInput = new Map();
    for (const entry of boundaryEntries) {
        if (entry.stats) tierInput.set(entry.key, entry.stats);
    }
    const tiers = assignTiers(tierInput);
    for (const entry of boundaryEntries) entry.tier = tiers.get(entry.key) || null;

    const fallbackEntries = [...apiTalukas.values()]
        .filter((info) => !usedApiKeys.has(info.key))
        .sort((a, b) => b.stats.total - a.stats.total || a.name.localeCompare(b.name))
        .map((info) => ({
            key: `api:${info.name}`,
            boundaryName: null,
            apiNames: [info.name],
            name: info.name,
            label: talukaLabel(info.name),
            stats: info.stats,
            tier: null,
            villages: sortedVillages(info.villages),
            otherTotal: info.otherTotal,
            hasBoundary: false,
        }));

    let registeredVillages = 0;
    let otherVillages = 0;
    for (const info of apiTalukas.values()) {
        registeredVillages += info.villages.size;
        otherVillages += info.otherTotal;
    }

    return {
        boundaryEntries,
        fallbackEntries,
        registeredTalukas: apiTalukas.size,
        registeredVillages,
        otherVillages,
    };
}
