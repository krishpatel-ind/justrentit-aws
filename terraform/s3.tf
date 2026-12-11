# Two buckets, both PRIVATE. Public property images are delivered only
# through CloudFront (Origin Access Control). Private documents
# (govt ID, dispute evidence) are NEVER on CloudFront and are accessed
# only via short-lived presigned URLs from the app.

resource "aws_s3_bucket" "public_images" {
  bucket = "${var.project_name}-public-images-${var.bucket_suffix}"
}

resource "aws_s3_bucket" "private_documents" {
  bucket = "${var.project_name}-private-documents-${var.bucket_suffix}"
}

resource "aws_s3_bucket_public_access_block" "public_images" {
  bucket                  = aws_s3_bucket.public_images.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_public_access_block" "private_documents" {
  bucket                  = aws_s3_bucket.private_documents.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "public_images" {
  bucket = aws_s3_bucket.public_images.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_versioning" "private_documents" {
  bucket = aws_s3_bucket.private_documents.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "public_images" {
  bucket = aws_s3_bucket.public_images.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "private_documents" {
  bucket = aws_s3_bucket.private_documents.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

# Old versions of private documents expire after 90 days.
resource "aws_s3_bucket_lifecycle_configuration" "private_documents" {
  bucket = aws_s3_bucket.private_documents.id
  rule {
    id     = "expire-old-versions"
    status = "Enabled"
    filter {}
    noncurrent_version_expiration { noncurrent_days = 90 }
    abort_incomplete_multipart_upload { days_after_initiation = 7 }
  }
}
