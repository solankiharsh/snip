package main

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/go-chi/chi"
	"gitlab.zerodha.tech/commons/lil/store"
)

// LogLevel represents the severity of a log message
type LogLevel string

const (
	LogLevelInfo  LogLevel = "INFO"
	LogLevelWarn  LogLevel = "WARN"
	LogLevelError LogLevel = "ERROR"
	LogLevelDebug LogLevel = "DEBUG"
)

// StructuredLog represents a structured log entry
type StructuredLog struct {
	Timestamp string      `json:"timestamp"`
	Level     LogLevel    `json:"level"`
	Component string      `json:"component"`
	Message   string      `json:"message"`
	Details   interface{} `json:"details,omitempty"`
	RequestID string      `json:"request_id,omitempty"`
}

// logStructured outputs a structured JSON log entry
func logStructured(level LogLevel, component, message string, details interface{}) {
	entry := StructuredLog{
		Timestamp: time.Now().UTC().Format(time.RFC3339),
		Level:     level,
		Component: component,
		Message:   message,
		Details:   details,
	}
	jsonBytes, err := json.Marshal(entry)
	if err != nil {
		// Fallback to simple format if JSON marshaling fails
		fmt.Printf(`{"timestamp":"%s","level":"%s","component":"%s","message":"%s"}`+"\n",
			entry.Timestamp, level, component, message)
		return
	}
	fmt.Println(string(jsonBytes))
}

// Response represents response struct.
type Response struct {
	Data  interface{} `json:"data,omitempty"`
	Error string      `json:"error,omitempty"`
}

// RedirectResponse represents all redirect urls.
type RedirectResponse struct {
	ID   string `json:"id"`
	URL  string `json:"url"`
	Page string `json:"page"`
}

// Params represents input params used to create new short url.
type Params struct {
	ShortURI string         `json:"short_uri"`
	URL      string         `json:"url"`
	OGTags   []*store.OGTag `json:"og_tags"`
	Title    string         `json:"title"`
}

var (
	// validURIPattern allows only safe characters: alphanumeric, dots, hyphens, underscores
	// Prevents: slashes, backslashes, special chars, path traversal, consecutive/leading/trailing dots
	// Pattern: must start/end with alphanumeric, dots/hyphens/underscores allowed in middle
	validURIPattern = regexp.MustCompile(`^[a-zA-Z0-9]([a-zA-Z0-9._-]*[a-zA-Z0-9])?$|^[a-zA-Z0-9]$`)
)

// sanitizeURI sanitizes URI parameters using regex allowlist to prevent attacks
func sanitizeURI(rawURI string) (string, error) {
	// Remove leading and trailing slashes first
	uri := strings.Trim(rawURI, "/")

	// Check empty after trimming (handles "", "/", "///", etc.)
	if len(uri) == 0 {
		return "", fmt.Errorf("URI cannot be empty")
	}
	if len(uri) > 255 {
		return "", fmt.Errorf("URI too long")
	}

	// Explicit path traversal check
	if strings.Contains(uri, "..") {
		return "", fmt.Errorf("invalid URI: contains path traversal")
	}

	// Validate using regex allowlist - only safe characters allowed
	if !validURIPattern.MatchString(uri) {
		return "", fmt.Errorf("invalid URI: only alphanumeric characters, dots, hyphens, and underscores allowed")
	}

	return uri, nil
}

// isValidRedirectURL validates redirect URLs to prevent open redirect vulnerabilities
func isValidRedirectURL(rawURL string) error {
	if rawURL == "" {
		return fmt.Errorf("URL cannot be empty")
	}

	// Reject protocol-relative URLs (//example.com)
	if strings.HasPrefix(rawURL, "//") {
		return fmt.Errorf("protocol-relative URLs are not allowed")
	}

	parsedURL, err := url.Parse(rawURL)
	if err != nil {
		return fmt.Errorf("invalid URL format")
	}

	// Require explicit http or https scheme
	if parsedURL.Scheme != "http" && parsedURL.Scheme != "https" {
		return fmt.Errorf("URL scheme must be http or https")
	}

	// Require valid host
	if parsedURL.Host == "" {
		return fmt.Errorf("URL must have a valid host")
	}

	return nil
}

