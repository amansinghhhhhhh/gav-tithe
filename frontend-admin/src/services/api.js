const BASE = import.meta.env.VITE_API_BASE ||
  (window.location.hostname === "localhost" || window.location.hostname === "192.168.29.4"
    ? "http://localhost:5000/api"
    : "/api");

export const getToken = () => localStorage.getItem("admin_token");
export const setToken = (t) => localStorage.setItem("admin_token", t);
export const clearToken = () => localStorage.removeItem("admin_token");

const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
});

const apiFetch = async (url, options = {}) => {
    try {
        const res = await fetch(url, options);
        const data = await res.json();
        if (!res.ok) {
            return {
                success: false,
                message: data.message || "Something went wrong, please try again.",
                retryAfterMinutes: data.retryAfterMinutes,
            };
        }
        return data;
    } catch (err) {
        console.error("API error:", err);
        return { success: false, message: "Network error" };
    }
};

export const loginAdmin = async (email, password) => {
    const data = await apiFetch(`${BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });
    if (data.token) setToken(data.token);
    return data;
};

export const getMe = async () =>
    apiFetch(`${BASE}/auth/me`, { headers: authHeaders() });

export const getAllUsers = async () =>
    apiFetch(`${BASE}/admin/users`, { headers: authHeaders() });

export const getUserDetail = async (userId) =>
    apiFetch(`${BASE}/admin/users/${userId}`, { headers: authHeaders() });

export const updateUserStatus = async (userId, status, remark = "") =>
    apiFetch(`${BASE}/admin/users/${userId}/status`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ status, remark }),
    });

export const getDocUrl = (fileId) =>
    `${BASE}/admin/docs/${fileId}?token=${getToken()}`;

export const getExcelUrl = () =>
    `${BASE}/admin/export/excel?token=${getToken()}`;

export const getEditRequests = async () =>
    apiFetch(`${BASE}/admin/edit-requests`, { headers: authHeaders() });

export const updateEditRequest = async (id, status, remark = "") =>
    apiFetch(`${BASE}/admin/edit-requests/${id}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ status, remark }),
    });

export const updateEditAllowed = async (userId, allow, remark = "") =>
    apiFetch(`${BASE}/admin/users/${userId}/edit-allow`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ allow, remark }),
    });

export const getFormPdfUrl = (userId) =>
    `${BASE}/admin/users/${userId}/export/pdf?token=${getToken()}`;

export const getFormDocxUrl = (userId) =>
    `${BASE}/admin/users/${userId}/export/docx?token=${getToken()}`;

export const deleteUser = async (userId) =>
    apiFetch(`${BASE}/admin/users/${userId}`, {
        method: "DELETE",
        headers: authHeaders(),
    });

export const getReports = async () =>
    apiFetch(`${BASE}/admin/reports`, { headers: authHeaders() });

export const getVillageDetail = async (dist, taluka, village) =>
    apiFetch(
        `${BASE}/admin/reports/village/${encodeURIComponent(dist)}/${encodeURIComponent(taluka)}/${encodeURIComponent(village)}`,
        { headers: authHeaders() }
    );

export const getEntrepreneurHeatmap = async () =>
    apiFetch(`${BASE}/admin/entrepreneur-heatmap`, { headers: authHeaders() });

export const getPublicEntrepreneurHeatmap = async () =>
    apiFetch(`${BASE}/public/entrepreneur-heatmap`);

// ── DRP Library ─────────────────────────────────────────────────────────────
export const getDRPLibraries = async () =>
    apiFetch(`${BASE}/drp/admin/all`, { headers: authHeaders() });

export const getDRPLibrary = async (id) =>
    apiFetch(`${BASE}/drp/admin/${id}`, { headers: authHeaders() });

export const createDRPLibrary = async (data) =>
    apiFetch(`${BASE}/drp/admin`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(data),
    });

export const updateDRPLibrary = async (id, data) =>
    apiFetch(`${BASE}/drp/admin/${id}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(data),
    });

export const deleteDRPLibrary = async (id) =>
    apiFetch(`${BASE}/drp/admin/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
    });

export const getAdhyakshContacts = async (params = {}) => {
    const query = new URLSearchParams();
    if (params.level) query.set("level", params.level);
    if (params.status) query.set("status", params.status);
    if (params.search) query.set("search", params.search);
    const qs = query.toString();
    return apiFetch(`${BASE}/adhyaksh/admin/all${qs ? "?" + qs : ""}`, {
        headers: authHeaders(),
    });
};

export const getAdhyakshOptions = async () =>
    apiFetch(`${BASE}/adhyaksh/options`);

export const createAdhyakshContact = async (data) =>
    apiFetch(`${BASE}/adhyaksh/admin`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(data),
    });

export const updateAdhyakshContact = async (id, data) =>
    apiFetch(`${BASE}/adhyaksh/admin/${id}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(data),
    });

export const deleteAdhyakshContact = async (id) =>
    apiFetch(`${BASE}/adhyaksh/admin/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
    });

export const importAdhyakshContacts = async (rows, dryRun = false) =>
    apiFetch(`${BASE}/adhyaksh/admin/import`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ rows, dryRun }),
    });

// ── Seva First Innovation Challenge ────────────────────────────────────────
export const getSevaList = async (params = {}) => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.status) query.set("status", params.status);
    if (params.page) query.set("page", params.page);
    const qs = query.toString();
    return apiFetch(`${BASE}/seva/admin/list${qs ? "?" + qs : ""}`, { headers: authHeaders() });
};

export const getSevaDetail = async (id) =>
    apiFetch(`${BASE}/seva/admin/${id}`, { headers: authHeaders() });

export const updateSevaStatus = async (id, status, adminRemark = "") =>
    apiFetch(`${BASE}/seva/admin/${id}/status`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ status, adminRemark }),
    });

export const deleteSevaApplication = async (id) =>
    apiFetch(`${BASE}/seva/admin/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
    });

export const getSevaFileUrl = (fileId) =>
    `${BASE}/seva/admin/file/${fileId}?token=${getToken()}`;

export const getSevaExcelUrl = () =>
    `${BASE}/seva/admin/export?token=${getToken()}`;

export const getSevaZipUrl = ({ q = "", status = "", docs = [] } = {}) =>
    `${BASE}/seva/admin/export-zip?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&docs=${encodeURIComponent(docs.join(","))}&token=${getToken()}`;