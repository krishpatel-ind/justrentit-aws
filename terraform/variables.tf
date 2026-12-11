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
