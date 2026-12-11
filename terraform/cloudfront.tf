resource "aws_cloudfront_origin_access_control" "public_images" {
  name                              = "${var.project_name}-public-images-oac"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "public_images" {
  enabled = true
  comment = "JustRentIt public property images (private S3 origin via OAC)"

  origin {
    domain_name              = aws_s3_bucket.public_images.bucket_regional_domain_name
    origin_id                = "public-images-s3"
    origin_access_control_id = aws_cloudfront_origin_access_control.public_images.id
  }

  default_cache_behavior {
    target_origin_id       = "public-images-s3"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    forwarded_values {
      query_string = false
      cookies { forward = "none" }
    }
    min_ttl     = 0
    default_ttl = 86400
    max_ttl     = 31536000
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

# Only this CloudFront distribution may read the public-images bucket.
data "aws_iam_policy_document" "public_images_bucket" {
  statement {
    sid       = "AllowCloudFrontRead"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.public_images.arn}/*"]
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.public_images.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "public_images" {
  bucket = aws_s3_bucket.public_images.id
  policy = data.aws_iam_policy_document.public_images_bucket.json
}
