const Adhyaksh = require("../models/Adhyaksh");
const LOCATIONS = require("../constants/maharashtraLocations.json");

const DISTRICTS = new Set(LOCATIONS.districts);
const DISTRICTS_BY_LOWER = new Map(
    LOCATIONS.districts.map((district) => [district.toLowerCase(), district])
);
const TALUKAS_BY_DISTRICT = new Map(
    Object.entries(LOCATIONS.talukasByDistrict).map(([district, talukas]) => [
        district,
        new Map(talukas.map((taluka) => [taluka.toLowerCase(), taluka])),
    ])
);

const DISTRICT_ALIASES = new Map(
    Object.entries({
        "ahilyanagar": "Ahmednagar",
        "ahilyanagar (ahmednagar)": "Ahmednagar",
        "chhatrapati sambhajinagar": "Aurangabad",
        "chhatrapati sambhajinagar (aurangabad)": "Aurangabad",
        "dharashiv": "Osmanabad",
        "dharashiv (osmanabad)": "Osmanabad",
        "palghar": "Thane",
    }).map(([key, value]) => [key.toLowerCase(), value])
);

const TALUKA_ALIASES = new Map(
    Object.entries({
        "ahilyanagar": "Nagar",
        "ahmedpur": "Ahmadpur",
        "ambajogai": "Ambejogai",
        "anjangaon-surji": "Anjangaon Surji",
        "arjuni-morgaon": "Arjuni Morgaon",
        "aundha nagnath": "Aundha (Nagnath)",
        "babhulgaon": "Babulgaon",
        "beed": "Bid",
        "bhoom": "Bhum",
        "bodwad": "Bodvad",
        "bramhapuri": "Brahmapuri",
        "buldhana": "Buldana",
        "chandwad": "Chandvad",
        "chhatrapati sambhajinagar": "Aurangabad",
        "desaiganj": "Desaiganj (Vadasa)",
        "dharashiv": "Osmanabad",
        "deulgaon raja": "Deolgaon Raja",
        "dhadgaon": "Akrani",
        "dhamangaon": "Dhamangaon Railway",
        "gondia": "Gondiya",
        "gondpimpri": "Gondpipri",
        "hatkanangale": "Hatkanangle",
        "jafrabad": "Jafferabad",
        "jalgaon jamod": "Jalgaon (Jamod)",
        "khultabad": "Khuldabad",
        "maan": "Man",
        "mahur": "Mahoor",
        "majalgaon": "Manjlegaon",
        "maval": "Mawal",
        "mhasala": "Mhasla",
        "mouda": "Mauda",
        "murtajapur": "Murtijapur",
        "nagbhid": "Nagbhir",
        "nagpur rural": "Nagpur (Rural)",
        "nagpur urban": "Nagpur (Urban)",
        "naigaon": "Naigaon (Khairgaon)",
        "nandgaon khandeshwar": "Nandgaon-Khandeshwar",
        "navapur": "Nawapur",
        "omarga": "Umarga",
        "peth": "Peint",
        "purandhar (saswad)": "Purandhar",
        "rahata": "Rahta",
        "saoli": "Sawali",
        "shahada": "Shahade",
        "shirur-kasar": "Shirur (Kasar)",
        "sindkheda": "Sindkhede",
        "sudhagad-pali": "Sudhagad",
        "tiroda": "Tirora",
        "tiosa": "Teosa",
        "vaibhavwadi": "Vaibhavvadi",
        "yeola": "Yevla",
        "zari jamani": "Zari-Jamani",
    }).map(([key, value]) => [key.toLowerCase(), value])
);

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

const resolveDistrict = (value) => {
    const name = clean(value);
    if (!name) return "";
    if (DISTRICTS.has(name)) return name;
    return DISTRICT_ALIASES.get(name.toLowerCase()) ||
        DISTRICTS_BY_LOWER.get(name.toLowerCase()) ||
        "";
};

