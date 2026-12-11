import formidable from "formidable";
import fs from "fs";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../utils/authOptions";
import { getVerifiedAdmin } from "../../utils/adminAuth";
import rateLimit from "../../utils/rateLimit";
import { uploadFileToS3 } from "../../lib/s3";

export const config = { api: { bodyParser: false } };

const limiter = rateLimit({ interval: 60 * 1000, uniqueTokenPerInterval: 500 });
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"];
const DOC_MIMES = [...IMAGE_MIMES, "application/pdf"];

function sanitize(value, maxLen = 80) {
    return String(value || "").replace(/[^a-zA-Z0-9-_]/g, "_").slice(0, maxLen);
}

// Verify the file's magic bytes match its claimed MIME type,
// so a renamed script/executable cannot pass as an image.
function magicBytesMatch(filepath, mimetype) {
    const fd = fs.openSync(filepath, "r");
    const buf = Buffer.alloc(12);
    try { fs.readSync(fd, buf, 0, 12, 0); } finally { fs.closeSync(fd); }
    switch (mimetype) {
        case "image/jpeg": return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        case "image/png": return buf.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
        case "image/webp": return buf.subarray(0,4).toString() === "RIFF" && buf.subarray(8,12).toString() === "WEBP";
        case "application/pdf": return buf.subarray(0,4).toString() === "%PDF";
        default: return false;
    }
}

export default async function handler(req, res) {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });

    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
    try { await limiter.check(20, `upload:${ip}`); }
    catch { return res.status(429).json({ message: "Too many uploads. Please try again later." }); }

    let tempPath = null;
    try {
        const form = formidable({ maxFileSize: MAX_FILE_SIZE, maxFiles: 1, multiples: false });
        const [fields, files] = await form.parse(req);
        const type = fields.type?.[0];
        const file = files.file?.[0];
        if (!file) return res.status(400).json({ message: "No file uploaded" });
        tempPath = file.filepath;
        if (!["property", "room", "dispute", "landlord"].includes(type)) {
            return res.status(400).json({ message: "Invalid upload type" });
        }

        const session = await getServerSession(req, res, authOptions);
        let folderPath, visibility, allowedMimes;

        if (type === "property" || type === "room") {
            if (!session?.user?.id) return res.status(401).json({ message: "Login required" });
            if (!["landlord", "both"].includes(session.user.user_type)) {
                return res.status(403).json({ message: "Only landlords can upload property images" });
            }
            const propertyName = sanitize(fields.propertyName?.[0]);
            if (!propertyName) return res.status(400).json({ message: "Property name is required" });
            folderPath = `property-images/${propertyName}`;
            visibility = "public";
            allowedMimes = IMAGE_MIMES;
        } else if (type === "dispute") {
            const admin = session?.user?.id ? null : await getVerifiedAdmin(req);
            if (!session?.user?.id && !admin) return res.status(401).json({ message: "Login required" });
            const bookingId = sanitize(fields.bookingId?.[0], 64);
            if (!bookingId) return res.status(400).json({ message: "Booking ID is required" });
            folderPath = `disputes/${bookingId}`;
            visibility = "private";
            allowedMimes = DOC_MIMES;
        } else {
            // landlord: govt ID during signup, before an account/session exists.
            // Strictly rate-limited, validated, and stored private-only.
            try { await limiter.check(5, `landlord-id:${ip}`); }
            catch { return res.status(429).json({ message: "Too many uploads. Please try again later." }); }
            folderPath = "landlord-identity";
            visibility = "private";
            allowedMimes = DOC_MIMES;
        }

        if (!allowedMimes.includes(file.mimetype) || !magicBytesMatch(file.filepath, file.mimetype)) {
            return res.status(400).json({ message: "Only JPG, PNG, WebP images" + (visibility === "private" ? " or PDF documents" : "") + " are allowed" });
        }

        const result = await uploadFileToS3(file, folderPath, { visibility });
        return res.status(200).json({ key: result.key, url: result.url, visibility: result.visibility });
    } catch (error) {
        console.error("Upload error:", error);
        const tooLarge = error?.code === 1009 || /maxFileSize|maxTotalFileSize/i.test(error?.message || "");
        return res.status(tooLarge ? 413 : 500).json({ message: tooLarge ? "File too large (max 5 MB)" : "Upload failed" });
    } finally {
        if (tempPath) fs.promises.unlink(tempPath).catch(() => {});
    }
}
