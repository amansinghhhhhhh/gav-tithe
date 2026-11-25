import { useEffect, useMemo, useState } from "react";
import C from "../constants/colors";
import { Spinner } from "../components/shared/Spinner";
import ConfirmDialog from "../components/ConfirmDialog";
import {
    Phone,
    Plus,
    Upload,
    Pencil,
    Trash2,
    X,
    Search,
    MapPin,
    Users,
} from "lucide-react";
import {
    getAdhyakshContacts,
    getAdhyakshOptions,
    createAdhyakshContact,
    updateAdhyakshContact,
    deleteAdhyakshContact,
    importAdhyakshContacts,
} from "../services/api";

const emptyForm = {
    level: "taluka",
    district: "",
    taluka: "",
    name: "",
    mobile: "",
    alternateMobile: "",
    isActive: true,
};

const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 10,
    border: "1.5px solid #dbe2ea",
    background: "#fff",
    color: C.navy,
    fontSize: 14,
    outline: "none",
};

const labelStyle = {
    display: "block",
    marginBottom: 6,
    fontSize: 12,
    fontWeight: 700,
    color: C.textopa,
    textTransform: "uppercase",
    letterSpacing: 0.4,
};

const digitsOnly = (value) => String(value || "").replace(/\D/g, "");
const isValidMobile = (value) => /^[6-9]\d{9}$/.test(value);
const mobileText = (contact) =>
    [contact.mobile, contact.alternateMobile].filter(Boolean).join(" / ") || "—";

const parseDelimited = (text, delimiter) => {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (inQuotes) {
            if (char === '"') {
                if (text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                cell += char;
            }
        } else if (char === '"') {
            inQuotes = true;
        } else if (char === delimiter) {
            row.push(cell);
            cell = "";
        } else if (char === "\n") {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = "";
        } else if (char !== "\r") {
            cell += char;
        }
    }

    if (cell || row.length) {
        row.push(cell);
        rows.push(row);
    }
    return rows.filter((cells) => cells.some((cell) => String(cell).trim()));
};

const parseRows = (text) => {
    const source = String(text || "");
    if (!source.trim()) return [];

    const grid = parseDelimited(source, source.includes("\t") ? "\t" : ",");
    if (!grid.length) return [];

    const firstCells = grid[0].map((cell) => String(cell).trim().toLowerCase());
    const hasHeader =
        firstCells.some((cell) => cell.includes("district")) ||
        firstCells.includes("taluka");
    const findIndex = (parts, fallback) => {
        const index = firstCells.findIndex((cell) =>
            parts.some((part) => cell.includes(part))
        );
        return index >= 0 ? index : fallback;
    };

    const index = hasHeader
        ? {
            district: findIndex(["district"], 0),
            taluka: findIndex(["taluka"], 1),
            name: findIndex(["name", "adhyaksh"], 2),
            mobile: findIndex(["mobile", "contact"], 3),
            alternateMobile: findIndex(["alternate", "alternate mobile"], 4),
        }
        : { district: 0, taluka: 1, name: 2, mobile: 3, alternateMobile: 4 };

    return grid.slice(hasHeader ? 1 : 0).map((cells) => ({
        district: String(cells[index.district] || "").trim(),
        taluka: String(cells[index.taluka] || "").trim(),
        name: String(cells[index.name] || "").trim(),
        mobile: String(cells[index.mobile] || "").trim(),
        alternateMobile: String(cells[index.alternateMobile] || "").trim(),
    }));
};

