import { getServerSession } from "next-auth/next";
import { authOptions } from "../../utils/authOptions";
import { getVerifiedAdmin } from "../../utils/adminAuth";
import { getPrivateObjectUrl } from "../../lib/s3";
import dbConnect from "../../utils/db";
import User from "../../models/User";

// Authenticated access to private documents (govt ID, dispute evidence).
// Redirects to a 5-minute presigned S3 URL. Never public, never CloudFront.
export default async function handler(req, res) {
    if (req.method !== "GET") return res.status(405).json({ message: "Method not allowed" });
    const key = String(req.query.key || "");
    if (!(key.startsWith("landlord-identity/") || key.startsWith("disputes/")) || key.includes("..")) {
        return res.status(400).json({ message: "Invalid file key" });
    }
    const session = await getServerSession(req, res, authOptions);
    const admin = session?.user?.id ? null : await getVerifiedAdmin(req);
    if (!session?.user?.id && !admin) return res.status(401).json({ message: "Login required" });
    // Govt ID: only its owner or an admin. Dispute evidence: logged-in user/admin.
    if (key.startsWith("landlord-identity/") && !admin) {
        await dbConnect();
        const owner = await User.findById(session.user.id).select("govt_id_image");
        if (!owner || owner.govt_id_image !== key) {
            return res.status(403).json({ message: "Forbidden" });
        }
    }
    try {
        const url = await getPrivateObjectUrl(key, 300);
        res.setHeader("Cache-Control", "no-store");
        return res.redirect(302, url);
    } catch (error) {
        console.error("Private file error:", error);
        return res.status(500).json({ message: "Could not access file" });
    }
}
