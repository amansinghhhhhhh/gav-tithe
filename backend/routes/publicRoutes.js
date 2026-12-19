const express = require("express");
const router = express.Router();
const { getPublicEntrepreneurHeatmap } = require("../controllers/adminController");

router.get("/entrepreneur-heatmap", getPublicEntrepreneurHeatmap);

module.exports = router;
