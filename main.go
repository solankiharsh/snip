package main

import (
	"fmt"
	"html/template"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-chi/chi"
	"github.com/go-chi/chi/middleware"
	"github.com/gomodule/redigo/redis"
	"github.com/knadh/koanf"
	"github.com/knadh/koanf/parsers/toml"
	"github.com/knadh/koanf/providers/env"
	"github.com/knadh/koanf/providers/file"
	"github.com/knadh/koanf/providers/posflag"
	flag "github.com/spf13/pflag"
	"gitlab.zerodha.tech/commons/lil/store"
	redisstore "gitlab.zerodha.tech/commons/lil/store/redis"
)

const (
	pageRedirectPrefix = "p"
)

var (
	// Version of the build.
	// This is injected at build-time.
	// Be sure to run the provided run script to inject correctly.
	buildVersion    = "unknown"
	buildDate       = "unknown"
	kf              *koanf.Koanf
	str             store.Store
	baseURL         string
	redirectTpl     *template.Template
	shortURLLength  = 5
	redirectTplPath = "./templates/redirect_page.tpl"
)

func getRedisPool(address string, password string, maxActive int, maxIdle int, timeout time.Duration) *redis.Pool {
	return &redis.Pool{
		Wait:      true,
		MaxActive: maxActive,
		MaxIdle:   maxIdle,
		Dial: func() (redis.Conn, error) {
			c, err := redis.Dial(
				"tcp",
				address,
				redis.DialPassword(password),
				redis.DialConnectTimeout(timeout),
				redis.DialReadTimeout(timeout),
				redis.DialWriteTimeout(timeout),
			)

			return c, err
		},
	}
}

// isLocalURL checks if a URL is for local/private network use
func isLocalURL(urlStr string) bool {
	if strings.Contains(urlStr, "localhost") || strings.Contains(urlStr, "127.0.0.1") {
		return true
	}
	// Check for RFC 1918 private IP ranges
	if strings.Contains(urlStr, "192.168.") || strings.Contains(urlStr, "10.") {
		return true
	}
	// Check for 172.16.0.0/12 range (172.16.x.x through 172.31.x.x)
	for i := 16; i <= 31; i++ {
		if strings.Contains(urlStr, fmt.Sprintf("172.%d.", i)) {
			return true
		}
	}
	return false
}

func init() {
	// Init koanf.
	kf = koanf.New(".")

	// Initialize commandline flags.
	f := flag.NewFlagSet("config", flag.ContinueOnError)
	f.Usage = func() {
		fmt.Println(f.FlagUsages())
		os.Exit(0)
	}
	f.StringSliceP("config", "c", []string{"config.toml"},
		"Path to one or more config files (will be merged in order)")
	f.StringSliceP("datasource", "d", []string{}, "Path to data source plugin. Can specify multiple values.")
	f.StringSliceP("messenger", "m", []string{}, "Path to messenger plugin. Can specify multiple values.")
	f.Bool("version", false, "Current version of the build.")
	f.Bool("worker", false, "Run in worker mode.")
	f.Parse(os.Args[1:])

	// Read config from files.
	cFiles, _ := f.GetStringSlice("config")
	for _, c := range cFiles {
		if err := kf.Load(file.Provider(c), toml.Parser()); err != nil {
			fmt.Printf(`{"timestamp":"%s","level":"ERROR","component":"config","message":"error loading file","details":{"file":"%s","error":"%s"}}`+"\n",
				time.Now().UTC().Format(time.RFC3339), c, err.Error())
			os.Exit(1)
		}
	}

	// Overide config with flag values.
	if err := kf.Load(posflag.Provider(f, ".", kf), nil); err != nil {
		fmt.Printf(`{"timestamp":"%s","level":"ERROR","component":"config","message":"error loading config","details":{"error":"%s"}}`+"\n",
			time.Now().UTC().Format(time.RFC3339), err.Error())
		os.Exit(1)
	}

	// Override config with environment variables (last, so it takes precedence)
	// Environment variables: BASE_URL -> base_url (koanf converts automatically)
	if err := kf.Load(env.Provider("", ".", func(s string) string {
		// Convert BASE_URL to base_url (replace underscore with dot, then lowercase)
		return strings.ToLower(strings.ReplaceAll(s, "_", "."))
	}), nil); err != nil {
		fmt.Printf(`{"timestamp":"%s","level":"ERROR","component":"config","message":"error loading env config","details":{"error":"%s"}}`+"\n",
			time.Now().UTC().Format(time.RFC3339), err.Error())
		os.Exit(1)
	}
}

