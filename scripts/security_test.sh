#!/bin/bash

# Security Test Script for Snip URL Shortener
# This script verifies that security fixes have been properly applied

# Don't exit on error - we want to run all tests
# set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PASS_COUNT=0
FAIL_COUNT=0
WARN_COUNT=0

# Test result functions
pass() {
    echo -e "${GREEN}✓ PASS${NC}: $1"
    ((PASS_COUNT++))
}

fail() {
    echo -e "${RED}✗ FAIL${NC}: $1"
    ((FAIL_COUNT++))
}

warn() {
    echo -e "${YELLOW}⚠ WARN${NC}: $1"
    ((WARN_COUNT++))
}

echo "========================================"
echo "  Snip Security Test Suite"
echo "========================================"
echo ""

# Get script directory and project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

echo "Testing from: $PROJECT_ROOT"
echo ""

# ============================================
# Test 1: MD5 replaced with SHA-256
# ============================================
echo "----------------------------------------"
echo "Test 1: Cryptographic Hash Algorithm"
echo "----------------------------------------"

# Check that MD5 is not used in store.go
if grep -q "crypto/md5" store/redis/store.go 2>/dev/null; then
    fail "MD5 import still present in store/redis/store.go"
else
    pass "MD5 import removed from store/redis/store.go"
fi

# Check that SHA-256 is used
if grep -q "crypto/sha256" store/redis/store.go 2>/dev/null; then
    pass "SHA-256 import present in store/redis/store.go"
else
    fail "SHA-256 import missing from store/redis/store.go"
fi

# Check that sha256Hash function exists
if grep -q "sha256Hash" store/redis/store.go 2>/dev/null; then
    pass "sha256Hash function implemented"
else
    fail "sha256Hash function not found"
fi

# Check that md5 function is removed
if grep -q "func.*md5.*string.*string" store/redis/store.go 2>/dev/null; then
    fail "Old md5 function still present"
else
    pass "Old md5 function removed"
fi

echo ""

# ============================================
# Test 2: Structured Logging
# ============================================
echo "----------------------------------------"
echo "Test 2: Structured Logging"
echo "----------------------------------------"

# Check for structured logging in handlers.go
if grep -q "logStructured" handlers.go 2>/dev/null; then
    pass "Structured logging implemented in handlers.go"
else
    fail "Structured logging not found in handlers.go"
fi

# Check for StructuredLog type
if grep -q "type StructuredLog struct" handlers.go 2>/dev/null; then
    pass "StructuredLog type defined"
else
    fail "StructuredLog type not found"
fi

# Check for JSON timestamp format
if grep -q "RFC3339" handlers.go 2>/dev/null; then
    pass "RFC3339 timestamp format used"
else
    warn "RFC3339 timestamp format not explicitly found"
fi

# Check that old log.Printf calls are replaced in main.go
if grep -q "log\.Printf" main.go 2>/dev/null; then
    warn "Some log.Printf calls may still exist in main.go (check if they're in init())"
else
    pass "log.Printf calls replaced in main.go"
fi

echo ""

# ============================================
# Test 3: HTTPS Enforcement in Extension
# ============================================
echo "----------------------------------------"
echo "Test 3: HTTPS Enforcement"
echo "----------------------------------------"

# Check extension options.js for HTTPS default
if grep -q "https://snip.deriv.ai" extension/options.js 2>/dev/null; then
    pass "Extension options.js uses HTTPS default"
else
    fail "Extension options.js does not use HTTPS default"
fi

# Check extension background.js for HTTPS default
if grep -q "https://snip.deriv.ai" extension/background.js 2>/dev/null; then
    pass "Extension background.js uses HTTPS default"
else
    fail "Extension background.js does not use HTTPS default"
fi

# Check for isLocalUrl function (allows HTTP only for localhost)
if grep -q "isLocalUrl" extension/options.js 2>/dev/null; then
    pass "isLocalUrl validation function present in options.js"
else
    fail "isLocalUrl validation function missing in options.js"
fi

if grep -q "isLocalUrl" extension/background.js 2>/dev/null; then
    pass "isLocalUrl validation function present in background.js"
else
    fail "isLocalUrl validation function missing in background.js"
fi

# Check for validateUrlSecurity function
if grep -q "validateUrlSecurity" extension/options.js 2>/dev/null; then
    pass "URL security validation function present"
else
    fail "URL security validation function missing"
fi

# Check for ensureSecureUrl function in background.js
if grep -q "ensureSecureUrl" extension/background.js 2>/dev/null; then
    pass "ensureSecureUrl function present in background.js"
else
    fail "ensureSecureUrl function missing in background.js"
fi

echo ""

# ============================================
# Test 4: Extension Manifest Security
# ============================================
echo "----------------------------------------"
echo "Test 4: Extension Manifest"
echo "----------------------------------------"

# Check manifest allows HTTPS
if grep -q '"https://' extension/manifest.json 2>/dev/null; then
    pass "Extension manifest allows HTTPS connections"
else
    fail "Extension manifest missing HTTPS permissions"
fi

# Check manifest allows localhost for development
if grep -q '"http://localhost' extension/manifest.json 2>/dev/null; then
    pass "Extension manifest allows localhost for development"
else
    warn "Extension manifest may not allow localhost development"
fi

echo ""

# ============================================
# Test 5: No Hardcoded HTTP URLs in Production Code
# ============================================
echo "----------------------------------------"
echo "Test 5: HTTP URL Audit"
echo "----------------------------------------"

# Count HTTP URLs in critical files (excluding test files, docs, and config samples)
HTTP_COUNT=$(grep -r "http://" --include="*.go" --include="*.ts" --include="*.tsx" --include="*.js" \
    --exclude-dir=node_modules \
    --exclude="*_test.go" \
    --exclude="*.test.ts" \
    --exclude="*.test.tsx" \
    . 2>/dev/null | \
    grep -v "localhost" | \
    grep -v "127.0.0.1" | \
    grep -v "example.com" | \
    grep -v "ogp.me" | \
    grep -v "xmlns" | \
    grep -v "// http" | \
    grep -v "config.toml" | \
    wc -l | tr -d ' ')

if [ "$HTTP_COUNT" -eq 0 ]; then
    pass "No hardcoded HTTP URLs found in production code (excluding localhost)"
else
    warn "Found $HTTP_COUNT potential HTTP URLs in production code (review manually)"
fi

echo ""

# ============================================
# Test 6: Go Build Test
# ============================================
echo "----------------------------------------"
echo "Test 6: Go Build Verification"
echo "----------------------------------------"

if command -v go &> /dev/null; then
    if go build -o /dev/null . 2>/dev/null; then
        pass "Go code compiles successfully"
    else
        fail "Go code compilation failed"
    fi
else
    warn "Go not installed, skipping build test"
fi

echo ""

# ============================================
# Summary
# ============================================
echo "========================================"
echo "  Security Test Summary"
echo "========================================"
echo ""
echo -e "  ${GREEN}Passed${NC}: $PASS_COUNT"
echo -e "  ${RED}Failed${NC}: $FAIL_COUNT"
echo -e "  ${YELLOW}Warnings${NC}: $WARN_COUNT"
echo ""

if [ $FAIL_COUNT -gt 0 ]; then
    echo -e "${RED}Security tests failed! Please review and fix the issues above.${NC}"
    exit 1
elif [ $WARN_COUNT -gt 0 ]; then
    echo -e "${YELLOW}Security tests passed with warnings. Please review the warnings above.${NC}"
    exit 0
else
    echo -e "${GREEN}All security tests passed!${NC}"
    exit 0
fi

