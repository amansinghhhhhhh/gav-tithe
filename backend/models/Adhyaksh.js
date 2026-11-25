const mongoose = require("mongoose");

const AdhyakshSchema = new mongoose.Schema(
    {
        level: {
            type: String,
            enum: ["district", "taluka"],
            required: true,
            default: "taluka",
        },
        district: { type: String, required: true, trim: true },
        taluka: { type: String, default: "", trim: true },
        name: { type: String, required: true, trim: true },
        mobile: { type: String, default: "", trim: true },
        alternateMobile: { type: String, default: "", trim: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

AdhyakshSchema.index(
    { level: 1, district: 1, taluka: 1 },
    { unique: true }
);

module.exports = mongoose.model("Adhyaksh", AdhyakshSchema);
