const express = require("express");
const router = express.Router();
const {
    getContacts,
    getOptions,
    adminGetAll,
    adminCreate,
    adminUpdate,
    adminDelete,
    adminBulkImport,
} = require("../controllers/adhyakshController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.get("/", getContacts);
router.get("/options", getOptions);

router.get("/admin/all", protect, adminOnly, adminGetAll);
router.post("/admin/import", protect, adminOnly, adminBulkImport);
router.post("/admin", protect, adminOnly, adminCreate);
router.put("/admin/:id", protect, adminOnly, adminUpdate);
router.delete("/admin/:id", protect, adminOnly, adminDelete);

module.exports = router;
