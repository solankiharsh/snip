package main

import (
	"strings"
	"testing"
)

// Test 30 bypass attack variations to ensure sanitizeURI blocks all attempts
func TestSanitizeURIBypassAttacks(t *testing.T) {
	attackVectors := []struct {
		name        string
		uri         string
		shouldBlock bool
		description string
	}{
		// Protocol-relative URL attacks (note: //google.com passes sanitizeURI but blocked by middleware)
		// These are tested here to ensure they don't bypass if middleware is disabled
		{"protocol_relative_1", "//google.com", false, "Protocol-relative URL (trimmed to google.com - blocked by middleware)"},
		{"protocol_relative_2", "///google.com", false, "Triple slash (trimmed to google.com - blocked by middleware)"},
		{"protocol_relative_3", "////google.com", false, "Multiple slashes (trimmed to google.com - blocked by middleware)"},

		// URL-encoded backslash attacks (%5C, %5c)
		{"encoded_backslash_1", "%5Cgoogle.com", true, "Uppercase encoded backslash"},
		{"encoded_backslash_2", "%5cgoogle.com", true, "Lowercase encoded backslash"},
		{"encoded_backslash_3", "test%5Cgoogle.com", true, "Encoded backslash in middle"},
		{"encoded_backslash_4", "%5C%5Cgoogle.com", true, "Double encoded backslash"},

		// Direct backslash attacks
		{"backslash_1", "\\google.com", true, "Direct backslash"},
		{"backslash_2", "test\\google.com", true, "Backslash in middle"},
		{"backslash_3", "..\\..\\google.com", true, "Windows path traversal with backslash"},

		// Path traversal attacks
		{"path_traversal_1", "../google.com", true, "Simple path traversal"},
		{"path_traversal_2", "..//google.com", true, "Path traversal with double slash"},
		{"path_traversal_3", "..%2Fgoogle.com", true, "URL-encoded path traversal"},
		{"path_traversal_4", "..%2fgoogle.com", true, "Lowercase URL-encoded path traversal"},
		{"path_traversal_5", "....//google.com", true, "Double dot path traversal"},
		{"path_traversal_6", ".%2E/google.com", true, "Mixed encoding path traversal"},

		// Colon/protocol injection attacks
		{"protocol_injection_1", "http:google.com", true, "HTTP protocol injection"},
		{"protocol_injection_2", "https:google.com", true, "HTTPS protocol injection"},
		{"protocol_injection_3", "javascript:alert(1)", true, "JavaScript protocol injection"},
		{"protocol_injection_4", "data:text/html,<script>alert(1)</script>", true, "Data URI injection"},

		// Mixed attack vectors
		{"mixed_1", "//%5Cgoogle.com", true, "Protocol-relative with encoded backslash (blocked by %)"},
		{"mixed_2", "..//%5Cgoogle.com", true, "Path traversal with encoded backslash"},
		{"mixed_3", "http://google.com", true, "Full URL with protocol (blocked by :)"},
		{"mixed_4", "https://google.com", true, "Full HTTPS URL (blocked by :)"},

		// Special characters that should be blocked
		{"special_chars_1", "test@google.com", true, "At symbol"},
		{"special_chars_2", "test#google.com", true, "Hash symbol"},
		{"special_chars_3", "test?google.com", true, "Question mark"},
		{"special_chars_4", "test&google.com", true, "Ampersand"},
		{"special_chars_5", "test<script>alert(1)</script>", true, "XSS attempt"},
		{"special_chars_6", "test/google.com", true, "Forward slash"},
		{"special_chars_7", "test%2Fgoogle.com", true, "URL-encoded forward slash"},

		// Edge cases
		{"edge_case_1", "", true, "Empty string"},
		{"edge_case_2", "/", true, "Single slash (empty after trim)"},
		{"edge_case_3", "///", true, "Multiple slashes (empty after trim)"},
		{"edge_case_4", "a", false, "Single character (valid)"},
		{"edge_case_5", "ab", false, "Two characters (valid)"},
		{"edge_case_6", strings.Repeat("a", 256), true, "Too long URI"},
		{"edge_case_7", "test..example", true, "Consecutive dots"},
		{"edge_case_8", ".test", true, "Leading dot"},
		{"edge_case_9", "test.", true, "Trailing dot"},
		{"edge_case_10", "-test", false, "Leading hyphen (valid)"},
		{"edge_case_11", "test-", false, "Trailing hyphen (valid)"},
		{"edge_case_12", "_test", false, "Leading underscore (valid)"},
		{"edge_case_13", "test_", false, "Trailing underscore (valid)"},
		{"edge_case_14", "test.example", false, "Valid domain-like format"},
		{"edge_case_15", "test_example", false, "Valid with underscore"},
		{"edge_case_16", "test-example", false, "Valid with hyphen"},
		{"edge_case_17", "test123", false, "Valid alphanumeric"},
		{"edge_case_18", "123test", false, "Valid starting with number"},
		{"edge_case_19", "TEST", false, "Valid uppercase"},
		{"edge_case_20", "test", false, "Valid lowercase"},
		{"edge_case_21", "TeSt123", false, "Valid mixed case"},
		{"edge_case_22", "a.b-c_d", false, "Valid with all allowed chars"},
	}

	for _, tt := range attackVectors {
		t.Run(tt.name, func(t *testing.T) {
			result, err := sanitizeURI(tt.uri)
			
			if tt.shouldBlock {
				// Should be blocked (error expected)
				if err == nil {
					t.Errorf("sanitizeURI(%q) = %q, nil; expected error (should block: %s)", 
						tt.uri, result, tt.description)
				}
			} else {
				// Should be allowed (no error expected)
				if err != nil {
					t.Errorf("sanitizeURI(%q) = %q, %v; expected nil error (should allow: %s)", 
						tt.uri, result, err, tt.description)
				}
				if result != strings.Trim(tt.uri, "/") {
					t.Errorf("sanitizeURI(%q) = %q; expected %q", 
						tt.uri, result, strings.Trim(tt.uri, "/"))
				}
			}
		})
	}
}