const resolveTaluka = (district, value) => {
    const name = clean(value);
    if (!name) return "";
    const talukas = TALUKAS_BY_DISTRICT.get(district);
    if (!talukas) return "";
    if (talukas.has(name.toLowerCase())) return talukas.get(name.toLowerCase());
    const alias = TALUKA_ALIASES.get(name.toLowerCase());
    return alias && talukas.has(alias.toLowerCase())
        ? talukas.get(alias.toLowerCase())
        : "";
};

const splitMobileNumbers = (...values) => {
    const raw = values.map(clean).filter(Boolean).join(",");
    const tokens = raw
        .split(/[\/,;|\n]+/)
        .map((part) => part.replace(/\D/g, ""))
        .filter(Boolean);

    const valid = [];
    for (let digits of tokens) {
        if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
        if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
        if (/^[6-9]\d{9}$/.test(digits)) valid.push(digits);
    }

    return {
        mobile: valid[0] || "",
        alternateMobile: valid[1] || "",
        fallbackMobile: tokens[0] || "",
    };
};

const contactView = (contact) =>
    contact
        ? {
            name: contact.name,
            mobile: contact.mobile,
            alternateMobile: contact.alternateMobile || "",
        }
        : null;

const fail = (res, status, message) => res.status(status).json({ success: false, message });

const buildContact = (body) => {
    const level = body.level === "district" ? "district" : "taluka";
    const district = resolveDistrict(body.district);
    if (!district) return { error: "Unknown district" };

    const taluka = level === "district" ? "" : resolveTaluka(district, body.taluka);
    if (level === "taluka" && !taluka) return { error: "Unknown taluka" };

    const name = clean(body.name);
    if (!name) return { error: "Name is required" };

    const isActive = body.isActive === undefined ? true : Boolean(body.isActive);
    const parsed = splitMobileNumbers(body.mobile, body.alternateMobile);

    if (isActive) {
        if (!parsed.mobile) return { error: "A valid 10-digit mobile number is required for an active contact" };
        if (body.alternateMobile && clean(body.alternateMobile) && !parsed.alternateMobile) {
            return { error: "Alternate mobile number is invalid" };
        }
    }

    return {
        data: {
            level,
            district,
            taluka,
            name,
            mobile: parsed.mobile || parsed.fallbackMobile,
            alternateMobile: parsed.alternateMobile,
            isActive,
        },
    };
};

const normalizeImportRow = (row) => {
    const district = resolveDistrict(row.district);
    const name = clean(row.name);
    if (!name) return { skip: true };
    if (!district) return { error: "Unknown district: " + clean(row.district) };

    const talukaText = clean(row.taluka);
    const level = row.level === "district" || !talukaText ? "district" : "taluka";
    const taluka = level === "district" ? "" : resolveTaluka(district, talukaText);
    if (level === "taluka" && !taluka) {
        return { error: "Unknown taluka: " + talukaText + " (" + district + ")" };
    }

    const parsed = splitMobileNumbers(row.mobile, row.alternateMobile);
    return {
        data: {
            level,
            district,
            taluka,
            name,
            mobile: parsed.mobile || parsed.fallbackMobile,
            alternateMobile: parsed.alternateMobile,
            isActive: Boolean(parsed.mobile),
        },
    };
};

exports.getContacts = async (req, res) => {
    try {
        const district = resolveDistrict(req.query.district);
        if (!district) return fail(res, 400, "Valid district is required");

        const taluka = resolveTaluka(district, req.query.taluka);
        const [districtContact, talukaContact] = await Promise.all([
            Adhyaksh.findOne({ level: "district", district, isActive: true }).lean(),
            taluka
                ? Adhyaksh.findOne({ level: "taluka", district, taluka, isActive: true }).lean()
                : null,
        ]);

        res.json({
            success: true,
            districtAdhyaksh: contactView(districtContact),
            talukaAdhyaksh: contactView(talukaContact),
        });
    } catch (err) {
        console.error("Adhyaksh lookup error:", err.message);
        fail(res, 500, "Unable to load Adhyaksh contacts");
    }
};

exports.getOptions = (req, res) => {
    res.json({
        success: true,
        districts: LOCATIONS.districts,
        talukasByDistrict: LOCATIONS.talukasByDistrict,
    });
};

