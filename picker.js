// Auto Clicker - Element Picker Content Script
let pickerActive = false;
let overlay = null;

function getBestSelector(el) {
  // 1. ID
  if (el.id) return '#' + CSS.escape(el.id);

  // 2. aria-label
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) {
    const sel = `[aria-label="${ariaLabel}"]`;
    try { if (document.querySelectorAll(sel).length === 1) return sel; } catch(e) {}
  }

  const tag = el.tagName.toLowerCase();
  const classes = el.className && typeof el.className === 'string'
    ? el.className.trim().split(/\s+/).filter(c => c)
    : [];

  // 3. Single class
  for (const cls of classes) {
    const sel = '.' + CSS.escape(cls);
    try { if (document.querySelectorAll(sel).length === 1) return sel; } catch(e) {}
  }

  // 4. tag + single class
  for (const cls of classes) {
    const sel = tag + '.' + CSS.escape(cls);
    try { if (document.querySelectorAll(sel).length === 1) return sel; } catch(e) {}
  }

  // 5. All classes (no tag)
  if (classes.length > 1) {
    const sel = classes.map(c => '.' + CSS.escape(c)).join('');
    try { if (document.querySelectorAll(sel).length === 1) return sel; } catch(e) {}
  }

  // 6. tag + all classes — THIS is what catches button.BRicon.book_right.book_flip_next
  if (classes.length > 0) {
    const sel = tag + classes.map(c => '.' + CSS.escape(c)).join('');
    try { if (document.querySelectorAll(sel).length === 1) return sel; } catch(e) {}
  }

  // 7. Pairs of classes
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      const sel = '.' + CSS.escape(classes[i]) + '.' + CSS.escape(classes[j]);
      try { if (document.querySelectorAll(sel).length === 1) return sel; } catch(e) {}
    }
  }

  // 8. data-* attributes
  for (const attr of el.attributes) {
    if (attr.name.startsWith('data-')) {
      try {
        const sel = `[${attr.name}="${attr.value}"]`;
        if (document.querySelectorAll(sel).length === 1) return sel;
      } catch(e) {}
    }
  }

  // 9. DOM path — walk up until unique
  return buildDomPath(el);
}

function buildDomPath(el) {
  const parts = [];
  let current = el;

  while (current && current.tagName && current !== document.body) {
    let part = current.tagName.toLowerCase();

    if (current.id) {
      parts.unshift('#' + CSS.escape(current.id));
      break;
    }

    const classes = current.className && typeof current.className === 'string'
      ? current.className.trim().split(/\s+/).filter(c => c)
      : [];

    if (classes.length > 0) {
      part += classes.map(c => '.' + CSS.escape(c)).join('');
    }

    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(c => c.tagName === current.tagName);
      if (siblings.length > 1) {
        part += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      }
    }

    parts.unshift(part);

    // Stop early if already unique
    try {
      if (document.querySelectorAll(parts.join(' > ')).length === 1) break;
    } catch(e) {}

    current = current.parentElement;
  }

  return parts.join(' > ');
}

function getTooltipText(el) {
  const sel = getBestSelector(el);
  const count = (() => { try { return document.querySelectorAll(sel).length; } catch(e) { return '?'; } })();
  return sel + (count === 1 ? ' ✓' : ` (${count} matches)`);
}

function createOverlay(el) {
  removeOverlay();
  const rect = el.getBoundingClientRect();
  overlay = document.createElement('div');
  overlay.id = '__autoclicker_overlay__';
  overlay.style.cssText = [
    'position:fixed',
    `left:${rect.left - 2}px`,
    `top:${rect.top - 2}px`,
    `width:${rect.width + 4}px`,
    `height:${rect.height + 4}px`,
    'background:rgba(0,255,136,0.2)',
    'border:2px solid #00ff88',
    'border-radius:4px',
    'pointer-events:none',
    'z-index:2147483647',
    'box-sizing:border-box'
  ].join(';');

  const tip = document.createElement('div');
  tip.style.cssText = [
    'position:absolute',
    'bottom:calc(100% + 6px)',
    'left:0',
    'background:#000',
    'color:#00ff88',
    'font:bold 11px monospace',
    'padding:4px 8px',
    'border-radius:4px',
    'white-space:nowrap',
    'max-width:400px',
    'overflow:hidden',
    'text-overflow:ellipsis',
    'border:1px solid #00ff88',
    'z-index:2147483647'
  ].join(';');
  tip.textContent = getTooltipText(el);
  overlay.appendChild(tip);
  document.body.appendChild(overlay);
}

function removeOverlay() {
  const existing = document.getElementById('__autoclicker_overlay__');
  if (existing) existing.remove();
  overlay = null;
}

function activate() {
  pickerActive = true;
  document.body.style.cursor = 'crosshair';
  document.addEventListener('mouseover', onMouseOver, true);
  document.addEventListener('mouseout', onMouseOut, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKeyDown, true);
}

function deactivate() {
  pickerActive = false;
  document.body.style.cursor = '';
  removeOverlay();
  document.removeEventListener('mouseover', onMouseOver, true);
  document.removeEventListener('mouseout', onMouseOut, true);
  document.removeEventListener('click', onClick, true);
  document.removeEventListener('keydown', onKeyDown, true);
}

function onMouseOver(e) { if (pickerActive) createOverlay(e.target); }
function onMouseOut(e) { if (pickerActive) removeOverlay(); }

function onClick(e) {
  if (!pickerActive) return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();

  const selector = getBestSelector(e.target);
  const label = (e.target.textContent || '').trim().substring(0, 40) || e.target.tagName;

  deactivate();

  chrome.storage.local.set({ pickerResult: { selector, label, ts: Date.now() } });
  chrome.runtime.sendMessage({ type: 'pickerResult', selector, label }).catch(() => {});
}

function onKeyDown(e) {
  if (!pickerActive) return;
  if (e.key === 'Escape') {
    deactivate();
    chrome.storage.local.set({ pickerResult: { cancelled: true, ts: Date.now() } });
    chrome.runtime.sendMessage({ type: 'pickerCancelled' }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'startPicker') {
    activate();
    sendResponse({ ok: true });
  }
  return true;
});
