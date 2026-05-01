terraform {
  required_version = ">= 1.5"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = {
      Project     = "corebase"
      Environment = var.environment
      ManagedBy   = "terraform"
      CostCenter  = "platform"
    }
  }
}

module "vpc" {
  source             = "../../modules/vpc"
  environment        = var.environment
  cidr               = var.vpc_cidr
  availability_zones = var.azs
}

module "eks" {
  source             = "../../modules/eks"
  environment        = var.environment
  cluster_name       = "corebase-${var.environment}"
  kubernetes_version = "1.29"
  vpc_id             = module.vpc.vpc_id
  subnet_ids         = module.vpc.private_subnet_ids
  node_groups = {
    general  = { instance_types = ["t3.medium"],  min = 2, max = 6,  desired = 3 }
    spot     = { instance_types = ["t3.medium", "t3a.medium"], min = 0, max = 10, desired = 2, capacity_type = "SPOT" }
    payments = { instance_types = ["m5.large"],   min = 2, max = 8,  desired = 3, taints = [{ key = "workload", value = "payments", effect = "NO_SCHEDULE" }] }
  }
}

module "rds" {
  source           = "../../modules/rds"
  environment      = var.environment
  identifier       = "corebase-${var.environment}-pg"
  engine_version   = "15.5"
  instance_class   = var.db_instance
  allocated_storage = 100
  vpc_id           = module.vpc.vpc_id
  subnet_ids       = module.vpc.db_subnet_ids
  multi_az         = var.environment == "prod"
}

output "cluster_endpoint" { value = module.eks.cluster_endpoint }
output "db_endpoint"      { value = module.rds.endpoint, sensitive = true }
