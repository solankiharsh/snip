// Background service worker for Lil URL Shortcuts extension
//
// SECURITY POLICY:
// - HTTPS is REQUIRED for all production/public server URLs
// - HTTP is ONLY permitted for local development (localhost, 127.0.0.1, private IPs)
// - Non-local HTTP URLs are automatically upgraded to HTTPS
//
// Default server URL uses HTTPS for production security
const DEFAULT_SERVER_URL = 'https://snip.deriv.ai';

// Check if URL is considered a local/development URL
function isLocalUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === 'localhost' || 
           parsed.hostname === '127.0.0.1' ||
           parsed.hostname.endsWith('.local') ||
           parsed.hostname.startsWith('192.168.') ||
           parsed.hostname.startsWith('10.');
  } catch (e) {
    return false;
  }
}

// Validate and potentially upgrade URL to HTTPS
function ensureSecureUrl(url) {
  try {
    const parsed = new URL(url);
    // Allow HTTP only for local development
    if (parsed.protocol === 'http:' && !isLocalUrl(url)) {
      // Upgrade to HTTPS for non-local URLs
      parsed.protocol = 'https:';
      console.warn(`Security: Upgraded URL from HTTP to HTTPS: ${url} -> ${parsed.toString()}`);
      return parsed.toString();
    }
    return url;
  } catch (e) {
    return url;
  }
}

// Get server URL from storage
async function getServerURL() {
  const result = await chrome.storage.sync.get(['serverURL']);
  const serverURL = result.serverURL || DEFAULT_SERVER_URL;
  // Ensure HTTPS for non-local URLs
  return ensureSecureUrl(serverURL);
}

// Check if a shortcut exists and get the target URL
async function resolveShortcut(shortcut) {
  try {
    const serverURL = await getServerURL();
    // Try with the shortcut as-is first (API will try "go/{shortcut}" internally)
    const apiURL = `${serverURL}/api/shortcut/${encodeURIComponent(shortcut)}`;
    
    const response = await fetch(apiURL);
    if (!response.ok) {
      return null;
    }
    
    const data = await response.json();
    if (data.error || !data.data || !data.data.url) {
      return null;
    }
    
    return data.data.url;
  } catch (error) {
    console.error('Error resolving shortcut:', error);
    return null;
  }
}

// Listen for navigation events to handle direct navigation to go/* URLs
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  // Only handle main frame navigations
  if (details.frameId !== 0) {
    return;
  }
  
  try {
    const url = new URL(details.url);
    const serverURL = await getServerURL();
    const serverHost = new URL(serverURL).hostname;
    
    // Case 1: User navigates directly to server URL with /go/{shortcut} path
    if (url.hostname === serverHost || url.hostname === 'localhost') {
      const pathMatch = url.pathname.match(/^\/go\/(.+)$/);
      if (pathMatch) {
        const shortcut = pathMatch[1];
        const targetURL = await resolveShortcut(shortcut);
        
        if (targetURL) {
          // Redirect to target URL
          chrome.tabs.update(details.tabId, { url: targetURL });
        }
      }
    }
    
    // Case 2: User types "go/something" as a URL (Chrome might try to navigate to it)
    // Intercept and redirect to server
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      if (url.hostname === 'go' || url.hostname.startsWith('go.')) {
        const shortcut = url.pathname.substring(1); // Remove leading slash
        if (shortcut) {
          // Redirect to server URL
          const serverGoURL = `${serverURL}/go/${shortcut}`;
          chrome.tabs.update(details.tabId, { url: serverGoURL });
        }
      }
    }
  } catch (error) {
    // Ignore URL parsing errors
    console.error('Error in navigation handler:', error);
  }
});

// Listen for address bar input (omnibox)
chrome.omnibox.onInputEntered.addListener(async (text, disposition) => {
  // Handle both "shortcut-name" and "go/shortcut-name" patterns
  let shortcut = text;
  
  // If text starts with "go/", extract the shortcut part
  if (text.startsWith('go/')) {
    shortcut = text.substring(3);
  }
  
  // Resolve shortcut (will try "go/{shortcut}" first, then just "{shortcut}")
  const targetURL = await resolveShortcut(shortcut);
  
  if (targetURL) {
    // Open in new tab, current tab, or new window based on disposition
    const properties = {
      url: targetURL
    };
    
    switch (disposition) {
      case 'newForegroundTab':
        chrome.tabs.create(properties);
        break;
      case 'newBackgroundTab':
        chrome.tabs.create({ ...properties, active: false });
        break;
      case 'currentTab':
        chrome.tabs.update({ url: targetURL });
        break;
      default:
        chrome.tabs.create(properties);
    }
  } else {
    // Shortcut not found, fall back to search
    chrome.tabs.update({ url: `https://www.google.com/search?q=${encodeURIComponent('go/' + text)}` });
  }
});

// Set up omnibox suggestions
chrome.omnibox.setDefaultSuggestion({
  description: 'Lil Shortcut: Type "go/shortcut-name" to navigate'
});

chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  if (text.startsWith('go/')) {
    // Could implement shortcut suggestions here
    suggest([{
      content: text,
      description: `Navigate to shortcut: ${text}`
    }]);
  }
});

