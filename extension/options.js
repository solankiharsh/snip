// Options page script for Snip Shortcuts extension
//
// SECURITY POLICY:
// - HTTPS is REQUIRED for all production/public server URLs
// - HTTP is ONLY permitted for local development (localhost, 127.0.0.1, private IPs)
// - This extension will reject HTTP URLs for non-local servers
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

// Validate URL security
function validateUrlSecurity(url) {
  try {
    const parsed = new URL(url);
    // Allow HTTP only for local development
    if (parsed.protocol === 'http:' && !isLocalUrl(url)) {
      return {
        valid: false,
        message: 'HTTPS is required for non-local URLs. Use https:// for production servers.'
      };
    }
    // Require either http or https
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        message: 'URL must use http:// or https:// protocol.'
      };
    }
    return { valid: true };
  } catch (e) {
    return {
      valid: false,
      message: 'Invalid URL format. Please include http:// or https://'
    };
  }
}

// Load saved settings
async function loadSettings() {
  const result = await chrome.storage.sync.get(['serverURL']);
  const serverURL = result.serverURL || DEFAULT_SERVER_URL;
  document.getElementById('serverURL').value = serverURL;
}

// Save settings
async function saveSettings() {
  const serverURL = document.getElementById('serverURL').value.trim();
  
  if (!serverURL) {
    showStatus('Please enter a server URL', 'error');
    return;
  }
  
  // Validate URL format and security
  const validation = validateUrlSecurity(serverURL);
  if (!validation.valid) {
    showStatus(validation.message, 'error');
    return;
  }
  
  await chrome.storage.sync.set({ serverURL });
  showStatus('Settings saved successfully!', 'success');
}

// Test connection to server
async function testConnection() {
  const serverURL = document.getElementById('serverURL').value.trim();
  
  if (!serverURL) {
    showStatus('Please enter a server URL first', 'error');
    return;
  }
  
  const testBtn = document.getElementById('testBtn');
  testBtn.disabled = true;
  testBtn.textContent = 'Testing...';
  
  try {
    const response = await fetch(`${serverURL}/`);
    if (response.ok) {
      showStatus('Connection successful! Server is reachable.', 'success');
    } else {
      showStatus(`Server responded with status ${response.status}`, 'error');
    }
  } catch (error) {
    showStatus(`Connection failed: ${error.message}`, 'error');
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = 'Test Connection';
  }
}

// Show status message
function showStatus(message, type) {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
  
  // Auto-hide after 5 seconds
  setTimeout(() => {
    statusDiv.style.display = 'none';
  }, 5000);
}

// Event listeners
document.addEventListener('DOMContentLoaded', loadSettings);
document.getElementById('saveBtn').addEventListener('click', saveSettings);
document.getElementById('testBtn').addEventListener('click', testConnection);

