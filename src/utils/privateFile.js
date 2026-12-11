// Stored private values are S3 keys (e.g. "disputes/<id>/<uuid>.jpg").
// Old values may still be full https URLs or base64 data URIs — keep working.
export function resolvePrivateSrc(value) {
    if (!value) return value;
    if (/^(https?:|data:|blob:|\/)/.test(value)) return value;
    return `/api/private-file?key=${encodeURIComponent(value)}`;
}
