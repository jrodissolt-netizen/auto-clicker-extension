let state = {
  running: false,
  tabId: null,
  selector: '',
  intervalSec: 30,
  clicks: 0,
  maxClicks: 0,
  lastResult: ''
};

// Alarm handler - click the button
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'autoclick' || !state.running) return;

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: state.tabId, allFrames: true },
      func: (selector) => {
        const btn = document.querySelector(selector);
        if (btn) {
          btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
          btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
          btn.click();
          return true;
        }
        return false;
      },
      args: [state.selector]
    });

    const clicked = results.some(r => r.result === true);
    state.clicks += clicked ? 1 : 0;
    state.lastResult = clicked ? 'ok' : 'not_found';
    if (state.clicks >= state.maxClicks) stopClicker();
  } catch (e) {
    state.lastResult = 'error';
  }

  chrome.runtime.sendMessage({ type: 'tick', state }).catch(() => {});
});

function stopClicker() {
  state.running = false;
  chrome.alarms.clear('autoclick');
  chrome.runtime.sendMessage({ type: 'stopped', state }).catch(() => {});
}

// Start picker on the active tab — inject content script first in case it's not loaded
async function startPickerOnActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  // Force inject picker script (handles cases where content script didn't load)
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      files: ['picker.js']
    });
  } catch(e) {}

  // Now tell it to activate
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'startPicker' });
  } catch(e) {
    // Try sending to all frames
    chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => {
        document.body.style.cursor = 'crosshair';
        window.__pickerReady = true;
      }
    });
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'startPicker') {
    startPickerOnActiveTab();
    sendResponse({ ok: true });
  }

  // Forward picker results from content script to popup
  if (msg.type === 'pickerResult' || msg.type === 'pickerCancelled') {
    chrome.runtime.sendMessage(msg).catch(() => {});
  }

  if (msg.type === 'start') {
    state = {
      running: true,
      tabId: msg.tabId,
      selector: msg.selector,
      intervalSec: msg.intervalSec,
      clicks: 0,
      maxClicks: msg.maxClicks,
      lastResult: ''
    };
    chrome.alarms.create('autoclick', {
      delayInMinutes: msg.intervalSec / 60,
      periodInMinutes: msg.intervalSec / 60
    });
    sendResponse({ ok: true, state });
  }

  if (msg.type === 'stop') {
    stopClicker();
    sendResponse({ ok: true });
  }

  if (msg.type === 'getState') {
    sendResponse({ state });
  }

  return true;
});
