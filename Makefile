# Snip URL Shortener - Makefile
# Quick access to all essential commands

.PHONY: help install setup build run dev test clean start stop restart status clear-cache clear-frontend-cache clear-browser-cache rebuild-ui refresh-ui

# Variables
BIN := snip.bin
FRONTEND_DIR := frontend
CONFIG := config.toml

# Colors for output
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

# Default target
.DEFAULT_GOAL := help

# Git info for versioning
HASH := $(shell git rev-parse --short HEAD 2>/dev/null || echo "unknown")
COMMIT_DATE := $(shell git show -s --format=%ci ${HASH} 2>/dev/null || echo "unknown")
BUILD_DATE := $(shell date '+%Y-%m-%d %H:%M:%S')
VERSION := ${HASH} (${COMMIT_DATE})

##@ Help

help: ## Display this help message
	@echo "$(GREEN)Snip URL Shortener - Available Commands$(NC)"
	@echo ""
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make $(YELLOW)<target>$(NC)\n"} /^[a-zA-Z_-]+:.*?##/ { printf "  $(YELLOW)%-20s$(NC) %s\n", $$1, $$2 } /^##@/ { printf "\n$(GREEN)%s$(NC)\n", substr($$0, 5) } ' $(MAKEFILE_LIST)

##@ Setup & Installation

install: install-backend install-frontend ## Install all dependencies (backend + frontend)
	@echo "$(GREEN)✓ All dependencies installed$(NC)"

install-backend: ## Install Go dependencies
	@echo "$(YELLOW)Installing Go dependencies...$(NC)"
	@go mod download
	@echo "$(GREEN)✓ Backend dependencies installed$(NC)"

install-frontend: ## Install frontend dependencies
	@echo "$(YELLOW)Installing frontend dependencies...$(NC)"
	@cd $(FRONTEND_DIR) && npm install
	@echo "$(GREEN)✓ Frontend dependencies installed$(NC)"

setup: install setup-redis setup-config ## Complete setup (install deps, setup Redis, create config)
	@echo "$(GREEN)✓ Setup complete!$(NC)"

setup-redis: ## Check and setup Redis
	@echo "$(YELLOW)Checking Redis...$(NC)"
	@if ! command -v redis-cli >/dev/null 2>&1; then \
		echo "$(YELLOW)Redis not found. Installing via Homebrew...$(NC)"; \
		brew install redis || echo "$(RED)Failed to install Redis. Please install manually.$(NC)"; \
	fi
	@if ! redis-cli ping >/dev/null 2>&1; then \
		echo "$(YELLOW)Starting Redis...$(NC)"; \
		brew services start redis || redis-server --daemonize yes || echo "$(RED)Failed to start Redis$(NC)"; \
		sleep 2; \
	fi
	@if redis-cli ping >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Redis is running$(NC)"; \
	else \
		echo "$(RED)✗ Redis is not running. Please start it manually.$(NC)"; \
	fi

setup-config: ## Create config.toml from sample if it doesn't exist
	@if [ ! -f $(CONFIG) ]; then \
		echo "$(YELLOW)Creating config.toml from sample...$(NC)"; \
		cp config.toml.sample $(CONFIG); \
		echo "$(GREEN)✓ Config file created$(NC)"; \
	else \
		echo "$(GREEN)✓ Config file already exists$(NC)"; \
	fi

##@ Backend

build: ## Build the backend binary
	@echo "$(YELLOW)Building backend...$(NC)"
	@go build -o $(BIN) -ldflags="-X 'main.buildVersion=${VERSION}' -X 'main.buildDate=${BUILD_DATE}'"
	@echo "$(GREEN)✓ Backend built: $(BIN)$(NC)"

run: build ## Build and run the backend server
	@echo "$(YELLOW)Starting backend server...$(NC)"
	@./$(BIN) --config $(CONFIG)

run-background: build ## Build and run backend in background
	@echo "$(YELLOW)Starting backend server in background...$(NC)"
	@./$(BIN) --config $(CONFIG) &
	@sleep 2
	@if curl -s http://localhost:8085/ >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Backend running on http://localhost:8085$(NC)"; \
	else \
		echo "$(RED)✗ Backend failed to start$(NC)"; \
	fi

test-backend: ## Run backend tests
	@echo "$(YELLOW)Running backend tests...$(NC)"
	@go test ./...
	@echo "$(GREEN)✓ Backend tests completed$(NC)"

