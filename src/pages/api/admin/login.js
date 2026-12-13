import dbConnect from "../../../utils/db";
import Admin from "../../../models/Admin";
import bcrypt from "bcryptjs";
import { serialize } from "cookie";
import rateLimit from "../../../utils/rateLimit";
import { getClientIp } from "../../../utils/clientIp";
import { createAdminToken } from "../../../utils/adminAuth";

const limiter = rateLimit({
    interval: 60 * 1000,
    uniqueTokenPerInterval: 500,
});

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' });

    try {
        const ip = getClientIp(req);
        await limiter.check(5, ip); // 5 login attempts per minute
    } catch {
        return res.status(429).json({ message: "Too many login attempts. Please try again later." });
    }

    await dbConnect();

    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password required' });
    }

    try {
        const admin = await Admin.findOne({ email });
        if (!admin) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isValid = await bcrypt.compare(password, admin.password);
        if (!isValid) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Set secure cookie
        const token = createAdminToken(admin);
        const cookie = serialize('admin_token', token, {
            httpOnly: true,
            secure: (process.env.NEXTAUTH_URL || '').startsWith('https://'), // Secure only on HTTPS; browsers drop Secure cookies over plain HTTP (e.g. EC2 demo)
            maxAge: 12 * 60 * 60, // matches signed-token expiry
            sameSite: 'lax', // Lax is better for top-level navigations
            path: '/'
        });

        res.setHeader('Set-Cookie', cookie);
        return res.status(200).json({ message: 'Login successful' });

    } catch (error) {
        console.error('Admin login error:', error);
        return res.status(500).json({ message: 'Internal Server Error' });
    }
}
