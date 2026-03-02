# Lil URL Shortcuts - Chrome Extension

This Chrome extension enables quick navigation to configured URL shortcuts via the `go/*` pattern in Chrome's address bar.

## Features

- Type `go/shortcut-name` in Chrome's address bar to navigate to configured shortcuts
- Configurable server URL (defaults to `http://localhost:8085`)
- Automatic shortcut resolution via Lil server API
- Settings page for easy configuration

## Installation

### For Development (Unpacked Extension)

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `extension` directory from this repository
5. The extension should now be installed

### For Production Distribution

1. Package the extension:
   ```bash
   cd extension
   zip -r ../lil-shortcuts-extension.zip . -x "*.git*" "*.DS_Store"
   ```

2. Distribute the zip file to team members, or:
   - Publish to Chrome Web Store (private/unlisted)
   - Use enterprise policy to deploy to all company devices

## Configuration

### Initial Setup

1. Click the extension icon in Chrome toolbar
2. Click "Settings" or right-click extension → "Options"
3. Enter your Lil server URL (e.g., `http://localhost:8085` or `https://lil.example.com`)
4. Click "Test Connection" to verify
5. Click "Save Settings"

### Server Configuration

Configure shortcuts in your Lil server's `config.toml`:

```toml
[shortcuts]
"go/postly-dev" = "https://postly.external-gcp-ai-agents.deriv.dev/"
"go/prod-dashboard" = "https://dashboard.example.com/"
```

After updating shortcuts, restart your Lil server to load them.

## Usage

### Method 1: Using Omnibox (Extension)

1. Type `go ` (go followed by space) in Chrome's address bar
2. Type the shortcut name (e.g., `postly-dev`)
3. Press Enter
4. Chrome will query the Lil server and redirect to the configured URL

**Example:**
- Type: `go postly-dev`
- Result: Navigates to `https://postly.external-gcp-ai-agents.deriv.dev/`

### Method 2: Direct URL Navigation

If your Lil server is accessible, you can navigate directly:
- Type: `http://localhost:8085/go/postly-dev` (or your server URL)
- The server will redirect to the configured URL

### Method 3: Custom Search Engine (Recommended for "go/shortcut" pattern)

To type `go/postly-dev` directly in the address bar:

1. Open Chrome Settings → Search engine → Manage search engines
2. Click "Add" next to "Site search"
3. Enter:
   - **Search engine**: `Lil Shortcuts`
   - **Keyword**: `go`
   - **URL with %s in place of query**: `{your_server_url}/go/%s`
     - Example: `http://localhost:8085/go/%s`
     - Or: `https://lil.example.com/go/%s`
4. Click "Add"

Now you can:
- Type `go/postly-dev` in the address bar
- Press Enter
- Chrome will navigate to `{server_url}/go/postly-dev` which redirects to the target URL

**Note:** Replace `{your_server_url}` with your actual Lil server URL (same as configured in extension options).

## How It Works

1. User types `go/shortcut-name` in Chrome address bar
2. Extension intercepts the input via omnibox API
3. Extension queries: `GET {server_url}/api/shortcut/{shortcut}`
4. Server looks up shortcut in Redis
5. Server returns target URL or 404
6. Extension redirects browser to target URL

## Troubleshooting

### Shortcut Not Working

1. **Check server URL**: Open extension options and verify server URL is correct
2. **Test connection**: Use "Test Connection" button in options
3. **Verify shortcut exists**: Check your `config.toml` has the shortcut configured
4. **Check server logs**: Ensure Lil server loaded shortcuts on startup
5. **Check browser console**: Open DevTools → Console for extension errors

### Extension Not Loading

1. Ensure all files are present in `extension/` directory
2. Check `manifest.json` is valid JSON
3. Look for errors in `chrome://extensions/` page
4. Try reloading the extension

### Icons Missing

The extension includes placeholder icon references. To add icons:

1. Create three icon sizes: 16x16, 48x48, 128x128 pixels
2. Save as PNG files: `icon16.png`, `icon48.png`, `icon128.png`
3. Place in `extension/icons/` directory
4. Reload the extension

## Development

### File Structure

```
extension/
├── manifest.json       # Extension manifest (Manifest V3)
├── background.js       # Service worker for shortcut resolution
├── options.html        # Settings page UI
├── options.js          # Settings page logic
├── popup.html          # Extension popup UI
├── popup.js            # Extension popup logic
├── icons/              # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md           # This file
```

### Testing

1. Load extension in developer mode
2. Open extension options and configure server URL
3. Test with a configured shortcut (e.g., `go/postly-dev`)
4. Check browser console for any errors

### Building

Use the Makefile target:
```bash
make build-extension
```

This will create a zip file ready for distribution.

## Permissions

The extension requires:
- `storage`: To save server URL configuration
- `tabs`: To update/redirect browser tabs
- `webNavigation`: To intercept navigation events
- `host_permissions`: To query the Lil server API

## Support

For issues or questions:
1. Check server logs for shortcut loading errors
2. Verify shortcuts are configured in `config.toml`
3. Test API endpoint directly: `GET {server_url}/api/shortcut/{shortcut}`