##@ Frontend

dev-frontend: ## Start frontend development server
	@echo "$(YELLOW)Starting frontend dev server...$(NC)"
	@cd $(FRONTEND_DIR) && npm run dev

build-frontend: ## Build frontend for production
	@echo "$(YELLOW)Building frontend...$(NC)"
	@cd $(FRONTEND_DIR) && npm run build
	@echo "$(GREEN)✓ Frontend built in $(FRONTEND_DIR)/dist$(NC)"

preview-frontend: build-frontend ## Preview production build
	@echo "$(YELLOW)Starting preview server...$(NC)"
	@cd $(FRONTEND_DIR) && npm run preview

##@ Extension

build-extension: ## Package Chrome extension for distribution
	@echo "$(YELLOW)Packaging Chrome extension...$(NC)"
	@cd extension && zip -r ../lil-shortcuts-extension.zip . -x "*.git*" "*.DS_Store" "*.gitkeep" 2>/dev/null || \
		(cd extension && zip -r ../lil-shortcuts-extension.zip . -x "*.git*" "*.DS_Store" "*.gitkeep")
	@echo "$(GREEN)✓ Extension packaged: lil-shortcuts-extension.zip$(NC)"

##@ Services

start-redis: ## Start Redis server
	@echo "$(YELLOW)Starting Redis...$(NC)"
	@if command -v brew >/dev/null 2>&1; then \
		brew services start redis || redis-server --daemonize yes; \
	else \
		redis-server --daemonize yes; \
	fi
	@sleep 2
	@if redis-cli ping >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Redis started$(NC)"; \
	else \
		echo "$(RED)✗ Failed to start Redis$(NC)"; \
	fi

stop-redis: ## Stop Redis server
	@echo "$(YELLOW)Stopping Redis...$(NC)"
	@if command -v brew >/dev/null 2>&1; then \
		brew services stop redis || pkill redis-server; \
	else \
		pkill redis-server; \
	fi
	@echo "$(GREEN)✓ Redis stopped$(NC)"

status-redis: ## Check Redis status
	@if redis-cli ping >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Redis is running$(NC)"; \
		redis-cli info server | grep redis_version || true; \
	else \
		echo "$(RED)✗ Redis is not running$(NC)"; \
	fi

##@ Combined Commands

dev: setup-redis run-background dev-frontend ## Start everything for development (Redis + Backend + Frontend)
	@echo "$(GREEN)✓ Development environment started$(NC)"
	@echo "$(GREEN)  Backend: http://localhost:8085$(NC)"
	@echo "$(GREEN)  Frontend: http://localhost:3000$(NC)"

start: setup-redis run-background dev-frontend ## Alias for dev - start everything
	@echo "$(GREEN)✓ All services started$(NC)"

stop: ## Stop all services
	@echo "$(YELLOW)Stopping all services...$(NC)"
	@pkill -f $(BIN) || true
	@pkill -f "vite" || true
	@echo "$(GREEN)✓ All services stopped$(NC)"

restart: stop start ## Restart all services

status: ## Check status of all services
	@echo "$(YELLOW)Service Status:$(NC)"
	@echo ""
	@printf "Redis: "
	@if redis-cli ping >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Running$(NC)"; \
	else \
		echo "$(RED)✗ Not running$(NC)"; \
	fi
	@printf "Backend: "
	@if curl -s http://localhost:8085/ >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Running on http://localhost:8085$(NC)"; \
	else \
		echo "$(RED)✗ Not running$(NC)"; \
	fi
	@printf "Frontend: "
	@if curl -s http://localhost:3000 >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Running on http://localhost:3000$(NC)"; \
	else \
		echo "$(RED)✗ Not running$(NC)"; \
	fi

##@ Testing

test: test-backend ## Run all tests
	@echo "$(GREEN)✓ All tests completed$(NC)"