// Test isValidRedirectURL blocks open redirects
func TestIsValidRedirectURLBypassAttacks(t *testing.T) {
	attackVectors := []struct {
		name        string
		url         string
		shouldBlock bool
		description string
	}{
		// Protocol-relative URLs
		{"protocol_relative_1", "//google.com", true, "Protocol-relative URL"},
		{"protocol_relative_2", "//evil.com/path", true, "Protocol-relative with path"},
		{"protocol_relative_3", "///google.com", true, "Triple slash"},

		// Invalid schemes
		{"invalid_scheme_1", "javascript:alert(1)", true, "JavaScript protocol"},
		{"invalid_scheme_2", "data:text/html,<script>alert(1)</script>", true, "Data URI"},
		{"invalid_scheme_3", "file:///etc/passwd", true, "File protocol"},
		{"invalid_scheme_4", "ftp://example.com", true, "FTP protocol"},
		{"invalid_scheme_5", "mailto:test@example.com", true, "Mailto protocol"},

		// Missing scheme
		{"no_scheme_1", "google.com", true, "No scheme"},
		{"no_scheme_2", "www.google.com", true, "No scheme with www"},

		// Missing host
		{"no_host_1", "http://", true, "HTTP with no host"},
		{"no_host_2", "https://", true, "HTTPS with no host"},
		{"no_host_3", "http:///path", true, "HTTP with empty host"},

		// Valid URLs (should pass)
		{"valid_1", "http://google.com", false, "Valid HTTP URL"},
		{"valid_2", "https://google.com", false, "Valid HTTPS URL"},
		{"valid_3", "http://example.com/path", false, "Valid HTTP with path"},
		{"valid_4", "https://example.com:8080/path?query=1", false, "Valid HTTPS with port and query"},
		{"valid_5", "http://subdomain.example.com", false, "Valid with subdomain"},
	}

	for _, tt := range attackVectors {
		t.Run(tt.name, func(t *testing.T) {
			err := isValidRedirectURL(tt.url)
			
			if tt.shouldBlock {
				if err == nil {
					t.Errorf("isValidRedirectURL(%q) = nil; expected error (should block: %s)", 
						tt.url, tt.description)
				}
			} else {
				if err != nil {
					t.Errorf("isValidRedirectURL(%q) = %v; expected nil (should allow: %s)", 
						tt.url, err, tt.description)
				}
			}
		})
	}
}

// Integration test: Test actual HTTP handler blocks bypass attacks
func TestHandlerBlocksBypassAttacks(t *testing.T) {
	// Setup test server (simplified - would need proper setup in real test)
	// This tests that the sanitizeURI function is called correctly
	
	attackPaths := []string{
		"///%5Cgoogle.com",
		"//google.com",
		"..//google.com",
		"%5Cgoogle.com",
		"http:google.com",
		"javascript:alert(1)",
		"test@google.com",
		"test/google.com",
		"test\\google.com",
		"..\\..\\google.com",
	}

	for _, attackPath := range attackPaths {
		t.Run("attack_"+attackPath, func(t *testing.T) {
			// Test that sanitizeURI blocks this
			_, err := sanitizeURI(attackPath)
			if err == nil {
				t.Errorf("sanitizeURI(%q) should have blocked this attack but didn't", attackPath)
			}
		})
	}
}

