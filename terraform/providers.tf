terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  # State: local for learning. For a team/production, move state to an
  # S3 backend with DynamoDB locking and NEVER commit *.tfstate to Git.
}

provider "aws" {
  region = var.aws_region
  # No credentials here. Terraform uses your local AWS CLI profile /
  # environment / IAM role. Never hardcode access keys in .tf files.
}
