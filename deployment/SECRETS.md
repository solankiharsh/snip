# AWS Secrets Manager Configuration for Snip

## Overview

Snip uses AWS Secrets Manager to store sensitive configuration values. Redis is deployed as a sidecar container in the same ECS task, so it's accessible via `localhost:6379`.

## Required Secrets

### 1. BASE_URL (Required)
- **Description**: The public URL where the snip service will be accessible
- **Example**: 
  - Dev: `https://snip-dev.deriv-ai-dev.example.com`
  - Prod: `https://snip.deriv-ai-prod.example.com`
- **Usage**: Used by the application to generate short URL responses with the correct base URL

## Optional Secrets

### 2. GOOGLE_API_KEY (Optional)
- **Description**: Google API key for Gemini AI integration (used for generating quirky descriptions)
- **Example**: `AIzaSyBP-2Hp7DjBcZpqqKx4MV8ouGSPFftCccc`
- **Usage**: Enables AI-powered quirky description generation when creating short URLs. If not set, the system falls back to pre-defined theme descriptions.
- **Note**: This is optional - the service works without it, but quirky descriptions will use fallback text instead of AI-generated content.

### 3. REDIS_PASSWORD (Optional)
- **Description**: Password for Redis authentication (if you want to secure Redis)
- **Example**: `your-secure-redis-password`
- **Usage**: If set, Redis will require authentication. Leave empty if not using password.
- **Note**: Since Redis is in the same ECS task and not exposed externally, password is optional but recommended for production.

## Redis Configuration

### Network Configuration
- **Address**: `localhost:6379` (since Redis runs as a sidecar in the same ECS task)
- **Access**: Redis is only accessible within the ECS task, not exposed externally
- **Connection**: The app container connects to Redis via localhost since they share the same task network

### Configuration in config.toml
The application reads Redis configuration from `config.toml`:
```toml
[cache]
address = "localhost:6379"  # localhost since Redis is in same task
password = ""               # Set via REDIS_PASSWORD secret if needed
max_active = 500
max_idle = 100
timeout = 6000
```

## Setting Up Secrets in AWS Secrets Manager

### Step 1: Create the Secret
1. Go to AWS Secrets Manager in the AWS Console
2. Click "Store a new secret"
3. Select "Other type of secret"
4. Add the following key-value pairs:
   - `BASE_URL`: Your service URL (e.g., `https://snip-dev.example.com`)
   - `GOOGLE_API_KEY`: (Optional) Your Google API key for Gemini AI integration
   - `REDIS_PASSWORD`: (Optional) Your Redis password or leave empty

### Step 2: Configure Secret Name
- **Format**: `deriv-ai/{environment}/snip`
- **Examples**:
  - Dev: `deriv-ai/dev/snip`
  - Prod: `deriv-ai/prod/snip`

### Step 3: Update Terraform
After creating the secret, update the `secret_arn` in terraform files:
- `deployment/terraform/dev/main.tf`
- `deployment/terraform/prod/main.tf`

```hcl
locals {
  images = jsondecode(var.images)
  secret_arn = "arn:aws:secretsmanager:us-east-1:058264144981:secret:deriv-ai/dev/snip-XXXXXX"
}
```

### Step 4: Update Secrets List
The secrets are already configured in terraform to pull from Secrets Manager:
- `BASE_URL` is included in the secrets list (required)
- `GOOGLE_API_KEY` can be added to the secrets list if you want AI-powered descriptions (optional)
- `REDIS_PASSWORD` can be added if you're using password authentication (optional)

To add `GOOGLE_API_KEY` to terraform, update the secrets array in `deployment/terraform/dev/main.tf` and `deployment/terraform/prod/main.tf`:

```hcl
secrets = [
  for secret_name in ["BASE_URL", "GOOGLE_API_KEY"] : {
    name      = secret_name
    valueFrom = "${local.secret_arn}:${secret_name}::"
  }
]
```

## ECS Task Configuration

### Container Architecture
- **App Container**: Main snip application (port 8085)
- **Redis Container**: Sidecar Redis instance (port 6379)
- **Network**: Both containers share the same task network (localhost communication)

### Resource Allocation
- **Dev**: 
  - CPU: 1024 (512 for app + 512 for Redis)
  - Memory: 1536 MB (1024 for app + 512 for Redis)
- **Prod**: 
  - CPU: 2048 (1024 for app + 1024 for Redis)
  - Memory: 3072 MB (2048 for app + 1024 for Redis)

### Health Checks
- **App**: Checks `http://localhost:8085/`
- **Redis**: Checks `redis-cli ping`

## Environment Variables

The following environment variables are set in the ECS task:
- `ENVIRONMENT`: `dev` or `prod`

Secrets from AWS Secrets Manager are injected as environment variables:
- `BASE_URL`: From Secrets Manager (required)
- `GOOGLE_API_KEY`: From Secrets Manager (optional, enables AI descriptions)
- `REDIS_PASSWORD`: From Secrets Manager (if configured)

## Notes

1. **Redis Persistence**: Redis data is ephemeral (lost when task restarts). If you need persistence, consider using AWS ElastiCache or adding EFS volume support.

2. **Security**: Since Redis is only accessible within the ECS task, password authentication is optional but recommended for production environments.

3. **Scaling**: If you scale the service, each task instance will have its own Redis sidecar. Data is not shared between instances.

4. **Config File**: The `config.toml` file is mounted in the container at `/etc/snip/config.toml`. Ensure Redis address is set to `localhost:6379` in the config file.

