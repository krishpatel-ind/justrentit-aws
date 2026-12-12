variable "aws_region" {
  description = "AWS region for the buckets (CloudFront is global)"
  type        = string
  default     = "ap-south-1" # Mumbai; change to your account's region
}

variable "project_name" {
  description = "Prefix used in resource names"
  type        = string
  default     = "justrentit"
}

variable "bucket_suffix" {
  description = "Unique suffix so bucket names are globally unique, e.g. your initials + numbers"
  type        = string
  default     = "change-me-1234"
}

variable "create_iam_user" {
  description = "Create a dedicated IAM user for the app (only if not using an IAM role). Prefer a role on ECS/EC2."
  type        = bool
  default     = false
}

variable "create_budget_alarm" {
  description = "Create an AWS Budget with email alert"
  type        = bool
  default     = false
}

variable "budget_alert_email" {
  description = "Email for budget alerts (required if create_budget_alarm is true)"
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  description = "Monthly budget limit in USD for the alarm"
  type        = number
  default     = 5
}

variable "enable_ec2" {
  description = "Create the EC2 app server (t3.micro + Docker). COST: ~$12-13/mo from credits while running, ~$1.60/mo stopped (EBS only). Default false = no compute cost."
  type        = bool
  default     = false
}

variable "instance_type" {
  description = "EC2 instance type for the app server. t3.micro (2 vCPU burstable, 1GB RAM) is enough for the demo; Docker build may be slow but works."
  type        = string
  default     = "t3.micro"
}

variable "admin_cidr" {
  description = "Your public IP as /32 for SSH, e.g. 203.0.113.7/32. Default placeholder matches nobody. NEVER use 0.0.0.0/0. SSM Session Manager works without SSH."
  type        = string
  default     = "127.0.0.1/32"

  validation {
    condition     = var.admin_cidr != "0.0.0.0/0"
    error_message = "admin_cidr must not be 0.0.0.0/0 — SSH must never be open to the world. Use your own IP as /32."
  }
}

variable "key_pair_name" {
  description = "Optional existing EC2 key pair name for SSH. Empty = no SSH key; use SSM Session Manager instead (recommended)."
  type        = string
  default     = ""
}

variable "enable_elastic_ip" {
  description = "Attach an Elastic IP for a stable public address. COST WARNING: ~$3.60/mo, charged even when instance is stopped. Default false."
  type        = bool
  default     = false
}
