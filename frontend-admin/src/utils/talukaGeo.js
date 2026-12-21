const modules = import.meta.glob("../assets/talukas/*.js");
const cache = new Map();

const slugify = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");

export function loadTalukaFeatures(district) {
    const slug = slugify(district);
    const key = `../assets/talukas/${slug}.js`;
    const loader = modules[key];
    if (!loader) return Promise.reject(new Error(`No taluka map found for ${district}`));
    if (!cache.has(district)) {
        const promise = loader()
            .then((mod) => {
                const data = mod?.default || mod;
                return Array.isArray(data?.features) ? data : { type: "FeatureCollection", features: [] };
            })
            .catch((err) => {
                cache.delete(district);
                throw err;
            });
        cache.set(district, promise);
    }
    return cache.get(district);
}