func main() {
	// Display version and exit
	if kf.Bool("version") {
		fmt.Printf("Commit: %v\nBuild: %v\n", buildVersion, buildDate)
		return
	}
	logStructured(LogLevelInfo, "startup", "server starting", map[string]interface{}{
		"version": buildVersion,
		"build":   buildDate,
	})

	// Set base config - can be overridden by BASE_URL environment variable
	baseURL = kf.String("base_url")
	// Override with environment variable if set (from AWS Secrets Manager)
	if envBaseURL := os.Getenv("BASE_URL"); envBaseURL != "" {
		baseURL = envBaseURL
		logStructured(LogLevelInfo, "config", "using BASE_URL from environment", map[string]interface{}{
			"base_url": baseURL,
		})
	}

	// Security check: Enforce HTTPS in production environments
	// HTTP is only allowed for localhost development
	environment := os.Getenv("ENVIRONMENT")
	if environment == "prod" || environment == "production" || environment == "dev" {
		if strings.HasPrefix(baseURL, "http://") && !isLocalURL(baseURL) {
			logStructured(LogLevelError, "security", "HTTPS required in production", map[string]interface{}{
				"base_url":    baseURL,
				"environment": environment,
			})
			fmt.Printf(`{"timestamp":"%s","level":"ERROR","component":"security","message":"FATAL: HTTP protocol not allowed in production. Use HTTPS for BASE_URL."}`+"\n",
				time.Now().UTC().Format(time.RFC3339))
			os.Exit(1)
		}
	}

	// Get optional configs.
	if kf.Int("url_length") != 0 {
		shortURLLength = kf.Int("url_length")
	}
	if kf.String("redirect_template_path") != "" {
		redirectTplPath = kf.String("redirect_template_path")
	}

	// Load redirect template.
	var err error
	redirectTpl, err = template.ParseFiles(redirectTplPath)
	if err != nil {
		logStructured(LogLevelError, "startup", "couldn't load redirect template", map[string]interface{}{
			"path":  redirectTplPath,
			"error": err.Error(),
		})
		os.Exit(1)
	}

	// Init redis pool
	str = redisstore.New(getRedisPool(
		kf.String("cache.address"),
		kf.String("cache.password"),
		kf.Int("cache.max_idle"),
		kf.Int("cache.max_active"),
		time.Duration(kf.Duration("cache.timeout"))*time.Millisecond,
	))

	// Load shortcuts from config and populate Redis
	if shortcuts := kf.StringMap("shortcuts"); len(shortcuts) > 0 {
		logStructured(LogLevelInfo, "shortcuts", "loading shortcuts from config", map[string]interface{}{
			"count": len(shortcuts),
		})
		for shortcut, targetURL := range shortcuts {
			// Store shortcut in Redis
			err := str.Set(shortcut, targetURL, &store.Meta{})
			if err != nil {
				logStructured(LogLevelError, "shortcuts", "error loading shortcut", map[string]interface{}{
					"shortcut": shortcut,
					"error":    err.Error(),
				})
			} else {
				logStructured(LogLevelDebug, "shortcuts", "loaded shortcut", map[string]interface{}{
					"shortcut":   shortcut,
					"target_url": targetURL,
				})
			}
		}
		logStructured(LogLevelInfo, "shortcuts", "shortcuts loaded successfully", nil)
	}

	// Path validation middleware - catches attacks at HTTP level before routing
	// Must run before RedirectSlashes to catch malicious paths
	// Uses both Path and RawPath to catch attacks even if path is normalized
	pathValidationMiddleware := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Check both normalized Path and original RawPath
			// RawPath preserves the original path before URL decoding/normalization
			rawPath := r.URL.Path
			rawPathOriginal := r.URL.RawPath
			if rawPathOriginal == "" {
				rawPathOriginal = rawPath
			}
			rawPathLower := strings.ToLower(rawPathOriginal)

			// Block protocol-relative URLs (//example.com) - check both paths
			if strings.HasPrefix(rawPath, "//") || strings.HasPrefix(rawPathOriginal, "//") {
				logStructured(LogLevelWarn, "security", "blocked protocol-relative path", map[string]interface{}{
					"path":     rawPath,
					"raw_path": rawPathOriginal,
				})
				http.Error(w, "Invalid request path", http.StatusBadRequest)
				return
			}

			// Block URL-encoded backslashes (%5C, %5c) - critical attack vector
			if strings.Contains(rawPathLower, "%5c") {
				logStructured(LogLevelWarn, "security", "blocked path with encoded backslash", map[string]interface{}{
					"path":     rawPath,
					"raw_path": rawPathOriginal,
				})
				http.Error(w, "Invalid request path", http.StatusBadRequest)
				return
			}

			// Block multiple consecutive slashes (prevents /// attacks) - check both paths
			if strings.Contains(rawPath, "//") || strings.Contains(rawPathOriginal, "//") {
				logStructured(LogLevelWarn, "security", "blocked path with multiple slashes", map[string]interface{}{
					"path":     rawPath,
					"raw_path": rawPathOriginal,
				})
				http.Error(w, "Invalid request path", http.StatusBadRequest)
				return
			}

			next.ServeHTTP(w, r)
		})
	}

	// Security headers middleware
	securityHeadersMiddleware := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Prevent open redirects by setting Referrer-Policy
			w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
			// Prevent MIME type sniffing
			w.Header().Set("X-Content-Type-Options", "nosniff")
			// Prevent clickjacking
			w.Header().Set("X-Frame-Options", "DENY")
			// XSS protection
			w.Header().Set("X-XSS-Protection", "1; mode=block")
			// Content Security Policy
			// Note: unsafe-inline for styles needed due to inline styles in index.html
			// unsafe-eval removed for better security (not needed in production builds)
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';")

			next.ServeHTTP(w, r)
		})
	}

	// CORS middleware
	corsMiddleware := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

			if r.Method == "OPTIONS" {
				w.WriteHeader(http.StatusOK)
				return
			}

			next.ServeHTTP(w, r)
		})
	}

	// Routing
	router := chi.NewRouter()
	router.Use(pathValidationMiddleware) // Must be first to catch malicious paths before RedirectSlashes
	router.Use(securityHeadersMiddleware)
	router.Use(corsMiddleware)
	router.Use(middleware.Logger)
	router.Use(middleware.RedirectSlashes)

	// API routes (must come before static file serving)
	router.Route("/api", func(r chi.Router) {
		r.Get("/links", http.HandlerFunc(handleListLinks))
		r.Get("/{uri}", http.HandlerFunc(handleGetRedirects))
		r.Get("/shortcut/{uri}", http.HandlerFunc(handleGetShortcut))
		r.Delete("/{uri}", http.HandlerFunc(handleDelete))
		r.Post("/new", http.HandlerFunc(handleCreate))
		r.Post("/generate-description", http.HandlerFunc(handleGenerateQuirkyDescription))
	})

	// Shortcut redirect routes (must come before catch-all)
	router.Get("/go/{uri}", http.HandlerFunc(handleGoRedirect))
	router.Get(fmt.Sprintf("/%v/{uri}", pageRedirectPrefix), http.HandlerFunc(handlePageRedirect))

	// Serve static frontend files
	workDir, _ := os.Getwd()
	execPath, _ := os.Executable()
	execDir := filepath.Dir(execPath)

	// Try multiple possible paths
	possiblePaths := []string{
		fmt.Sprintf("%s/frontend/dist", workDir),
		fmt.Sprintf("%s/frontend/dist", execDir),
		"frontend/dist",
		"./frontend/dist",
		filepath.Join(workDir, "frontend", "dist"),
		filepath.Join(execDir, "frontend", "dist"),
	}

	var frontendDir string
	var found bool
	logStructured(LogLevelDebug, "startup", "searching for frontend", map[string]interface{}{
		"work_dir": workDir,
		"exec_dir": execDir,
	})
	for _, path := range possiblePaths {
		absPath, _ := filepath.Abs(path)
		if info, err := os.Stat(path); err == nil && info.IsDir() {
			// Check if index.html exists in this directory
			indexPath := filepath.Join(path, "index.html")
			if _, err := os.Stat(indexPath); err == nil {
				frontendDir = path
				found = true
				logStructured(LogLevelInfo, "startup", "frontend found", map[string]interface{}{
					"path":     frontendDir,
					"absolute": absPath,
				})
				break
			}
		}
	}

	if found {
		// Serve static assets (JS, CSS, images, etc.) from frontend/dist
		fileServer := http.FileServer(http.Dir(frontendDir))
		router.Handle("/assets/*", fileServer)
		router.Handle("/favicon.ico", fileServer)
		router.Handle("/vite.svg", fileServer)

		// Root path serves frontend index.html
		router.Get("/", func(w http.ResponseWriter, r *http.Request) {
			http.ServeFile(w, r, fmt.Sprintf("%s/index.html", frontendDir))
		})

		// All other routes: try short URL redirect first, then fall back to index.html (SPA routing)
		router.Get("/{uri}", func(w http.ResponseWriter, r *http.Request) {
			rawURI := chi.URLParam(r, "uri")

			// Sanitize URI to prevent path traversal and open redirects
			uri, err := sanitizeURI(rawURI)
			if err != nil {
				// Invalid URI - log and serve frontend (SPA fallback)
				logStructured(LogLevelWarn, "spa_router", "invalid URI parameter", map[string]interface{}{
					"raw_uri": rawURI,
					"error":   err.Error(),
				})
				http.ServeFile(w, r, fmt.Sprintf("%s/index.html", frontendDir))
				return
			}

			if uri == "go" || uri == pageRedirectPrefix || len(uri) < 3 {
				http.ServeFile(w, r, fmt.Sprintf("%s/index.html", frontendDir))
				return
			}
			url, _, err := str.Get(uri)
			if err == nil && url != "" {
				if err := isValidRedirectURL(url); err != nil {
					logStructured(LogLevelWarn, "spa_router", "invalid redirect URL", map[string]interface{}{
						"uri":   uri,
						"error": err.Error(),
					})
					http.ServeFile(w, r, fmt.Sprintf("%s/index.html", frontendDir))
					return
				}
				http.Redirect(w, r, url, 301)
				return
			}
			http.ServeFile(w, r, fmt.Sprintf("%s/index.html", frontendDir))
		})
	} else {
		// Fallback if frontend not built - serve welcome JSON and redirects
		router.Get("/", http.HandlerFunc(handleWelcome))
		router.Get("/{uri}", http.HandlerFunc(handleRedirect))
	}

	// Run server
	server := &http.Server{
		Addr:         kf.String("server.address"),
		Handler:      router,
		ReadTimeout:  kf.Duration("server.read_timeout") * time.Millisecond,
		WriteTimeout: kf.Duration("server.write_timeout") * time.Millisecond,
		IdleTimeout:  kf.Duration("server.idle_timeout") * time.Millisecond,
	}
	logStructured(LogLevelInfo, "server", "listening", map[string]interface{}{
		"address":  kf.String("server.address"),
		"base_url": baseURL,
	})
	if err := server.ListenAndServe(); err != nil {
		logStructured(LogLevelError, "server", "error starting server", map[string]interface{}{
			"error": err.Error(),
		})
		os.Exit(1)
	}
}
