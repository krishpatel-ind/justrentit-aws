/**
 * scripts/seed-admin.js
 *
 * Creates a real Admin account so you can actually log in at /admin/login
 * and see escalated dispute tickets.
 *
 * USAGE:
 *   1. Change ADMIN_EMAIL and ADMIN_PASSWORD below to whatever you want.
 *   2. Run:  node scripts/seed-admin.js
 *
 * Safe to re-run — updates the password if the account already exists,
 * instead of creating a duplicate.
 */

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

function loadEnvLocal() {
    const envPath = path.join(__dirname, "..", ".env.local");
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, "utf-8").split("\n");
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const idx = trimmed.indexOf("=");
        if (idx === -1) continue;
        const key = trimmed.slice(0, idx).trim();
        let value = trimmed.slice(idx + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = value;
    }
}
loadEnvLocal();

// ---- CHANGE THESE to your own admin login credentials ----
const ADMIN_EMAIL = "leviofficial009@gmail.com";
const ADMIN_PASSWORD = "Leviofficial#009";
const ADMIN_NAME = "Platform Admin";

const AdminSchema = new mongoose.Schema(
    {
        email: { type: String, required: true, unique: true },
        password: { type: String, required: true },
        name: { type: String },
        role: { type: String, default: "super_admin" },
        otp_hash: { type: String },
        otp_expiry: { type: Date },
        otp_purpose: { type: String, enum: ["PASSWORD_RESET"] },
    },
    { timestamps: true }
);

async function main() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        console.error("MONGODB_URI is not set. Add it to your .env.local first.");
        process.exit(1);
    }

    await mongoose.connect(uri);
    console.log("Connected to MongoDB.");

    const Admin = mongoose.models.Admin || mongoose.model("Admin", AdminSchema);
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);

    const existing = await Admin.findOne({ email: ADMIN_EMAIL });
    if (existing) {
        existing.password = hashedPassword;
        existing.name = ADMIN_NAME;
        await existing.save();
        console.log(`Updated existing admin account: ${ADMIN_EMAIL}`);
    } else {
        await Admin.create({
            email: ADMIN_EMAIL,
            password: hashedPassword,
            name: ADMIN_NAME,
            role: "super_admin",
        });
        console.log(`Created new admin account: ${ADMIN_EMAIL}`);
    }

    console.log(`\nLog in at /admin/login with:`);
    console.log(`  Email:    ${ADMIN_EMAIL}`);
    console.log(`  Password: ${ADMIN_PASSWORD}`);

    await mongoose.disconnect();
}

main().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
});
