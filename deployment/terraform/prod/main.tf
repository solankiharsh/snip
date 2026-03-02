# DO NOT CHANGE THIS BLOCK
provider "aws" {
  region = "us-east-1"
  default_tags {
    tags = {
      organization = "deriv-ai"
    }
  }
}
# DO NOT CHANGE THIS BLOCK
terraform {
  required_version = ">= 1.0.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 4.0"
    }
  }

  backend "s3" {
    bucket = "deriv-ai-terraform-state"
    region = "us-east-1"            
  }
}


locals {
  images = jsondecode(var.images)
  # TODO put secret arn here - update with actual secret ARN when created
  secret_arn = ""
}

# replace with real name
# ecr_service_name should match the service name in docker-compose.yml
module "ecr_app" {
  source = "git@github.com:deriv-ai/shared-pipelines.git//terraform/modules/aws_ecr?ref=prod_v20250624_0"
  # DO NOT CHANGE THIS
  environment = "prod"
  # DO NOT CHANGE THIS
  service_name = var.service_name
  # replace with service name in docker-compose.yml if you have multi service in docker-compose.yml
  container_name = "app"
}

# You can add more ECR modules for additional services if needed
# module "ecr_backend" {
#   source = "git@github.com:deriv-ai/shared-pipelines.git//terraform/modules/aws_ecr?ref=prod_v20250624_0"
#   environment = "prod"
#   service_name = var.service_name
#   container_name = "backend"
# }

# EFS for Redis data persistence across deployments
module "prod_efs" {
  source = "git@github.com:deriv-ai/shared-pipelines.git//terraform/modules/aws_efs?ref=prod_v20250624_0"
  service_name = var.service_name # DO NOT CHANGE THIS
  environment  = "prod" # DO NOT CHANGE THIS
}

module "prod_service" {
  source                   = "git@github.com:deriv-ai/shared-pipelines.git//terraform/modules/aws_ecs?ref=prod_v20250624_0" # DO NOT CHANGE THIS
  service_name             = var.service_name  # DO NOT CHANGE THIS
  environment              = "prod"  # DO NOT CHANGE THIS
  service_count            = 1 # Snip runs as single instance (can scale if needed)
  cpu                      = "2048" # Snip app (1024) + Redis sidecar (1024) = 2048 total
  memory                   = "4096" # Snip app (2048) + Redis sidecar (2048) = 4096 total (minimum valid for 2048 CPU in Fargate)
  task_role_arn            = "arn:aws:iam::058264144981:role/deriv-ai-ecs-task-role" # DO NOT CHANGE THIS
  should_expose            = var.should_expose
  # EFS volume for Redis data persistence
  volumes                = [
    {
      name = "redis-data"
      efs_volume_configuration = {
        file_system_id     = module.prod_efs.efs_file_system_id
        root_directory     = "/"
        transit_encryption = "ENABLED"
      }
    }
  ]
  container_definitions    = [
    {
      # replace with service name  in docker-compose.yml
      name      = "app"
      image     = local.images["app"] # replace it with service name in docker-compose.yml
      essential = true # DO NOT CHANGE THIS
      # NOTE: Main container may need to write to volumes, non-main containers will by default be read-only
      # TODO: Change this only if necessary, if your application does not write to volumes
      readonlyRootFilesystem = false

      # TODO: Configure this based on your application if there is a command attribute in your docker-compose file
      # command = ["/bin/sh", "-c", "echo '<h1>Hello World</h1>'"]

      # TODO: Configure entrypoint if there is an entrypoint attribute in your docker-compose file
      # entrypoint = ["/bin/sh", "-c", "echo '<h1>Hello World</h1>'"]

      # Snip runs on port 8085
      # NOTE: For Fargate with awsvpc network mode, hostPort must match containerPort
      portMappings = [
        {
          containerPort = 8085
          hostPort      = 8085
        }
      ]
      # App depends on Redis container
      dependsOn = [
        {
          containerName = "redis"
          condition     = "HEALTHY"
        }
      ] 

      # Snip environment variables
      # Redis is accessible via localhost since it's in the same task
      environment = [
        {
          name  = "ENVIRONMENT"
          value = "prod"
        }
      ]

      # Snip health check - checks the welcome endpoint
      healthCheck = {
        command     = ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://localhost:8085/ || exit 1"]
        interval    = 30
        timeout     = 10
        retries     = 3
        startPeriod = 60
      }

      # TODO: If your application needs to write to volumes, uncomment the volumes section and add the volume name
      # mountPoints = [
      #   # {
      #   #   sourceVolume  = "app-data" # replace with the volume name you defined in volumes
      #   #   containerPath = "/app/data" # replace with the path in the container where you want to mount the volume
      #   # }
      # ]

      # Snip secrets from AWS Secrets Manager
      # Required secrets:
      # - BASE_URL: The public URL of the snip service (e.g., https://snip.example.com)
      # Optional secrets:
      # - REDIS_PASSWORD: Redis password if you want to secure Redis (leave empty if not using password)
      # NOTE: When you add secrets, it needs to be in the format ARN_FOR_YOUR_SECRET_IN_SECRETS_MANAGER:SECRET_NAME::
      # NOTE: Don't forget the :: at the end of the ARN
      secrets = [
        for secret_name in ["BASE_URL"] : {
          name      = secret_name
          valueFrom = "${local.secret_arn}:${secret_name}::"
        }
      ]
    },

    # Redis sidecar container - runs in the same ECS task with persistent storage
    {
      name      = "redis"
      image     = "redis:7-alpine"
      essential = false # App container is essential, Redis is supporting
      readonlyRootFilesystem = false

      # Enable Redis persistence with AOF (Append Only File) for durability
      # --appendonly yes: Enable AOF persistence
      # --appendfsync everysec: Sync to disk every second (good balance of performance/durability)
      command = ["redis-server", "--appendonly", "yes", "--appendfsync", "everysec", "--dir", "/data"]

      # Redis runs on port 6379
      portMappings = [
        {
          containerPort = 6379
          hostPort      = 6379
        }
      ]

      # Redis doesn't depend on other containers
      dependsOn = []

      # Redis environment variables
      environment = [
        {
          name  = "REDIS_PASSWORD"
          value = "" # Set via secrets if password is required
        }
      ]

      # Mount EFS volume for Redis data persistence
      mountPoints = [
        {
          sourceVolume  = "redis-data"
          containerPath = "/data"
        }
      ]

      # Redis health check
      healthCheck = {
        command     = ["CMD-SHELL", "redis-cli ping || exit 1"]
        interval    = 30
        timeout     = 10
        retries     = 3
        startPeriod = 30
      }

      # Redis secrets (if password is used)
      secrets = [
        for secret_name in [] : {
          name      = secret_name
          valueFrom = "${local.secret_arn}:${secret_name}::"
        }
      ]
    }

    # # add more containers here if needed
    # # the schema of each container definition must be the same as above
    # {
    #   # replace with service name  in docker-compose.yml
    #   name      = "backend"
    #   image     = local.images["backend"] # replace it with service name in docker-compose.yml
    #   essential = true # DO NOT CHANGE THIS
    #   readonlyRootFilesystem = false
    #   portMappings = [
    #     {
    #       containerPort = 8081
    #       hostPort      = 8081
    #     }
    #   ]
    #   # Add dependency on Redis container
    #   dependsOn = [] 
    # }
  ]
}
