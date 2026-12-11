import crypto from "crypto";
import dbConnect from "./db";
import Admin from "../models/Admin";

// Signed admin token: base64url(payload).base64url(HMAC-SHA256(payload))
// Replaces the old unsigned JSON cookie, which anyone could forge.
const EXPIRY_SECONDS = 12 * 60 * 60; // 12 hours

function getSecret() {
    const secret = process.env.ADMIN_TOKEN_SECRET || process.env.NEXTAUTH_SECRET;
    if (!secret) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("ADMIN_TOKEN_SECRET (or NEXTAUTH_SECRET) must be set in production");
        }
        return "dev-only-insecure-secret-change-me";
    }
    return secret;
}

function sign(payloadB64) {
    return crypto.createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

export function createAdminToken(admin) {
    const payload = {
        id: admin._id.toString(),
        email: admin.email,
        role: admin.role || "admin",
        exp: Math.floor(Date.now() / 1000) + EXPIRY_SECONDS,
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${payloadB64}.${sign(payloadB64)}`;
}

export function verifyAdminToken(token) {
    if (!token || typeof token !== "string") return null;
    const [payloadB64, signature] = token.split(".");
    if (!payloadB64 || !signature) return null;
    const expected = sign(payloadB64);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
        const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
        if (!payload.email || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
        return payload;
    } catch {
        return null;
    }
}

// Returns the Admin document if the request carries a valid signed
// admin_token cookie AND that admin still exists in the database.
export async function getVerifiedAdmin(req) {
    const payload = verifyAdminToken(req.cookies?.admin_token);
    if (!payload) return null;
    await dbConnect();
    const admin = await Admin.findOne({ email: payload.email });
    return admin || null;
}