export default function AdhyakshContacts() {
    const [contacts, setContacts] = useState([]);
    const [options, setOptions] = useState({ districts: [], talukasByDistrict: {} });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [search, setSearch] = useState("");
    const [levelFilter, setLevelFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState({ ...emptyForm });
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState("");
    const [showImport, setShowImport] = useState(false);
    const [importText, setImportText] = useState("");
    const [importing, setImporting] = useState(false);
    const [importReport, setImportReport] = useState(null);
    const [pendingDelete, setPendingDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = async () => {
        setLoading(true);
        setLoadError("");
        try {
            const [contactsRes, optionsRes] = await Promise.all([
                getAdhyakshContacts(),
                getAdhyakshOptions(),
            ]);
            if (contactsRes.success) setContacts(contactsRes.contacts || []);
            else setLoadError(contactsRes.message || "Unable to load contacts");
            if (optionsRes.success) {
                setOptions({
                    districts: optionsRes.districts || [],
                    talukasByDistrict: optionsRes.talukasByDistrict || {},
                });
            }
        } catch (err) {
            console.error(err);
            setLoadError("Unable to load contacts");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    useEffect(() => {
        if (!msg) return;
        const timer = setTimeout(() => setMsg(""), 3000);
        return () => clearTimeout(timer);
    }, [msg]);

    const filtered = useMemo(() => {
        let list = contacts;
        if (levelFilter !== "all") list = list.filter((c) => c.level === levelFilter);
        if (statusFilter === "active") list = list.filter((c) => c.isActive);
        if (statusFilter === "inactive") list = list.filter((c) => !c.isActive);
        if (search.trim()) {
            const q = search.trim().toLowerCase();
            list = list.filter((c) =>
                [c.name, c.district, c.taluka, c.mobile, c.alternateMobile]
                    .filter(Boolean)
                    .some((value) => String(value).toLowerCase().includes(q))
            );
        }
        return list;
    }, [contacts, levelFilter, statusFilter, search]);

    const stats = useMemo(
        () => ({
            total: contacts.length,
            active: contacts.filter((c) => c.isActive).length,
            inactive: contacts.filter((c) => !c.isActive).length,
            districts: contacts.filter((c) => c.level === "district").length,
        }),
        [contacts]
    );

    const talukas = options.talukasByDistrict?.[form.district] || [];

    const openAdd = () => {
        setEditingId(null);
        setForm({ ...emptyForm });
        setShowForm(true);
    };

    const openEdit = (contact) => {
        setEditingId(contact._id);
        setForm({
            level: contact.level,
            district: contact.district,
            taluka: contact.taluka || "",
            name: contact.name,
            mobile: contact.mobile || "",
            alternateMobile: contact.alternateMobile || "",
            isActive: Boolean(contact.isActive),
        });
        setShowForm(true);
    };

    const updateForm = (key, value) => {
        setForm((prev) => {
            const next = { ...prev, [key]: value };
            if (key === "level" && value === "district") next.taluka = "";
            if (key === "district") next.taluka = "";
            return next;
        });
    };

    const handleSave = async () => {
        if (!form.district) return alert("Select a district");
        if (form.level === "taluka" && !form.taluka) return alert("Select a taluka");
        if (!form.name.trim()) return alert("Adhyaksh name is required");

        const mobile = digitsOnly(form.mobile);
        const alternateMobile = digitsOnly(form.alternateMobile);
        if (form.isActive && !isValidMobile(mobile)) {
            return alert("Enter a valid 10-digit mobile number for an active contact");
        }
        if (form.isActive && alternateMobile && !isValidMobile(alternateMobile)) {
            return alert("Alternate mobile number must be 10 digits");
        }

        setSaving(true);
        try {
            const payload = {
                level: form.level,
                district: form.district,
                taluka: form.level === "district" ? "" : form.taluka,
                name: form.name.trim(),
                mobile,
                alternateMobile,
                isActive: form.isActive,
            };
            const res = editingId
                ? await updateAdhyakshContact(editingId, payload)
                : await createAdhyakshContact(payload);
            if (res.success) {
                setShowForm(false);
                setMsg(editingId ? "Contact updated" : "Contact added");
                await load();
            } else {
                alert(res.message || "Save failed");
            }
        } catch (err) {
            console.error(err);
            alert("Save failed");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!pendingDelete || deleting) return;
        setDeleting(true);
        try {
            const res = await deleteAdhyakshContact(pendingDelete._id);
            if (res.success) {
                setContacts((prev) => prev.filter((c) => c._id !== pendingDelete._id));
                setMsg("Contact deleted");
                setPendingDelete(null);
            } else {
                alert(res.message || "Delete failed");
            }
        } catch (err) {
            console.error(err);
            alert("Delete failed");
        } finally {
            setDeleting(false);
        }
    };

    const handleImport = async (dryRun) => {
        const rows = parseRows(importText);
        if (!rows.length) return alert("Paste the contact sheet first");
        setImporting(true);
        setImportReport(null);
        try {
            const res = await importAdhyakshContacts(rows, dryRun);
            if (res.success) {
                setImportReport(res.report);
                if (!dryRun) {
                    setMsg("Import completed");
                    await load();
                }
            } else {
                alert(res.message || "Import failed");
            }
        } catch (err) {
            console.error(err);
            alert("Import failed");
        } finally {
            setImporting(false);
        }
    };

    return (
        <div style={{ padding: "28px 32px 48px", fontFamily: "'Segoe UI', sans-serif" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                <div>
                    <h1 style={{ margin: 0, color: C.navy, fontSize: 26, fontWeight: 800 }}>
                        Adhyaksh Contacts
                    </h1>
                    <p style={{ margin: "6px 0 0", color: C.textopa, fontSize: 13.5 }}>
                        District and taluka presidents shown in the user Full Address section.
                    </p>
                </div>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <button
                        onClick={() => {
                            setImportReport(null);
                            setShowImport(true);
                        }}
                        style={secondaryButton}
                    >
                        <Upload size={16} /> Bulk Import
                    </button>
                    <button onClick={openAdd} style={primaryButton}>
                        <Plus size={17} /> Add Contact
                    </button>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginTop: 22 }}>
                <StatCard label="Total" value={stats.total} icon={<Phone size={17} />} />
                <StatCard label="Active" value={stats.active} icon={<Users size={17} />} color={C.green} />
                <StatCard label="Inactive" value={stats.inactive} icon={<X size={17} />} color="#b91c1c" />
                <StatCard label="District-level" value={stats.districts} icon={<MapPin size={17} />} color={C.orange} />
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
                <div style={{ position: "relative", flex: "1 1 260px", maxWidth: 420 }}>
                    <Search size={16} style={{ position: "absolute", left: 12, top: 12, color: C.textopa }} />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name, district, taluka or mobile"
                        style={{ ...inputStyle, paddingLeft: 36 }}
                    />
                </div>
                <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} style={{ ...inputStyle, width: 150 }}>
                    <option value="all">All levels</option>
                    <option value="district">District</option>
                    <option value="taluka">Taluka</option>
                </select>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: 150 }}>
                    <option value="all">All status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                </select>
            </div>

            {loadError && (
                <div style={{ marginTop: 16, padding: "12px 14px", borderRadius: 10, background: "#fee2e2", color: "#991b1b", fontSize: 13 }}>
                    {loadError}
                </div>
            )}

            <div style={{ marginTop: 18, background: "#fff", borderRadius: 16, boxShadow: "0 8px 28px rgba(20,41,82,0.08)", overflow: "hidden" }}>
                {loading ? (
                    <div style={{ padding: 60, display: "flex", justifyContent: "center" }}>
                        <Spinner size={42} />
                    </div>
                ) : filtered.length === 0 ? (
                    <div style={{ padding: "60px 24px", textAlign: "center", color: C.textopa }}>
                        <Phone size={34} style={{ opacity: 0.35 }} />
                        <div style={{ marginTop: 10, fontWeight: 700, color: C.navy }}>No Adhyaksh contacts found</div>
                        <div style={{ marginTop: 4, fontSize: 13 }}>
                            Add a contact or paste the supplied sheet using Bulk Import.
                        </div>
                    </div>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
                            <thead>
                                <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                                    {["Level", "District", "Taluka", "Name", "Mobile", "Status", "Actions"].map((heading) => (
                                        <th key={heading} style={thStyle}>{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((contact) => (
                                    <tr key={contact._id} style={{ borderTop: "1px solid #eef2f7" }}>
                                        <td style={tdStyle}>
                                            <span style={levelBadge(contact.level)}>{contact.level === "district" ? "District" : "Taluka"}</span>
                                        </td>
                                        <td style={{ ...tdStyle, fontWeight: 600 }}>{contact.district}</td>
                                        <td style={tdStyle}>{contact.taluka || "—"}</td>
                                        <td style={{ ...tdStyle, fontWeight: 700, color: C.navy }}>{contact.name}</td>
                                        <td style={tdStyle}>
                                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                                <Phone size={13} color={C.textopa} /> {mobileText(contact)}
                                            </span>
                                        </td>
                                        <td style={tdStyle}>
                                            <span style={statusBadge(contact.isActive)}>
                                                {contact.isActive ? "Active" : "Inactive"}
                                            </span>
                                        </td>
                                        <td style={tdStyle}>
                                            <div style={{ display: "flex", gap: 6 }}>
                                                <button onClick={() => openEdit(contact)} style={iconButton} title="Edit">
                                                    <Pencil size={15} />
                                                </button>
                                                <button onClick={() => setPendingDelete(contact)} style={{ ...iconButton, color: "#dc2626" }} title="Delete">
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {showForm && (
                <Modal onClose={() => !saving && setShowForm(false)} width={560}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h2 style={{ margin: 0, color: C.navy, fontSize: 20 }}>{editingId ? "Edit Contact" : "Add Contact"}</h2>
                        <button onClick={() => !saving && setShowForm(false)} style={closeButton}><X size={18} /></button>
                    </div>

                    <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
                        {["taluka", "district"].map((level) => (
                            <button
                                key={level}
                                onClick={() => updateForm("level", level)}
                                style={{
                                    flex: 1,
                                    padding: "10px 12px",
                                    borderRadius: 10,
                                    border: `1.5px solid ${form.level === level ? C.navy : "#dbe2ea"}`,
                                    background: form.level === level ? C.navy : "#fff",
                                    color: form.level === level ? "#fff" : C.navy,
                                    cursor: "pointer",
                                    fontWeight: 700,
                                    fontSize: 13,
                                }}
                            >
                                {level === "taluka" ? "Taluka Adhyaksh" : "District Adhyaksh"}
                            </button>
                        ))}
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 18 }}>
                        <div>
                            <label style={labelStyle}>District</label>
                            <select
                                value={form.district}
                                onChange={(e) => updateForm("district", e.target.value)}
                                style={inputStyle}
                            >
                                <option value="">Select district</option>
                                {options.districts.map((district) => (
                                    <option key={district} value={district}>{district}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={labelStyle}>Taluka</label>
                            <select
                                value={form.taluka}
                                onChange={(e) => updateForm("taluka", e.target.value)}
                                disabled={form.level === "district" || !form.district}
                                style={{ ...inputStyle, opacity: form.level === "district" ? 0.6 : 1 }}
                            >
                                <option value="">{form.level === "district" ? "Not applicable" : "Select taluka"}</option>
                                {talukas.map((taluka) => (
                                    <option key={taluka} value={taluka}>{taluka}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div style={{ marginTop: 14 }}>
                        <label style={labelStyle}>Adhyaksh name</label>
                        <input
                            value={form.name}
                            onChange={(e) => updateForm("name", e.target.value)}
                            placeholder="Full name"
                            style={inputStyle}
                        />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 14 }}>
                        <div>
                            <label style={labelStyle}>Mobile number</label>
                            <input
                                value={form.mobile}
                                onChange={(e) => updateForm("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                                placeholder="10-digit mobile"
                                inputMode="numeric"
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Alternate mobile</label>
                            <input
                                value={form.alternateMobile}
                                onChange={(e) => updateForm("alternateMobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                                placeholder="Optional"
                                inputMode="numeric"
                                style={inputStyle}
                            />
                        </div>
                    </div>

                    <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 18, padding: 12, background: "#f8fafc", borderRadius: 10, cursor: "pointer" }}>
                        <input
                            type="checkbox"
                            checked={form.isActive}
                            onChange={(e) => updateForm("isActive", e.target.checked)}
                            style={{ marginTop: 3 }}
                        />
                        <span style={{ fontSize: 13, color: C.navy }}>
                            <strong>Active</strong>
                            <span style={{ display: "block", color: C.textopa, marginTop: 2 }}>
                                Inactive contacts stay saved but are hidden from users. Inactive entries may keep an incomplete mobile number.
                            </span>
                        </span>
                    </label>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}>
                        <button onClick={() => !saving && setShowForm(false)} style={secondaryButton}>Cancel</button>
                        <button onClick={handleSave} disabled={saving} style={{ ...primaryButton, opacity: saving ? 0.65 : 1 }}>
                            {saving ? "Saving..." : editingId ? "Update Contact" : "Add Contact"}
                        </button>
                    </div>
                </Modal>
            )}

            {showImport && (
                <Modal onClose={() => !importing && setShowImport(false)} width={760}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                            <h2 style={{ margin: 0, color: C.navy, fontSize: 20 }}>Bulk Import</h2>
                            <p style={{ margin: "5px 0 0", color: C.textopa, fontSize: 13 }}>
                                Paste tab-separated columns: District, Taluka, Name, Mobile. Optional 5th column: Alternate Mobile.
                            </p>
                        </div>
                        <button onClick={() => !importing && setShowImport(false)} style={closeButton}><X size={18} /></button>
                    </div>

                    <textarea
                        value={importText}
                        onChange={(e) => setImportText(e.target.value)}
                        placeholder={"District\tTaluka\tName\tMobile No.\nThane\tPalghar\tName\t9876543210"}
                        rows={10}
                        style={{ ...inputStyle, marginTop: 18, resize: "vertical", fontFamily: "Consolas, monospace", fontSize: 12.5, lineHeight: 1.55 }}
                    />

                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
                        <div style={{ fontSize: 12.5, color: C.textopa }}>
                            {parseRows(importText).length} row(s) detected. Palghar district is saved under Thane.
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                            <button onClick={() => handleImport(true)} disabled={importing} style={secondaryButton}>
                                {importing ? "Checking..." : "Dry Run"}
                            </button>
                            <button onClick={() => handleImport(false)} disabled={importing} style={{ ...primaryButton, opacity: importing ? 0.65 : 1 }}>
                                {importing ? "Importing..." : "Import"}
                            </button>
                        </div>
                    </div>

                    {importReport && (
                        <div style={{ marginTop: 16, padding: 14, borderRadius: 12, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
                            <div style={{ fontWeight: 800, color: C.navy, marginBottom: 8 }}>
                                {importReport.dryRun ? "Dry run report (nothing saved)" : "Import report"}
                            </div>
                            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: C.navy }}>
                                <span>Total: <strong>{importReport.total}</strong></span>
                                <span>Created: <strong>{importReport.created}</strong></span>
                                <span>Updated: <strong>{importReport.updated}</strong></span>
                                <span>Would create: <strong>{importReport.wouldCreate}</strong></span>
                                <span>Would update: <strong>{importReport.wouldUpdate}</strong></span>
                                <span>Inactive: <strong>{importReport.inactive}</strong></span>
                                <span>Skipped: <strong>{importReport.skipped}</strong></span>
                                <span>Errors: <strong>{importReport.errors.length}</strong></span>
                            </div>
                            {importReport.errors.length > 0 && (
                                <div style={{ marginTop: 10, maxHeight: 170, overflowY: "auto", fontSize: 12.5, color: "#991b1b" }}>
                                    {importReport.errors.map((error) => (
                                        <div key={error.row}>Row {error.row}: {error.message}</div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </Modal>
            )}

            <ConfirmDialog
                open={Boolean(pendingDelete)}
                title="Delete Adhyaksh contact?"
                message={pendingDelete ? `${pendingDelete.name} — ${pendingDelete.district}${pendingDelete.taluka ? " / " + pendingDelete.taluka : ""}` : ""}
                loading={deleting}
                onConfirm={handleDelete}
                onCancel={() => !deleting && setPendingDelete(null)}
            />

            {msg && (
                <div style={{ position: "fixed", right: 24, top: 22, zIndex: 20000, background: C.green, color: "#fff", padding: "11px 16px", borderRadius: 10, fontWeight: 700, fontSize: 13, boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}>
                    {msg}
                </div>
            )}
        </div>
    );
}

function StatCard({ label, value, icon, color = C.navy }) {
    return (
        <div style={{ background: "#fff", borderRadius: 12, padding: "14px 16px", boxShadow: "0 4px 16px rgba(20,41,82,0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, color, fontSize: 12, fontWeight: 700 }}>
                {icon} {label}
            </div>
            <div style={{ marginTop: 7, color: C.navy, fontSize: 24, fontWeight: 800 }}>{value}</div>
        </div>
    );
}

function Modal({ children, onClose, width = 520 }) {
    return (
        <div
            onClick={(e) => e.target === e.currentTarget && onClose?.()}
            style={{ position: "fixed", inset: 0, background: "rgba(15,32,64,0.55)", zIndex: 10000, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 18px", overflowY: "auto" }}
        >
            <div style={{ width: "100%", maxWidth: width, background: "#fff", borderRadius: 18, padding: 24, boxShadow: "0 24px 70px rgba(0,0,0,0.25)" }}>
                {children}
            </div>
        </div>
    );
}

const primaryButton = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: "10px 15px",
    border: "none",
    borderRadius: 10,
    background: C.navy,
    color: "#fff",
    fontSize: 13.5,
    fontWeight: 700,
    cursor: "pointer",
};

const secondaryButton = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: "10px 15px",
    border: "1.5px solid #cbd5e1",
    borderRadius: 10,
    background: "#fff",
    color: C.navy,
    fontSize: 13.5,
    fontWeight: 700,
    cursor: "pointer",
};

const closeButton = {
    border: "none",
    background: "transparent",
    color: C.textopa,
    cursor: "pointer",
    padding: 4,
};

const thStyle = {
    padding: "12px 16px",
    fontSize: 11.5,
    color: C.textopa,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    whiteSpace: "nowrap",
};

const tdStyle = {
    padding: "13px 16px",
    fontSize: 13,
    color: "#334155",
    verticalAlign: "middle",
};

const iconButton = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 30,
    height: 30,
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    background: "#fff",
    color: C.navy,
    cursor: "pointer",
};

const levelBadge = (level) => ({
    display: "inline-block",
    padding: "3px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
    background: level === "district" ? "#fff7ed" : "#eef2ff",
    color: level === "district" ? "#c2410c" : "#3730a3",
});

const statusBadge = (active) => ({
    display: "inline-block",
    padding: "3px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
    background: active ? "#dcfce7" : "#fee2e2",
    color: active ? "#166534" : "#991b1b",
});
