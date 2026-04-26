let countdownVal = 0;
let countdownTimer = null;
let storagePoller = null;

function addLog(msg, cls = '') {
  const log = document.getElementById('log');
  const d = document.createElement('div');
  d.className = cls;
  d.textContent = '[' + new Date().toLocaleTimeString() + '] ' + msg;
  log.prepend(d);
}

function updateUI(state) {
  if (!state.running) return;
  document.getElementById('statClicks').textContent = state.clicks + ' / ' + state.maxClicks;
  document.getElementById('progressFill').style.width = (state.clicks / state.maxClicks * 100) + '%';
}

function setRunning(running, state) {
  document.getElementById('btnStart').style.display = running ? 'none' : 'block';
  document.getElementById('btnStop').style.display = running ? 'block' : 'none';
  document.getElementById('status').classList.toggle('visible', running);
  if (running && state) {
    document.getElementById('statStatus').textContent = 'Running';
    document.getElementById('statClicks').textContent = state.clicks + ' / ' + state.maxClicks;
    countdownVal = state.intervalSec;
    clearInterval(countdownTimer);
    countdownTimer = setInterval(() => {
      countdownVal--;
      if (countdownVal <= 0) countdownVal = state.intervalSec;
      document.getElementById('statNext').textContent = countdownVal + 's';
    }, 1000);
  } else {
    clearInterval(countdownTimer);
    document.getElementById('statNext').textContent = '—';
  }
}

// When popup opens, check storage for a recent picker result (within last 10 seconds)
function checkStorageForPickerResult() {
  chrome.storage.local.get('pickerResult', (data) => {
    if (!data.pickerResult) return;
    const result = data.pickerResult;
    const age = Date.now() - (result.ts || 0);
    if (age > 10000) return; // Ignore old results

    chrome.storage.local.remove('pickerResult');

    if (result.cancelled) {
      document.getElementById('pickedLabel').textContent = 'Cancelled';
      document.getElementById('btnPick').classList.remove('active');
    } else if (result.selector) {
      document.getElementById('selector').value = result.selector;
      document.getElementById('pickedLabel').textContent = '✓ Picked: "' + result.label + '"';
      document.getElementById('btnPick').classList.remove('active');
    }
  });
}

// Load state on open
chrome.runtime.sendMessage({ type: 'getState' }, (res) => {
  if (res && res.state && res.state.running) {
    setRunning(true, res.state);
    document.getElementById('selector').value = res.state.selector;
    updateUI(res.state);
  }
});

// Check storage when popup opens (for picker result set while popup was closed)
checkStorageForPickerResult();

// Poll storage every 500ms in case picker result comes in while popup is open
storagePoller = setInterval(checkStorageForPickerResult, 500);
window.addEventListener('unload', () => clearInterval(storagePoller));

// Listen for real-time messages
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'tick') {
    updateUI(msg.state);
    const ok = msg.state.lastResult === 'ok';
    addLog('Click #' + msg.state.clicks + (ok ? ' ✓ clicked' : ' ✗ not found'), ok ? 'ok' : 'err');
    countdownVal = msg.state.intervalSec;
  }
  if (msg.type === 'stopped') {
    setRunning(false);
    document.getElementById('statStatus').textContent = 'Finished ✓';
    addLog('Completed all clicks.', 'ok');
  }
  if (msg.type === 'pickerResult') {
    document.getElementById('selector').value = msg.selector;
    document.getElementById('pickedLabel').textContent = '✓ Picked: "' + msg.label + '"';
    document.getElementById('btnPick').classList.remove('active');
  }
  if (msg.type === 'pickerCancelled') {
    document.getElementById('btnPick').classList.remove('active');
    document.getElementById('pickedLabel').textContent = 'Cancelled — try again';
  }
});

// Picker button — closes popup, activates crosshair on page
document.getElementById('btnPick').addEventListener('click', () => {
  document.getElementById('btnPick').classList.add('active');
  document.getElementById('pickedLabel').textContent = 'Click your button on the page...';
  chrome.storage.local.remove('pickerResult');
  chrome.runtime.sendMessage({ type: 'startPicker' });
  window.close(); // Close popup so user can click on the page
});

// Start
document.getElementById('btnStart').addEventListener('click', async () => {
  const selector = document.getElementById('selector').value.trim();
  const intervalSec = parseFloat(document.getElementById('interval').value);
  const durationHr = parseFloat(document.getElementById('duration').value);

  if (!selector) return alert('Use 🎯 to pick a button, or type a selector.');
  if (!intervalSec || intervalSec < 5) return alert('Interval must be at least 5 seconds.');
  if (!durationHr) return alert('Enter a duration.');

  const maxClicks = Math.floor((durationHr * 3600) / intervalSec);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  chrome.runtime.sendMessage({ type: 'start', tabId: tab.id, selector, intervalSec, maxClicks }, (res) => {
    if (res && res.ok) {
      setRunning(true, res.state);
      addLog('Started on: ' + tab.title.substring(0, 30), 'ok');
    }
  });
});

// Stop
document.getElementById('btnStop').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'stop' }, () => {
    setRunning(false);
    addLog('Stopped manually.', 'err');
  });
});
