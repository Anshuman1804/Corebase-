terraform {
  backend "s3" {
    bucket         = "corebase-tfstate-dev"
    key            = "platform/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "corebase-tflock-dev"
    encrypt        = true
  }
}

module "platform" {
  source      = "../prod"
  environment = "dev"
  vpc_cidr    = "10.30.0.0/16"
  db_instance = "db.t3.micro"
}
