// Popup script for Lil Shortcuts extension

document.getElementById('optionsLink').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

document.getElementById('helpLink').addEventListener('click', (e) => {
  e.preventDefault();
  // Could open help page or documentation
  alert('Type "go/shortcut-name" in Chrome\'s address bar to use shortcuts.\n\nConfigure shortcuts in your Lil server config.toml file.');
});

