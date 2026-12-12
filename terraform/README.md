# JustRentIt Terraform

Creates: two **private** S3 buckets (public property images + private
documents), a CloudFront distribution with Origin Access Control in front
of the **public-images bucket only**, a least-privilege IAM policy for the
app, and a CloudWatch log group. Optional: IAM user, budget alarm.

Private documents (govt ID, dispute evidence) are never on CloudFront.
The app serves them via short-lived presigned URLs after auth checks.

## Commands

```bash
terraform init      # download providers, set up the working directory
terraform fmt       # format .tf files
terraform validate  # check syntax/configuration (no AWS calls)
terraform plan      # preview exactly what will be created/changed
terraform apply     # create the resources (asks for confirmation)
terraform destroy   # delete everything Terraform created here
```

Before `apply`: set a unique `bucket_suffix` (bucket names are globally
unique), confirm `aws_region` matches your account, and read the plan.

After `apply`, copy the outputs into `.env.local`:
`S3_PUBLIC_BUCKET_NAME`, `S3_PRIVATE_BUCKET_NAME`, `CLOUDFRONT_DOMAIN`.

## State warning

State (`*.tfstate`) records real resource IDs and can contain sensitive
values. It is gitignored here — never commit it, never share it. Local
state is fine for learning; for a team, use an S3 backend with DynamoDB
locking. Losing state means Terraform forgets what it created.

## Cost notes

S3 storage/requests and CloudFront transfer are pay-as-you-go beyond any
free allowances; a small demo is typically cents, but **nothing here is
guaranteed free**. Enable `create_budget_alarm` for an email alert, and
run `terraform destroy` when you stop using it.

> Status: S3 + CloudFront + IAM applied 2026-12-12 (free-plan project,
> ap-southeast-2). EC2 below is code-only until `enable_ec2=true` is
> planned, reviewed, and approved.

## EC2 app server (optional, `enable_ec2`)

One `t3.micro` (Amazon Linux 2023) running the app in Docker on port 80,
in the **default VPC**. IAM instance role carries the least-privilege S3
policy — no access keys on the server, so uploads never hit expired
tokens. Container logs go to the `/justrentit/app` CloudWatch log group.

**Honest cost (credits, ap-southeast-2):** running 24x7 ≈ **$12–13/mo**
(instance ~$8 + public IPv4 ~$3.60 + 20GB gp3 ~$1.60). **Stopped ≈
$1.60/mo** (EBS only; the auto-assigned public IPv4 is released).
Elastic IP (`enable_elastic_ip`, default off) adds ~$3.60/mo and charges
even while stopped — only enable it if a stable IP is worth it.

### Deploy steps

1. Plan with EC2 on (creates nothing yet), review, then apply:
   ```powershell
   terraform plan  -var="aws_region=ap-southeast-2" -var="bucket_suffix=krish-5877" -var="enable_ec2=true"
   terraform apply -var="aws_region=ap-southeast-2" -var="bucket_suffix=krish-5877" -var="enable_ec2=true"
   ```
   Expect **7 to add** (security group, IAM role, 2 policy attachments,
   logs policy, instance profile, instance), 0 to destroy.
2. Note the outputs: `ec2_public_ip`, `app_url`, `ec2_instance_id`.
3. **MongoDB Atlas**: add the EC2 public IP to the cluster's Network
   Access whitelist, or the app cannot reach the database.
4. Wait ~3–5 min for first boot (Docker install + image build).
5. Open a shell via **SSM Session Manager** (EC2 console → instance →
   Connect → Session Manager; no SSH key needed). Create the env file —
   copy values from your local `.env.local`, changing `NEXTAUTH_URL` to
   the `app_url` output. Never commit this file anywhere:
   ```bash
   sudo mkdir -p /opt/justrentit
   sudo nano /opt/justrentit/.env
   ```
   Required keys: `MONGODB_URI`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`
   (= app_url), `ADMIN_TOKEN_SECRET`, `S3_PUBLIC_BUCKET_NAME`,
   `S3_PRIVATE_BUCKET_NAME`, `CLOUDFRONT_DOMAIN`,
   `AWS_S3_REGION=ap-southeast-2`, plus Razorpay/email keys if used.
   Do **not** set `S3_ACCESS_KEY`/`S3_SECRET_ACCESS_KEY` — the IAM role
   provides credentials automatically.
6. Start the app:
   ```bash
   sudo bash /opt/justrentit/app/scripts/deploy-ec2.sh
   ```
7. Open `app_url` in the browser. Redeploy after code changes by
   re-running the same script (it does `git pull` + rebuild + restart).

### Stop/start to save credits

```powershell
aws ec2 stop-instances  --instance-ids <ec2_instance_id> --region ap-southeast-2
aws ec2 start-instances --instance-ids <ec2_instance_id> --region ap-southeast-2
```
Without an Elastic IP the public IP **changes on start**: update the
Atlas whitelist and `NEXTAUTH_URL` in `/opt/justrentit/.env`, then rerun
the deploy script. The container has `--restart unless-stopped`, so it
comes back on its own after start once deployed once.

### Risks / notes

- Free-plan projects list EC2 as available, but instance-type/region
  quotas can still refuse a launch — a failed apply is recoverable via
  Terraform state, nothing is lost.
- HTTP only until a domain + TLS (443 is open in the security group for
  that future step). NextAuth cookies work over HTTP on an IP, but do
  not treat this as production-grade until HTTPS exists.
- SSH is locked to `admin_cidr` (placeholder default = nobody). Set it
  to your own `/32` only if you want SSH; SSM is preferred.