test-api: ## Test API endpoints
	@echo "$(YELLOW)Testing API endpoints...$(NC)"
	@echo -n "Welcome endpoint: "
	@curl -s http://localhost:8085/ | grep -q "welcome" && echo "$(GREEN)✓$(NC)" || echo "$(RED)✗$(NC)"
	@echo -n "Create short URL: "
	@RESPONSE=$$(curl -s -X POST http://localhost:8085/api/new -H 'Content-Type: application/json' -d '{"url":"https://example.com"}'); \
	if echo $$RESPONSE | grep -q "id"; then \
		echo "$(GREEN)✓$(NC)"; \
		ID=$$(echo $$RESPONSE | grep -o '"id":"[^"]*"' | cut -d'"' -f4); \
		echo "  Created ID: $$ID"; \
	else \
		echo "$(RED)✗$(NC)"; \
	fi

##@ Cleanup & Cache

clean: clean-backend clean-frontend ## Clean all build artifacts
	@echo "$(GREEN)✓ Cleanup complete$(NC)"

clean-backend: ## Clean backend build artifacts
	@echo "$(YELLOW)Cleaning backend...$(NC)"
	@go clean
	@rm -f $(BIN)
	@echo "$(GREEN)✓ Backend cleaned$(NC)"

clean-frontend: ## Clean frontend build artifacts
	@echo "$(YELLOW)Cleaning frontend...$(NC)"
	@cd $(FRONTEND_DIR) && rm -rf dist node_modules/.vite
	@echo "$(GREEN)✓ Frontend cleaned$(NC)"

clear-cache: clear-frontend-cache clear-browser-cache ## Clear all caches (frontend + browser instructions)
	@echo "$(GREEN)✓ Cache clearing complete$(NC)"

clear-frontend-cache: ## Clear frontend build cache and Vite cache
	@echo "$(YELLOW)Clearing frontend cache...$(NC)"
	@cd $(FRONTEND_DIR) && rm -rf dist node_modules/.vite .vite
	@echo "$(GREEN)✓ Frontend cache cleared$(NC)"

clear-browser-cache: ## Show instructions to clear browser cache
	@echo "$(YELLOW)Browser Cache Clearing Instructions:$(NC)"
	@echo ""
	@echo "  $(GREEN)Chrome/Edge:$(NC)"
	@echo "    - Press $(YELLOW)Cmd+Shift+R$(NC) (Mac) or $(YELLOW)Ctrl+Shift+R$(NC) (Windows/Linux) for hard refresh"
	@echo "    - Or: DevTools (F12) → Right-click refresh button → 'Empty Cache and Hard Reload'"
	@echo ""
	@echo "  $(GREEN)Firefox:$(NC)"
	@echo "    - Press $(YELLOW)Cmd+Shift+R$(NC) (Mac) or $(YELLOW)Ctrl+Shift+R$(NC) (Windows/Linux)"
	@echo "    - Or: DevTools (F12) → Network tab → Check 'Disable cache'"
	@echo ""
	@echo "  $(GREEN)Safari:$(NC)"
	@echo "    - Press $(YELLOW)Cmd+Option+R$(NC) for hard refresh"
	@echo "    - Or: Develop menu → 'Empty Caches'"
	@echo ""

rebuild-ui: clear-frontend-cache build-frontend ## Clear cache and rebuild frontend UI
	@echo "$(GREEN)✓ UI rebuilt$(NC)"
	@echo "$(YELLOW)👉 Refresh your browser:$(NC) Press $(GREEN)Cmd+Shift+R$(NC) (Mac) or $(GREEN)Ctrl+Shift+R$(NC) (Windows/Linux)"

refresh-ui: rebuild-ui ## Alias for rebuild-ui - clear cache and rebuild

dev-refresh: clear-frontend-cache ## Clear cache and restart dev server (for development)
	@echo "$(GREEN)✓ Cache cleared - restarting dev server...$(NC)"
	@echo "$(YELLOW)Run: make dev-frontend$(NC) to start the dev server"

clean-all: clean ## Clean everything including node_modules
	@echo "$(YELLOW)Cleaning all dependencies...$(NC)"
	@cd $(FRONTEND_DIR) && rm -rf node_modules
	@echo "$(GREEN)✓ All cleaned$(NC)"

##@ Quick Commands

quick-start: ## Quick start (assumes everything is installed)
	@make -j2 run-background dev-frontend

logs-backend: ## Show backend logs (if running in foreground)
	@echo "$(YELLOW)Backend logs (Ctrl+C to exit):$(NC)"
	@tail -f /dev/null || true

logs-frontend: ## Show frontend logs
	@echo "$(YELLOW)Frontend logs:$(NC)"
	@cd $(FRONTEND_DIR) && npm run dev 2>&1
