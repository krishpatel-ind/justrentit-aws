output "public_images_bucket" {
  description = "Set as S3_PUBLIC_BUCKET_NAME"
  value       = aws_s3_bucket.public_images.bucket
}

output "private_documents_bucket" {
  description = "Set as S3_PRIVATE_BUCKET_NAME"
  value       = aws_s3_bucket.private_documents.bucket
}

output "cloudfront_domain" {
  description = "Set as CLOUDFRONT_DOMAIN"
  value       = aws_cloudfront_distribution.public_images.domain_name
}

output "app_policy_arn" {
  description = "Attach to the app IAM role (ECS task role / EC2 role)"
  value       = aws_iam_policy.app.arn
}
