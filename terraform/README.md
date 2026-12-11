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
guaranteed free**. No EC2/ECS/load balancer/NAT gateway is created by
this configuration. Enable `create_budget_alarm` for an email alert, and
run `terraform destroy` when you stop using it.

> Status: this configuration has NOT been applied. AWS account/plan
> decision is still pending — verify service availability and cost in
> your actual account before `terraform apply`.
