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

output "ec2_public_ip" {
  description = "EC2 public IP (null when enable_ec2 is false). Whitelist this in MongoDB Atlas."
  value       = try(aws_eip.app[0].public_ip, aws_instance.app[0].public_ip, null)
}

output "ec2_public_dns" {
  description = "EC2 public DNS name (null when enable_ec2 is false)"
  value       = try(aws_instance.app[0].public_dns, null)
}

output "app_url" {
  description = "App URL once deployed. Set NEXTAUTH_URL in /opt/justrentit/.env to this value."
  value       = try("http://${aws_eip.app[0].public_ip}", "http://${aws_instance.app[0].public_ip}", null)
}

output "ec2_instance_id" {
  description = "Instance ID for SSM Session Manager / stop-start commands"
  value       = try(aws_instance.app[0].id, null)
}
