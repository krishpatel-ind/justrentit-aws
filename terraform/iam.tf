# Least-privilege policy for the application: only the prefixes it uses.
data "aws_iam_policy_document" "app" {
  statement {
    sid       = "PublicImages"
    effect    = "Allow"
    actions   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.public_images.arn}/property-images/*"]
  }
  statement {
    sid       = "PrivateDocuments"
    effect    = "Allow"
    actions   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
    resources = [
      "${aws_s3_bucket.private_documents.arn}/landlord-identity/*",
      "${aws_s3_bucket.private_documents.arn}/disputes/*",
    ]
  }
}

resource "aws_iam_policy" "app" {
  name        = "${var.project_name}-app-s3-policy"
  description = "JustRentIt app: scoped S3 access to its own prefixes only"
  policy      = data.aws_iam_policy_document.app.json
}

# Preferred: attach aws_iam_policy.app to the ECS task role / EC2 role.
# Only enable this user if the app runs outside AWS and truly needs keys.
resource "aws_iam_user" "app" {
  count = var.create_iam_user ? 1 : 0
  name  = "${var.project_name}-app"
}

resource "aws_iam_user_policy_attachment" "app" {
  count      = var.create_iam_user ? 1 : 0
  user       = aws_iam_user.app[0].name
  policy_arn = aws_iam_policy.app.arn
}
