# JustRentIt — Rental Marketplace (AWS + DevOps)

A full-stack rental marketplace: property listings with images, bookings,
landlord/renter accounts, Razorpay payments, dispute resolution with
evidence uploads, and an admin panel. Transformed into a production-style
cloud project with secure S3 storage, CloudFront delivery, Docker,
Terraform infrastructure, and GitHub Actions CI.

**Stack:** Next.js 16 (Pages Router) · React 19 · MongoDB/Mongoose ·
NextAuth · Razorpay · Tailwind CSS · AWS S3 + CloudFront · Docker ·
Terraform · GitHub Actions

> ****Deployment status:**** Deployed and verified live on AWS (ap-southeast-2)  
> on 2026-12-12 — EC2 t3.micro running the Dockerized app with an IAM  
> role, S3 + CloudFront image delivery, and a $5 budget alarm. The instance is stopped when idle to save credits
> 
> (~1.60/month disk vs ~$12–13/month running),so the demo URL is not always up.

## Architecture

```
                         ┌──────────────────────────────┐
   Browser ──HTTPS──────▶│  Next.js app (Docker)        │
                         │  pages + API routes          │
                         └──────┬───────────────┬───────┘
                                │               │
                          MongoDB          AWS SDK (IAM role)
                                                │
                    ┌───────────────────────────┴───────────────────┐
                    ▼                                               ▼
        ┌───────────────────────┐                       ┌───────────────────────┐
        │ S3 public-images      │                       │ S3 private-documents  │
        │ (private bucket)      │                       │ (private bucket)      │
        │ property-images/*     │                       │ landlord-identity/*   │
        └──────────┬────────────┘                       │ disputes/*            │
                   │ Origin Access Control              └──────────┬────────────┘
                   ▼                                               │ presigned URL
        ┌───────────────────────┐                                  │ (5 min, after
        │ CloudFront (CDN)      │                                  │  auth check)
        │ property photos only  │                                  ▼
        └───────────────────────┘                              Browser

   Terraform provisions buckets + CloudFront + IAM policy + log group.
   GitHub Actions runs lint, build, Docker build, terraform validate.
```

## Security design

- **Two private buckets.** Property photos live in the public-images
  bucket (still private — only CloudFront can read it, via Origin Access
  Control). Govt IDs and dispute evidence live in a separate
  private-documents bucket, **never** on CloudFront, served only through
  5-minute presigned URLs after session/admin authorization
  (`/api/private-file`).
- **Upload endpoint** (`/api/upload`) requires login for property/room
  (landlord role) and dispute uploads (user or verified admin); the
  pre-login govt-ID upload is rate-limited and private-only. Files are
  capped at 5 MB, MIME-whitelisted, and verified by magic bytes.
- **Unguessable keys:** objects are stored under UUID keys; original
  filenames are discarded. MongoDB stores keys for private documents.
- **Signed admin tokens:** HMAC-SHA256 with expiry, verified server-side
  plus a database check (replaces a forgeable unsigned cookie).
- **Least-privilege IAM:** the app policy allows Put/Get/Delete only on
  its own prefixes in the two buckets. Prefer an IAM role over access keys.
- Secrets live only in `.env.local` (gitignored). See `.env.example`.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in real values
npm run dev                  # http://localhost:3000
```

## Run with Docker

```bash
docker compose up --build    # app on :3000 + MongoDB with a volume
```

Compose overrides `MONGODB_URI` to the local `mongo` service; remove that
override in `docker-compose.yml` if you use MongoDB Atlas.

## Infrastructure (Terraform)

See [`terraform/README.md`](terraform/README.md). Short version:
`init → fmt → validate → plan → apply`, then copy the outputs
(`S3_PUBLIC_BUCKET_NAME`, `S3_PRIVATE_BUCKET_NAME`, `CLOUDFRONT_DOMAIN`)
into `.env.local`. Verify account service availability and cost before
`apply`; run `terraform destroy` to clean up.

## Environment variables

All names are documented with placeholders in [`.env.example`](.env.example):
database, NextAuth/admin secrets, AWS region + bucket names + CloudFront
domain, Razorpay, SMTP email, and Twilio.

## Resume bullets

- Transformed a Next.js rental marketplace into a cloud-native project:
  private S3 storage split by data sensitivity, CloudFront + Origin Access
  Control for image delivery, presigned URLs for identity/dispute documents.
- Hardened upload and admin authentication (role checks, magic-byte file
  validation, rate limiting, HMAC-signed admin tokens) after a security audit.
- Containerized the app (multi-stage Docker, standalone output, non-root)
  with Docker Compose for local MongoDB.
- Wrote Terraform for S3, CloudFront, IAM least-privilege, and CloudWatch,
  with GitHub Actions CI running lint, build, Docker, and Terraform validation.
