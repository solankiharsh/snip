# Cloudflare Tunnel Configuration for Snip

## Port Configuration

For Cloudflare tunnel setup, use the following port information:

### Application Port
- **Container Port**: `8085`
- **Service Discovery Endpoint**: `http://snip.deriv-ai-dev:8085` (for dev)
- **Service Discovery Endpoint**: `http://snip.deriv-ai-prod:8085` (for prod)

## Cloudflare Tunnel Configuration

When setting up the Cloudflare tunnel via the dashboard, configure:

### Development Environment
- **Service URL**: `http://snip.deriv-ai-dev:8085`
- **Public Hostname**: `snip-dev.deriv.ai` (or as configured by DevOps)
- **Port**: `8085`

### Production Environment
- **Service URL**: `http://snip.deriv-ai-prod:8085`
- **Public Hostname**: `snip.deriv.ai` (or as configured by DevOps)
- **Port**: `8085`

## Important Notes

1. **Dynamic Port Mapping**: The Terraform configuration uses `hostPort = 0` for dynamic port mapping, which is required for ECS service discovery.

2. **Service Discovery Format**: The ECS service discovery endpoint format is:
   ```
   http://{service-name}.{namespace}:{containerPort}
   ```
   For snip:
   - Service name: `snip`
   - Namespace: `deriv-ai-dev` (dev) or `deriv-ai-prod` (prod)
   - Container port: `8085`

3. **Cloudflare Tunnel Setup**: 
   - The tunnel should route traffic to the service discovery endpoint
   - Use port `8085` in the tunnel configuration
   - The tunnel will handle SSL termination and routing

4. **DNS Configuration**: 
   - DevOps team will create CNAME records pointing to the tunnel
   - Example: `snip-dev.deriv.ai → {tunnel-id}.cfargotunnel.com`

## What to Provide to DevOps Team

When requesting Cloudflare tunnel setup, provide:

1. **Service Name**: `snip`
2. **Environment**: `dev` and/or `prod`
3. **Port**: `8085`
4. **Service Discovery Endpoint**: 
   - Dev: `http://snip.deriv-ai-dev:8085`
   - Prod: `http://snip.deriv-ai-prod:8085`
5. **Public Hostnames** (desired):
   - Dev: `snip-dev.deriv.ai` (or as per your naming convention)
   - Prod: `snip.deriv.ai` (or as per your naming convention)

## Verification

After tunnel setup, verify the configuration:

1. **Check tunnel status** in Cloudflare dashboard
2. **Test the public URL**:
   ```bash
   curl https://snip-dev.deriv.ai/
   ```
3. **Verify health check endpoint** (if implemented):
   ```bash
   curl https://snip-dev.deriv.ai/health
   ```

## Troubleshooting 502 Bad Gateway

If you're getting a 502 Bad Gateway error, check the following:

### 1. Verify ECS Service is Running
- Check AWS ECS Console → Clusters → `deriv-ai-dev` → Services → `snip`
- Ensure at least one task is running and healthy
- Check task logs for any startup errors

### 2. Verify Service Discovery Registration
- The service should be registered at: `snip.deriv-ai-dev:8085`
- Service discovery is automatically configured when `should_expose = true`
- Check Cloudflare tunnel can resolve the service discovery endpoint

### 3. Check Health Check
- The health check endpoint is: `http://localhost:8085/`
- Verify the app container is responding on port 8085
- Check health check logs in ECS task definition

### 4. Verify Port Configuration
- Container port: `8085`
- Host port: `0` (dynamic port mapping for service discovery)
- Cloudflare service URL: `http://snip.deriv-ai-dev:8085`

### 5. Common Issues

**Issue: Service not starting**
- Check ECS task logs for errors
- Verify secrets are correctly configured in AWS Secrets Manager
- Ensure BASE_URL secret exists and is valid

**Issue: Health check failing**
- The health check uses: `wget --no-verbose --tries=1 --spider http://localhost:8085/`
- Ensure the app responds to GET requests on `/`
- **CRITICAL**: The app must listen on `0.0.0.0:8085` (not `localhost:8085`) to be accessible via service discovery
- Update `config.toml` to have `address = "0.0.0.0:8085"` in the `[server]` section

**Issue: Service discovery not working**
- Verify `should_expose = true` in terraform variables
- Check service discovery namespace exists: `deriv-ai-dev`
- Ensure the service is registered in service discovery

### 6. Debugging Steps

1. **Check ECS Service Status**:
   ```bash
   # Via AWS CLI (if you have access)
   aws ecs describe-services --cluster deriv-ai-dev --services snip
   ```

2. **Check Task Logs**:
   - Go to ECS Console → Tasks → Select task → Logs tab
   - Look for startup errors or connection issues

3. **Test Service Discovery** (from within ECS task):
   ```bash
   # If you can exec into the container
   curl http://snip.deriv-ai-dev:8085/
   ```

4. **Verify Cloudflare Tunnel**:
   - Check tunnel status in Cloudflare dashboard
   - Verify the service URL matches: `http://snip.deriv-ai-dev:8085`
   - Check tunnel logs for connection errors