exports.adminGetAll = async (req, res) => {
    try {
        const filter = {};
        if (["district", "taluka"].includes(req.query.level)) filter.level = req.query.level;
        if (req.query.status === "active") filter.isActive = true;
        if (req.query.status === "inactive") filter.isActive = false;

        const search = clean(req.query.search);
        if (search) {
            const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = [
                { name: regex },
                { district: regex },
                { taluka: regex },
                { mobile: regex },
            ];
        }

        const contacts = await Adhyaksh.find(filter)
            .sort({ level: 1, district: 1, taluka: 1 })
            .limit(2000)
            .lean();

        res.json({ success: true, contacts });
    } catch (err) {
        console.error("Adhyaksh admin list error:", err.message);
        fail(res, 500, "Unable to load Adhyaksh contacts");
    }
};

exports.adminCreate = async (req, res) => {
    try {
        const result = buildContact(req.body);
        if (result.error) return fail(res, 400, result.error);
        const contact = await Adhyaksh.create(result.data);
        res.status(201).json({ success: true, contact });
    } catch (err) {
        if (err.code === 11000) return fail(res, 400, "A contact already exists for this location");
        console.error("Adhyaksh create error:", err.message);
        fail(res, 500, "Unable to save Adhyaksh contact");
    }
};

exports.adminUpdate = async (req, res) => {
    try {
        const result = buildContact(req.body);
        if (result.error) return fail(res, 400, result.error);
        const contact = await Adhyaksh.findByIdAndUpdate(req.params.id, result.data, {
            new: true,
            runValidators: true,
        });
        if (!contact) return fail(res, 404, "Adhyaksh contact not found");
        res.json({ success: true, contact });
    } catch (err) {
        if (err.code === 11000) return fail(res, 400, "A contact already exists for this location");
        console.error("Adhyaksh update error:", err.message);
        fail(res, 500, "Unable to update Adhyaksh contact");
    }
};

exports.adminDelete = async (req, res) => {
    try {
        const contact = await Adhyaksh.findByIdAndDelete(req.params.id);
        if (!contact) return fail(res, 404, "Adhyaksh contact not found");
        res.json({ success: true });
    } catch (err) {
        console.error("Adhyaksh delete error:", err.message);
        fail(res, 500, "Unable to delete Adhyaksh contact");
    }
};

exports.adminBulkImport = async (req, res) => {
    try {
        const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
        if (!rows.length) return fail(res, 400, "No rows provided");
        if (rows.length > 1000) return fail(res, 400, "Maximum 1000 rows per import");

        const dryRun = Boolean(req.body.dryRun);
        const report = {
            dryRun,
            total: rows.length,
            created: 0,
            updated: 0,
            wouldCreate: 0,
            wouldUpdate: 0,
            inactive: 0,
            skipped: 0,
            errors: [],
        };

        for (let index = 0; index < rows.length; index++) {
            const normalized = normalizeImportRow(rows[index] || {});
            if (normalized.skip) {
                report.skipped++;
                continue;
            }
            if (normalized.error) {
                if (report.errors.length < 200) {
                    report.errors.push({ row: index + 1, message: normalized.error });
                }
                continue;
            }

            if (!normalized.data.isActive) report.inactive++;
            const key = {
                level: normalized.data.level,
                district: normalized.data.district,
                taluka: normalized.data.taluka,
            };
            if (dryRun) {
                const exists = await Adhyaksh.exists(key);
                if (exists) report.wouldUpdate++;
                else report.wouldCreate++;
                continue;
            }

            const existing = await Adhyaksh.findOne(key);
            if (existing) {
                await Adhyaksh.updateOne({ _id: existing._id }, { $set: normalized.data });
                report.updated++;
            } else {
                await Adhyaksh.create(normalized.data);
                report.created++;
            }
        }

        res.json({ success: true, report });
    } catch (err) {
        console.error("Adhyaksh import error:", err.message);
        fail(res, 500, "Unable to import Adhyaksh contacts");
    }
};
