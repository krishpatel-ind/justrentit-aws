# EC2 app server (optional, gated by var.enable_ec2, default false).
#
# One t3.micro running the Next.js app in Docker on port 80.
# Cost while RUNNING (ap-southeast-2, approx): instance ~$8/mo +
# public IPv4 ~$3.60/mo + 20GB gp3 EBS ~$1.60/mo = ~$12-13/mo from credits.
# STOPPED: only EBS ~$1.60/mo (public IPv4 is released on stop unless an
# Elastic IP is attached). Stop it during breaks to save credits.
#
# Secrets: NEVER put app secrets in user_data or Terraform variables —
# user_data is visible in the EC2 console and stored in state. The operator
# creates /opt/justrentit/.env manually on the instance (SSM Session
# Manager or SSH). S3 access comes from the IAM instance role, so no
# AWS access keys exist on the server at all.

data "aws_vpc" "default" {
  count   = var.enable_ec2 ? 1 : 0
  default = true
}

data "aws_subnets" "default" {
  count = var.enable_ec2 ? 1 : 0
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default[0].id]
  }
  filter {
    name   = "default-for-az"
    values = ["true"]
  }
}

# Latest Amazon Linux 2023 AMI, maintained by AWS via public SSM parameter.
data "aws_ssm_parameter" "al2023_ami" {
  count = var.enable_ec2 ? 1 : 0
  name  = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

resource "aws_security_group" "app" {
  count       = var.enable_ec2 ? 1 : 0
  name        = "${var.project_name}-app-sg"
  description = "JustRentIt app: HTTP/HTTPS from anywhere, SSH from admin IP only"
  vpc_id      = data.aws_vpc.default[0].id

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # Port 443 is open for future TLS (e.g. Caddy/nginx + Let's Encrypt with
  # a domain). The container currently serves HTTP on 80 only.
  ingress {
    description = "HTTPS (future TLS)"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # SSH only from the operator's own IP. Default admin_cidr is a placeholder that
  # matches nobody; set -var="admin_cidr=<your.public.ip>/32" to enable.
  # Preferred access is SSM Session Manager (no SSH needed at all).
  ingress {
    description = "SSH from admin IP only"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  egress {
    description = "All outbound (MongoDB Atlas, S3, package repos)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project_name}-app-sg" }
}

# --- IAM role for the instance: existing least-privilege S3 policy + SSM ---
resource "aws_iam_role" "app_ec2" {
  count = var.enable_ec2 ? 1 : 0
  name  = "${var.project_name}-app-ec2-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "app_s3" {
  count      = var.enable_ec2 ? 1 : 0
  role       = aws_iam_role.app_ec2[0].name
  policy_arn = aws_iam_policy.app.arn
}

# Lets the operator open a shell via SSM Session Manager (no SSH key, no open 22).
resource "aws_iam_role_policy_attachment" "ssm_core" {
  count      = var.enable_ec2 ? 1 : 0
  role       = aws_iam_role.app_ec2[0].name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

# Docker awslogs driver writes container logs to the existing log group.
resource "aws_iam_role_policy" "app_logs" {
  count = var.enable_ec2 ? 1 : 0
  name  = "${var.project_name}-app-logs"
  role  = aws_iam_role.app_ec2[0].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = ["logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams"]
      Resource = [
        aws_cloudwatch_log_group.app.arn,
        "${aws_cloudwatch_log_group.app.arn}:*",
      ]
    }]
  })
}

resource "aws_iam_instance_profile" "app" {
  count = var.enable_ec2 ? 1 : 0
  name  = "${var.project_name}-app-profile"
  role  = aws_iam_role.app_ec2[0].name
}

resource "aws_instance" "app" {
  count                  = var.enable_ec2 ? 1 : 0
  ami                    = data.aws_ssm_parameter.al2023_ami[0].value
  instance_type          = var.instance_type
  subnet_id              = data.aws_subnets.default[0].ids[0]
  vpc_security_group_ids = [aws_security_group.app[0].id]
  iam_instance_profile   = aws_iam_instance_profile.app[0].name
  key_name               = var.key_pair_name != "" ? var.key_pair_name : null

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
    encrypted   = true
  }

  # Require IMDSv2 (blocks SSRF credential theft via metadata endpoint).
  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }

  # Boot script: install Docker + git, clone the repo, build the image.
  # It does NOT start the app until /opt/justrentit/.env exists (secrets
  # are added manually afterwards, then scripts/deploy-ec2.sh is run).
  user_data = <<-EOT
    #!/bin/bash
    set -euxo pipefail
    dnf update -y
    dnf install -y docker git
    systemctl enable --now docker
    usermod -aG docker ec2-user
    mkdir -p /opt/justrentit
    if [ ! -d /opt/justrentit/app/.git ]; then
      git clone https://github.com/krishpatel-ind/justrentit-aws.git /opt/justrentit/app
    fi
    chown -R ec2-user:ec2-user /opt/justrentit
    cd /opt/justrentit/app
    docker build -t justrentit:latest .
    if [ -f /opt/justrentit/.env ]; then
      bash scripts/deploy-ec2.sh
    else
      echo "Create /opt/justrentit/.env then run: bash /opt/justrentit/app/scripts/deploy-ec2.sh" > /opt/justrentit/NEXT_STEPS.txt
    fi
  EOT

  tags = { Name = "${var.project_name}-app" }

  lifecycle {
    # A new AL2023 AMI release should not force-replace the server.
    ignore_changes = [ami]
  }
}

# Optional Elastic IP: stable public IP across stop/start.
# COST WARNING: ~$3.60/mo while attached, and it keeps charging even
# when the instance is stopped. Default off — without it, the public IP
# changes on every start (update MongoDB Atlas whitelist + NEXTAUTH_URL).
resource "aws_eip" "app" {
  count    = var.enable_ec2 && var.enable_elastic_ip ? 1 : 0
  domain   = "vpc"
  instance = aws_instance.app[0].id
  tags     = { Name = "${var.project_name}-app-eip" }
}
