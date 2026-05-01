terraform {
  backend "s3" {
    bucket         = "corebase-tfstate-staging"
    key            = "platform/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "corebase-tflock-staging"
    encrypt        = true
  }
}

module "platform" {
  source       = "../prod"
  environment  = "staging"
  vpc_cidr     = "10.20.0.0/16"
  db_instance  = "db.t3.medium"
}