func generateRandomString(n int) (string, error) {
	const dictionary = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
	var bytes = make([]byte, n)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	for k, v := range bytes {
		bytes[k] = dictionary[v%byte(len(dictionary))]
	}
	return string(bytes), nil
}

// redirectResponse returns a RedirectResponse for given id
func redirectResponse(id string) RedirectResponse {
	return RedirectResponse{
		ID:   id,
		URL:  fmt.Sprintf("%s/%s", baseURL, id),
		Page: fmt.Sprintf("%s/%s/%s", baseURL, pageRedirectPrefix, id),
	}
}

// sendJSONResp sends data and error as a JSON HTTP response.
func sendJSONResp(data interface{}, err error, code int, w http.ResponseWriter) {
	var errMsg string
	if err != nil {
		errMsg = err.Error()
	}
	resp := Response{
		Data:  data,
		Error: errMsg,
	}
	r, errJSON := json.Marshal(resp)
	if errJSON != nil {
		logStructured(LogLevelError, "http", "error marshalling response", map[string]interface{}{
			"error": errJSON.Error(),
		})
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	w.Write(r)
}

// sendGeneralError sends 500 internal server error, used to send unknown server errors to user.
func sendGeneralError(w http.ResponseWriter) {
	sendJSONResp(nil, fmt.Errorf("Something went wrong"), http.StatusInternalServerError, w)
}

// createShortURL takes full url and creates a random short url.
// Only the random URI is returned.
func createShortURL(params *Params) (string, error) {
	// To avoid collision check if random generated string is already
	// stored. If stored then generate new.
	var (
		err error
		id  string
	)

	if params.ShortURI == "" {
		for {
			// Generate random string.
			id, err = generateRandomString(shortURLLength)
			if err != nil {
				return id, err
			}
			// Try getting the url for new generated id.
			// If its present then generate new id and check.
			_, _, err := str.Get(id)
			if err == store.ErrNotFound {
				break
			} else if err != nil {
				return id, err
			}
		}
	} else {
		// Validate custom short_uri to prevent attacks
		id, err = sanitizeURI(params.ShortURI)
		if err != nil {
			return "", fmt.Errorf("invalid short_uri: %v", err)
		}
		// Try getting the url for new generated id.
		// If its present then throw an error.
		u, _, err := str.Get(id)
		if u != "" {
			return id, fmt.Errorf("uri - `%s` already exists", id)
		}
		if err != nil && err != store.ErrNotFound {
			return id, err
		}
	}

	err = str.Set(id, params.URL, &store.Meta{
		OGTags: params.OGTags,
		Title:  params.Title,
	})
	return id, err
}

func handleWelcome(w http.ResponseWriter, r *http.Request) {
	sendJSONResp("welcome", nil, http.StatusOK, w)
}

// handleRedirect handles short url to actual url redirect.
func handleRedirect(w http.ResponseWriter, r *http.Request) {
	rawURI := chi.URLParam(r, "uri")

	// Sanitize URI to prevent path traversal and open redirects
	uri, err := sanitizeURI(rawURI)
	if err != nil {
		logStructured(LogLevelWarn, "redirect", "invalid URI parameter", map[string]interface{}{
			"raw_uri": rawURI,
			"error":   err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid URI"), http.StatusBadRequest, w)
		return
	}

	url, _, err := str.Get(uri)
	if err == store.ErrNotFound {
		sendJSONResp(nil, fmt.Errorf("Not found"), http.StatusNotFound, w)
		return
	} else if err != nil {
		logStructured(LogLevelError, "redirect", "error getting short url", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendGeneralError(w)
		return
	}

	if err := isValidRedirectURL(url); err != nil {
		logStructured(LogLevelWarn, "redirect", "invalid redirect URL", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid redirect URL"), http.StatusBadRequest, w)
		return
	}

	http.Redirect(w, r, url, 301)
}

func handlePageRedirect(w http.ResponseWriter, r *http.Request) {
	rawURI := chi.URLParam(r, "uri")

	// Sanitize URI to prevent path traversal and open redirects
	uri, err := sanitizeURI(rawURI)
	if err != nil {
		logStructured(LogLevelWarn, "page_redirect", "invalid URI parameter", map[string]interface{}{
			"raw_uri": rawURI,
			"error":   err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid URI"), http.StatusBadRequest, w)
		return
	}

	url, meta, err := str.Get(uri)
	if err == store.ErrNotFound {
		sendJSONResp(nil, fmt.Errorf("Not found"), http.StatusNotFound, w)
		return
	} else if err != nil {
		logStructured(LogLevelError, "page_redirect", "error getting short url", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendGeneralError(w)
		return
	}

	if err := isValidRedirectURL(url); err != nil {
		logStructured(LogLevelWarn, "page_redirect", "invalid redirect URL", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid redirect URL"), http.StatusBadRequest, w)
		return
	}

	params := Params{
		URL: url,
	}
	if meta != nil {
		params.Title = meta.Title
		params.OGTags = meta.OGTags
	}
	var tplBody bytes.Buffer
	if err := redirectTpl.Execute(&tplBody, &params); err != nil {
		logStructured(LogLevelError, "page_redirect", "error executing redirect template", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Couldn't redirect"), http.StatusInternalServerError, w)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	w.Write(tplBody.Bytes())
}

// handleCreate creates a new short url. Accepts one post params `url`
// which is url which has to be shortened.
func handleCreate(w http.ResponseWriter, r *http.Request) {
	params := &Params{}
	decoder := json.NewDecoder(r.Body)
	err := decoder.Decode(params)
	if err != nil {
		sendJSONResp(nil, errors.New("Invalid input"), http.StatusBadRequest, w)
		return
	}

	if params.URL == "" {
		sendJSONResp(nil, fmt.Errorf("Invalid url"), http.StatusBadRequest, w)
		return
	}

	if err := isValidRedirectURL(params.URL); err != nil {
		logStructured(LogLevelWarn, "create", "invalid URL submitted", map[string]interface{}{
			"url":   params.URL,
			"error": err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid URL: %v", err), http.StatusBadRequest, w)
		return
	}

	id, err := createShortURL(params)
	if err != nil {
		logStructured(LogLevelError, "create", "error creating url", map[string]interface{}{
			"url":   params.URL,
			"error": err.Error(),
		})
		sendGeneralError(w)
	} else {
		logStructured(LogLevelInfo, "create", "short url created", map[string]interface{}{
			"id":  id,
			"url": params.URL,
		})
		sendJSONResp(redirectResponse(id), nil, http.StatusOK, w)
	}
}

func handleGetRedirects(w http.ResponseWriter, r *http.Request) {
	rawURI := chi.URLParam(r, "uri")

	// Sanitize URI to prevent path traversal and open redirects
	uri, err := sanitizeURI(rawURI)
	if err != nil {
		logStructured(LogLevelWarn, "get_redirects", "invalid URI parameter", map[string]interface{}{
			"raw_uri": rawURI,
			"error":   err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid URI"), http.StatusBadRequest, w)
		return
	}

	_, _, err = str.Get(uri)
	if err == store.ErrNotFound {
		sendJSONResp(nil, fmt.Errorf("Not found"), http.StatusNotFound, w)
		return
	} else if err != nil {
		logStructured(LogLevelError, "get_redirects", "error getting short url", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendGeneralError(w)
		return
	}
	sendJSONResp(redirectResponse(uri), nil, http.StatusOK, w)
}

// handleDelete deletes the short url.
func handleDelete(w http.ResponseWriter, r *http.Request) {
	rawURI := chi.URLParam(r, "uri")

	// Sanitize URI to prevent path traversal and open redirects
	uri, err := sanitizeURI(rawURI)
	if err != nil {
		logStructured(LogLevelWarn, "delete", "invalid URI parameter", map[string]interface{}{
			"raw_uri": rawURI,
			"error":   err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid URI"), http.StatusBadRequest, w)
		return
	}

	err = str.Del(uri)
	if err == store.ErrNotFound {
		sendJSONResp(nil, fmt.Errorf("Not found"), http.StatusNotFound, w)
		return
	}
	sendJSONResp(true, nil, http.StatusOK, w)
}

// handleGoRedirect handles direct navigation to go/{uri} shortcuts.
func handleGoRedirect(w http.ResponseWriter, r *http.Request) {
	rawURI := chi.URLParam(r, "uri")

	// Sanitize URI to prevent path traversal and open redirects
	uri, err := sanitizeURI(rawURI)
	if err != nil {
		logStructured(LogLevelWarn, "go_redirect", "invalid URI parameter", map[string]interface{}{
			"raw_uri": rawURI,
			"error":   err.Error(),
		})
		sendJSONResp(nil, fmt.Errorf("Invalid URI"), http.StatusBadRequest, w)
		return
	}

	shortcutPath := fmt.Sprintf("go/%s", uri)

	url, _, err := str.Get(shortcutPath)
	if err == store.ErrNotFound {
		sendJSONResp(nil, fmt.Errorf("Shortcut not found"), http.StatusNotFound, w)
		return
	} else if err != nil {
		logStructured(LogLevelError, "go_redirect", "error getting shortcut", map[string]interface{}{
			"shortcut": shortcutPath,
			"error":    err.Error(),
		})
		sendGeneralError(w)
		return
	}

	// Redirect to target URL
	http.Redirect(w, r, url, 301)
}

// handleGetShortcut handles shortcut lookup for Chrome extension.
// Returns the target URL for a given shortcut path.
func handleGetShortcut(w http.ResponseWriter, r *http.Request) {
	uri := chi.URLParam(r, "uri")

	// Try to find shortcut - first try with "go/" prefix, then try as-is
	var url string
	var err error

	// First try: "go/{uri}" (e.g., "go/postly-dev")
	shortcutPath := fmt.Sprintf("go/%s", uri)
	url, _, err = str.Get(shortcutPath)

	// If not found, try the URI as-is (in case shortcut is stored without prefix)
	if err == store.ErrNotFound {
		url, _, err = str.Get(uri)
	}

	if err == store.ErrNotFound {
		sendJSONResp(nil, fmt.Errorf("Shortcut not found"), http.StatusNotFound, w)
		return
	} else if err != nil {
		logStructured(LogLevelError, "get_shortcut", "error getting shortcut", map[string]interface{}{
			"uri":   uri,
			"error": err.Error(),
		})
		sendGeneralError(w)
		return
	}

	// Return URL in response
	sendJSONResp(map[string]string{"url": url}, nil, http.StatusOK, w)
}

// handleListLinks returns all links with their metadata.
func handleListLinks(w http.ResponseWriter, r *http.Request) {
	links, err := str.ListAll()
	if err != nil {
		logStructured(LogLevelError, "list_links", "error listing links", map[string]interface{}{
			"error": err.Error(),
		})
		sendGeneralError(w)
		return
	}

	// Convert to response format with full short URLs
	type LinkResponse struct {
		ID        string `json:"id"`
		URL       string `json:"url"`
		ShortURL  string `json:"short_url"`
		Title     string `json:"title,omitempty"`
		CreatedAt int64  `json:"created_at,omitempty"`
	}

	linkResponses := make([]LinkResponse, len(links))
	for i, link := range links {
		linkResponses[i] = LinkResponse{
			ID:        link.ID,
			URL:       link.URL,
			ShortURL:  fmt.Sprintf("%s/%s", baseURL, link.ID),
			Title:     link.Title,
			CreatedAt: link.CreatedAt,
		}
	}

	sendJSONResp(linkResponses, nil, http.StatusOK, w)
}

// QuirkyDescriptionRequest represents the request for generating quirky descriptions
type QuirkyDescriptionRequest struct {
	URL   string `json:"url"`
	Theme string `json:"theme"`
}

// QuirkyDescriptionResponse represents the response with generated description
type QuirkyDescriptionResponse struct {
	Description string `json:"description"`
}

// handleGenerateQuirkyDescription generates a quirky description using Google Gemini API
func handleGenerateQuirkyDescription(w http.ResponseWriter, r *http.Request) {
	var req QuirkyDescriptionRequest
	decoder := json.NewDecoder(r.Body)
	err := decoder.Decode(&req)
	if err != nil {
		sendJSONResp(nil, errors.New("Invalid input"), http.StatusBadRequest, w)
		return
	}

	if req.URL == "" {
		sendJSONResp(nil, fmt.Errorf("URL is required"), http.StatusBadRequest, w)
		return
	}

	// Get API key from config (try both formats: google_api_key from config.toml or google.api.key from env)
	apiKey := kf.String("google_api_key")
	if apiKey == "" {
		apiKey = kf.String("google.api.key")
	}
	if apiKey == "" {
		// Fallback to environment variable directly
		apiKey = os.Getenv("GOOGLE_API_KEY")
	}

	if apiKey == "" {
		// Fallback to mock response if API key not configured
		description := generateMockDescription(req.Theme)
		sendJSONResp(QuirkyDescriptionResponse{Description: description}, nil, http.StatusOK, w)
		return
	}

	// Generate description using Gemini API
	description, err := generateGeminiDescription(req.URL, req.Theme, apiKey)
	if err != nil {
		logStructured(LogLevelWarn, "gemini", "error generating description, using fallback", map[string]interface{}{
			"url":   req.URL,
			"theme": req.Theme,
			"error": err.Error(),
		})
		// Fallback to mock on error
		description = generateMockDescription(req.Theme)
	}

	sendJSONResp(QuirkyDescriptionResponse{Description: description}, nil, http.StatusOK, w)
}

// generateGeminiDescription calls Google Gemini API to generate a quirky description
func generateGeminiDescription(url, theme, apiKey string) (string, error) {
	// Build the prompt based on theme
	themePrompts := map[string]string{
		"trading":           "Generate a fun, trading-themed description for this URL. Use trading/finance terminology and emojis. Keep it under 100 characters.",
		"weird":             "Generate a weird, quirky, and humorous description for this URL. Be creative and unexpected. Keep it under 100 characters.",
		"energetic":         "Generate an energetic, high-energy description for this URL. Use lots of excitement and action words. Keep it under 100 characters.",
		"very-professional": "Generate a professional, corporate-grade description for this URL. Keep it formal and business-like. Keep it under 100 characters.",
	}

	prompt := themePrompts[theme]
	if prompt == "" {
		prompt = themePrompts["trading"] // Default to trading theme
	}

	fullPrompt := fmt.Sprintf("%s\n\nURL: %s\n\nGenerate only the description, nothing else.", prompt, url)

	// Prepare Gemini API request
	geminiURL := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=%s", apiKey)

	requestBody := map[string]interface{}{
		"contents": []map[string]interface{}{
			{
				"parts": []map[string]interface{}{
					{
						"text": fullPrompt,
					},
				},
			},
		},
	}

	jsonData, err := json.Marshal(requestBody)
	if err != nil {
		return "", err
	}

	// Make HTTP request to Gemini API
	resp, err := http.Post(geminiURL, "application/json", strings.NewReader(string(jsonData)))
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("Gemini API error: %s", string(body))
	}

	// Parse response
	var geminiResp struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&geminiResp); err != nil {
		return "", err
	}

	if len(geminiResp.Candidates) == 0 || len(geminiResp.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("no response from Gemini API")
	}

	description := strings.TrimSpace(geminiResp.Candidates[0].Content.Parts[0].Text)
	return description, nil
}

// generateMockDescription generates a mock description when API is unavailable
func generateMockDescription(theme string) string {
	descriptions := map[string][]string{
		"very-professional": {
			"Corporate-grade link optimization for enterprise workflows.",
			"Streamlined URL routing for professional environments.",
			"Enterprise-class link management solution.",
		},
		"trading": {
			"A bullish link ready to moon! 📈",
			"This URL just hit a new ATH! 🚀",
			"Link so short it could fit in a margin call.",
			"Bullish on brevity, bearish on length.",
		},
		"weird": {
			"A link that dreams of being a potato.",
			"This URL once met a llama in Peru.",
			"Link powered by quantum hamsters.",
			"The URL that time forgot.",
		},
		"energetic": {
			"HYPER-OPTIMIZED LINK GOING FAST!!! ⚡⚡⚡",
			"This URL has more energy than a double espresso!",
			"ZOOM ZOOM ZOOM - Link activated!",
			"Maximum velocity link deployment!",
		},
	}

	themeDescriptions := descriptions[theme]
	if len(themeDescriptions) == 0 {
		themeDescriptions = descriptions["trading"]
	}

	// Simple deterministic selection based on theme
	index := len(theme) % len(themeDescriptions)
	return themeDescriptions[index]
}
