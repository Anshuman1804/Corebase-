terraform {
  backend "s3" {
    bucket         = "corebase-tfstate-prod"
    key            = "platform/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "corebase-tflock-prod"
    encrypt        = true
  }
}

variable "environment" { default = "prod" }
variable "region"      { default = "us-east-1" }
variable "vpc_cidr"    { default = "10.10.0.0/16" }
variable "azs"         { default = ["us-east-1a", "us-east-1b", "us-east-1c"] }
variable "db_instance" { default = "db.r6g.xlarge" }