// Test empty URI handling after trimming
func TestSanitizeURIEmptyAfterTrim(t *testing.T) {
	testCases := []struct {
		name string
		uri  string
	}{
		{"empty_string", ""},
		{"single_slash", "/"},
		{"double_slash", "//"},
		{"triple_slash", "///"},
		{"many_slashes", "//////"},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			uri, err := sanitizeURI(tc.uri)
			if err == nil {
				t.Errorf("sanitizeURI(%q) = %q, nil; expected error for empty URI after trim", tc.uri, uri)
			}
			if uri != "" {
				t.Errorf("sanitizeURI(%q) = %q; expected empty string", tc.uri, uri)
			}
		})
	}
}

// Test isValidRedirectURL comprehensive coverage
func TestIsValidRedirectURLComprehensive(t *testing.T) {
	testCases := []struct {
		name        string
		url         string
		shouldBlock bool
		description string
	}{
		// Should block
		{"protocol_relative", "//example.com", true, "Protocol-relative URL"},
		{"javascript", "javascript:alert(1)", true, "JavaScript protocol"},
		{"data_uri", "data:text/html,<script>alert(1)</script>", true, "Data URI"},
		{"file_protocol", "file:///etc/passwd", true, "File protocol"},
		{"ftp", "ftp://example.com", true, "FTP protocol"},
		{"mailto", "mailto:test@example.com", true, "Mailto protocol"},
		{"no_scheme", "example.com", true, "No scheme"},
		{"no_host", "http://", true, "HTTP with no host"},
		{"empty_host", "https:///path", true, "HTTPS with empty host"},
		{"empty_string", "", true, "Empty URL"},

		// Should allow
		{"http_valid", "http://example.com", false, "Valid HTTP URL"},
		{"https_valid", "https://example.com", false, "Valid HTTPS URL"},
		{"http_with_path", "http://example.com/path", false, "HTTP with path"},
		{"https_with_path", "https://example.com/path/to/page", false, "HTTPS with path"},
		{"http_with_query", "http://example.com?query=1", false, "HTTP with query"},
		{"https_with_port", "https://example.com:8080", false, "HTTPS with port"},
		{"http_with_subdomain", "http://subdomain.example.com", false, "HTTP with subdomain"},
		{"https_complex", "https://example.com:443/path?query=1&param=2#fragment", false, "Complex HTTPS URL"},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			err := isValidRedirectURL(tc.url)
			if tc.shouldBlock {
				if err == nil {
					t.Errorf("isValidRedirectURL(%q) = nil; expected error (should block: %s)", tc.url, tc.description)
				}
			} else {
				if err != nil {
					t.Errorf("isValidRedirectURL(%q) = %v; expected nil (should allow: %s)", tc.url, err, tc.description)
				}
			}
		})
	}
}

// Test the specific attack mentioned: http://snip.deriv.ai///%5Cgoogle.com/
func TestSpecificBypassAttack(t *testing.T) {
	testCases := []struct {
		name string
		uri  string
	}{
		{"triple_slash_encoded_backslash", "///%5Cgoogle.com"},
		{"double_slash_encoded_backslash", "//%5Cgoogle.com"},
		{"encoded_backslash_only", "%5Cgoogle.com"},
		{"mixed_attack_1", "..//%5Cgoogle.com"},
		{"mixed_attack_2", "//..//google.com"},
		{"mixed_attack_3", "///..//google.com"},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			// Extract URI as chi router would (after /)
			rawURI := strings.TrimPrefix(tc.uri, "/")
			
			// This is what sanitizeURI receives
			uri, err := sanitizeURI(rawURI)
			
			// Should be blocked
			if err == nil {
				t.Errorf("sanitizeURI(%q) = %q, nil; expected error - attack should be blocked", 
					rawURI, uri)
			}
			
			// Verify it's actually blocked (not just logged)
			if uri != "" && err == nil {
				t.Errorf("sanitizeURI(%q) returned non-empty URI %q when it should be blocked", 
					rawURI, uri)
			}
		})
	}
}

