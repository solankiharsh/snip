ARG GO_VERSION=1.21

# Frontend builder stage
FROM node:18-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Go builder stage
FROM golang:${GO_VERSION}-alpine AS builder
RUN apk update && apk add gcc libc-dev make git
WORKDIR /snip/
COPY ./ ./
ENV CGO_ENABLED=0 GOOS=linux
RUN make build

# Final deploy stage
FROM alpine:latest AS deploy
RUN apk --no-cache add bash ca-certificates
WORKDIR /snip/
COPY --from=builder /snip/templates ./templates
COPY --from=builder /snip/snip.bin /snip/config.toml.sample ./
COPY --from=frontend-builder /frontend/dist ./frontend/dist
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && mkdir -p /etc/snip && cp config.toml.sample /etc/snip/config.toml
# Define data volumes
VOLUME ["/etc/snip"]
# Entrypoint sets SERVER_ADDRESS from PORT (Railway / PaaS) then runs the binary
EXPOSE 8085
CMD ["./docker-entrypoint.sh"]
