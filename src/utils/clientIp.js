// Resolve the client IP for rate limiting.
//
// X-Forwarded-For is a client-supplied header: anyone can send a fake
// value and get a fresh rate-limit bucket on every request. It is only
// trustworthy when the app sits behind a reverse proxy that overwrites
// it (ALB, nginx, Cloudflare, ...). Set TRUST_PROXY=true ONLY in that
// setup. Direct deployments (e.g. EC2 serving HTTP itself) must leave
// it unset/false, and the socket address is used instead.
export function getClientIp(req) {
    if (process.env.TRUST_PROXY === "true") {
        const forwarded = req.headers["x-forwarded-for"];
        if (forwarded) {
            const first = String(forwarded).split(",")[0]?.trim();
            if (first) return first;
        }
    }
    return req.socket?.remoteAddress || "unknown";
}

export default getClientIp;
