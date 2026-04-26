# ⚡ Auto Clicker — Browser Extension

A lightweight browser extension for Edge and Chrome that automatically clicks any button on a page at a set interval.

## Features

- 🎯 **Visual element picker** — hover over any element and click to select it, no CSS knowledge needed
- 🖼️ **iframe support** — works inside embedded iframes (webinar players, book readers, etc.)
- ⏱️ **Configurable interval & duration** — set how often and for how long
- 📊 **Live status panel** — shows click count, countdown to next click, and a log
- ⏹️ **Stop anytime** — one click to kill it instantly
- 🖱️ **Realistic mouse events** — dispatches mouseenter, mouseover, mousedown, mouseup before clicking so sites don't ignore it

## Installation

### Edge / Chrome (Developer Mode)

1. Download or clone this repo
2. Open Edge and go to `edge://extensions` (or `chrome://extensions` for Chrome)
3. Enable **Developer mode** (toggle in the top-left)
4. Click **Load unpacked** and select the `auto-clicker-extension` folder
5. The ⚡ icon will appear in your toolbar

### Usage

1. Navigate to the page with the button you want to auto-click
2. Click the ⚡ extension icon in your toolbar
3. Click **🎯** — your cursor turns into a crosshair
4. Hover over your target button (it highlights green with a selector preview)
5. Click it — the selector is filled in automatically
6. Set your **interval** (seconds) and **duration** (hours)
7. Hit **▶ Start on Active Tab**

To stop at any time, click the extension icon and hit **⏹ Stop**.

## Files

```
auto-clicker-extension/
├── manifest.json      # Extension config (Manifest V3)
├── background.js      # Service worker — handles alarms and clicking
├── picker.js          # Content script — element picker UI
├── popup.html         # Extension popup UI
├── popup.js           # Popup logic
└── icon.png           # Extension icon
```

## How it works

- The **element picker** injects a content script into the page (including all iframes) that listens for mouse events and builds the best CSS selector for whatever you click
- The **background service worker** uses `chrome.alarms` to fire clicks at your chosen interval, injecting into all frames so it works inside iframes
- The selector result is passed via `chrome.storage` so it survives the popup closing during picking

## Compatibility

- ✅ Microsoft Edge (Chromium)
- ✅ Google Chrome
- ✅ Any Chromium-based browser

## License

MIT — free to use, modify, and distribute.
