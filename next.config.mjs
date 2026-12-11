/** @type {import('next').NextConfig} */
// Image hosts are built from env so only OUR bucket / CloudFront domain is
// allowed (previously "**.amazonaws.com" allowed any AWS bucket).
const remotePatterns = [{ protocol: 'https', hostname: 'images.unsplash.com' }];
if (process.env.CLOUDFRONT_DOMAIN) {
  remotePatterns.push({ protocol: 'https', hostname: process.env.CLOUDFRONT_DOMAIN });
}
const publicBucket = process.env.S3_PUBLIC_BUCKET_NAME || process.env.S3_BUCKET_NAME;
const region = process.env.AWS_S3_REGION || process.env.AWS_REGION;
if (publicBucket && region) {
  remotePatterns.push({ protocol: 'https', hostname: `${publicBucket}.s3.${region}.amazonaws.com` });
}

const nextConfig = {
  reactStrictMode: true,
  compress: true,
  output: 'standalone', // for the Docker image
  images: { remotePatterns },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-DNS-Prefetch-Control', value: 'on' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        { key: 'X-XSS-Protection', value: '1; mode=block' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
      ],
    },
  ],
};

export default nextConfig;
