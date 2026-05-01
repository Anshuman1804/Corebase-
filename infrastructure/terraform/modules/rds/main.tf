variable "environment"       { type = string }
variable "identifier"        { type = string }
variable "engine_version"    { type = string }
variable "instance_class"    { type = string }
variable "allocated_storage" { type = number, default = 100 }
variable "vpc_id"            { type = string }
variable "subnet_ids"        { type = list(string) }
variable "multi_az"          { type = bool, default = false }

resource "aws_db_subnet_group" "this" {
  name       = var.identifier
  subnet_ids = var.subnet_ids
}

resource "aws_security_group" "rds" {
  vpc_id = var.vpc_id
  name   = "${var.identifier}-sg"
  ingress {
    from_port = 5432; to_port = 5432; protocol = "tcp"; cidr_blocks = ["10.0.0.0/8"]
  }
  egress { from_port = 0; to_port = 0; protocol = "-1"; cidr_blocks = ["0.0.0.0/0"] }
}

resource "aws_db_instance" "this" {
  identifier              = var.identifier
  engine                  = "postgres"
  engine_version          = var.engine_version
  instance_class          = var.instance_class
  allocated_storage       = var.allocated_storage
  storage_encrypted       = true
  multi_az                = var.multi_az
  db_subnet_group_name    = aws_db_subnet_group.this.name
  vpc_security_group_ids  = [aws_security_group.rds.id]
  deletion_protection     = var.environment == "prod"
  backup_retention_period = var.environment == "prod" ? 30 : 7
  performance_insights_enabled = true
  monitoring_interval     = 30
  skip_final_snapshot     = var.environment != "prod"
  username                = "corebase"
  manage_master_user_password = true
}

output "endpoint" { value = aws_db_instance.this.endpoint }
