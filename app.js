(() => {
  'use strict';

  const { generateQR, renderQRToCanvas, renderQRToSVG } = window.QRStudio;

const STORAGE_HISTORY_KEY = 'qr_studio_history_v1';
const STORAGE_THEME_KEY = 'qr_studio_theme_v1';

const state = {
  activeType: 'url',
  moduleStyle: 'square',
  eyeStyle: 'square',
  fgColor: '#0f172a',
  bgColor: '#ffffff',
  ecLevel: 'H',
  exportSize: 4096,
  margin: 7,
  logoImage: null,
  logoDataUrl: null,
  logoScale: 0.22,
  currentQR: null,
  currentPayload: '',
};

const els = {
  themeToggle: document.getElementById('themeToggle'),
  themeLabel: document.getElementById('themeLabel'),
  tabs: document.querySelectorAll('.tab'),
  panels: document.querySelectorAll('.tab-panel'),
  payloadCounter: document.getElementById('payloadCounter'),

  // URL
  urlInput: document.getElementById('urlInput'),
  urlPresetBtns: document.querySelectorAll('[data-url-preset]'),
  urlClearBtn: document.querySelector('[data-url-clear]'),

  // Text
  textInput: document.getElementById('textInput'),

  // Wi-Fi
  wifiSsid: document.getElementById('wifiSsid'),
  wifiEncryption: document.getElementById('wifiEncryption'),
  wifiPasswordWrap: document.getElementById('wifiPasswordWrap'),
  wifiPassword: document.getElementById('wifiPassword'),
  toggleWifiPass: document.getElementById('toggleWifiPass'),
  wifiHidden: document.getElementById('wifiHidden'),

  // Email
  emailTo: document.getElementById('emailTo'),
  emailSubject: document.getElementById('emailSubject'),
  emailBody: document.getElementById('emailBody'),

  // Phone / SMS
  phoneMode: document.getElementById('phoneMode'),
  phoneNumber: document.getElementById('phoneNumber'),
  phoneName: document.getElementById('phoneName'),
  smsMessageWrap: document.getElementById('smsMessageWrap'),
  smsMessage: document.getElementById('smsMessage'),

  // vCard
  vcardFirst: document.getElementById('vcardFirst'),
  vcardLast: document.getElementById('vcardLast'),
  vcardPhone: document.getElementById('vcardPhone'),
  vcardEmail: document.getElementById('vcardEmail'),
  vcardOrg: document.getElementById('vcardOrg'),
  vcardUrl: document.getElementById('vcardUrl'),

  // Appearance
  moduleStyleBtns: document.querySelectorAll('[data-module-style]'),
  eyeStyleBtns: document.querySelectorAll('[data-eye-style]'),
  fgColor: document.getElementById('fgColor'),
  fgHex: document.getElementById('fgHex'),
  bgColor: document.getElementById('bgColor'),
  bgHex: document.getElementById('bgHex'),
  swapColorsBtn: document.getElementById('swapColorsBtn'),
  paletteDots: document.querySelectorAll('.palette-dot'),
  contrastWarning: document.getElementById('contrastWarning'),
  resetStyleBtn: document.getElementById('resetStyleBtn'),

  // Logo
  logoInput: document.getElementById('logoInput'),
  removeLogoBtn: document.getElementById('removeLogoBtn'),
  logoScaleWrap: document.getElementById('logoScaleWrap'),
  logoScale: document.getElementById('logoScale'),
  logoScaleVal: document.getElementById('logoScaleVal'),

  // Preview & Exports
  qrCanvas: document.getElementById('qrCanvas'),
  emptyState: document.getElementById('emptyState'),
  errorState: document.getElementById('errorState'),
  errorMessage: document.getElementById('errorMessage'),
  metaName: document.getElementById('metaName'),
  metaVersion: document.getElementById('metaVersion'),
  metaGrid: document.getElementById('metaGrid'),
  metaMode: document.getElementById('metaMode'),
  metaEc: document.getElementById('metaEc'),
  downloadPngBtn: document.getElementById('downloadPngBtn'),
  downloadSvgBtn: document.getElementById('downloadSvgBtn'),
  copyPngBtn: document.getElementById('copyPngBtn'),
  copyPayloadBtn: document.getElementById('copyPayloadBtn'),
  rawPayloadPreview: document.getElementById('rawPayloadPreview'),

  // History
  historyList: document.getElementById('historyList'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('visible');
  }, 2200);
}

function escapeWifiField(val) {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

function escapeVCard(val) {
  return val.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

function buildPayload() {
  switch (state.activeType) {
    case 'url': {
      return els.urlInput.value.trim();
    }
    case 'text': {
      return els.textInput.value;
    }
    case 'wifi': {
      const ssid = els.wifiSsid.value.trim();
      if (!ssid) return '';
      const enc = els.wifiEncryption.value;
      const pass = els.wifiPassword.value;
      const hidden = els.wifiHidden.checked ? 'true' : 'false';
      const passPart = enc === 'nopass' ? '' : `P:${escapeWifiField(pass)};`;
      return `WIFI:T:${enc};S:${escapeWifiField(ssid)};${passPart}H:${hidden};;`;
    }
    case 'email': {
      const to = els.emailTo.value.trim();
      const subject = els.emailSubject.value.trim();
      const body = els.emailBody.value.trim();
      if (!to && !subject && !body) return '';
      const params = new URLSearchParams();
      if (subject) params.set('subject', subject);
      if (body) params.set('body', body);
      const qs = params.toString();
      return `mailto:${to}${qs ? '?' + qs : ''}`;
    }
    case 'phone': {
      const num = els.phoneNumber.value.trim();
      if (!num) return '';
      if (els.phoneMode.value === 'sms') {
        const msg = els.smsMessage.value;
        return msg ? `SMSTO:${num}:${msg}` : `SMSTO:${num}`;
      }
      const name = els.phoneName.value.trim();
      if (name) {
        const parts = name.split(/\s+/);
        const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : name;
        const last = parts.length > 1 ? parts[parts.length - 1] : '';
        return [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `N:${escapeVCard(last)};${escapeVCard(first)};;;`,
          `FN:${escapeVCard(name)}`,
          `TEL;TYPE=CELL:${num}`,
          'END:VCARD',
        ].join('\n');
      }
      return `tel:${num}`;
    }
    case 'vcard': {
      const first = els.vcardFirst.value.trim();
      const last = els.vcardLast.value.trim();
      const phone = els.vcardPhone.value.trim();
      const email = els.vcardEmail.value.trim();
      const org = els.vcardOrg.value.trim();
      const url = els.vcardUrl.value.trim();
      if (!first && !last && !phone && !email && !org && !url) return '';
      const fullName = [first, last].filter(Boolean).join(' ') || org || email || phone;
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escapeVCard(last)};${escapeVCard(first)};;;`,
        `FN:${escapeVCard(fullName)}`,
      ];
      if (org) lines.push(`ORG:${escapeVCard(org)}`);
      if (phone) lines.push(`TEL;TYPE=CELL:${phone}`);
      if (email) lines.push(`EMAIL:${email}`);
      if (url) lines.push(`URL:${url}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    default:
      return '';
  }
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function checkContrast() {
  const fg = hexToRgb(state.fgColor);
  const bg = hexToRgb(state.bgColor);
  if (!fg || !bg) return;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  // Warn when contrast is low (< 3.0)
  els.contrastWarning.classList.toggle('hidden', ratio >= 3.0);
}

function setExportEnabled(enabled) {
  els.downloadPngBtn.disabled = !enabled;
  els.downloadSvgBtn.disabled = !enabled;
  els.copyPngBtn.disabled = !enabled;
  els.copyPayloadBtn.disabled = !enabled;
}

function getActiveLabel() {
  if (state.activeType === 'phone') {
    return els.phoneName.value.trim();
  }
  return '';
}

function makeExportBasename() {
  const label = getActiveLabel();
  if (!label) return `qr-${state.activeType}`;
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug ? `qr-${state.activeType}-${slug}` : `qr-${state.activeType}`;
}

function updateQR() {
  const payload = buildPayload();
  const label = getActiveLabel();
  state.currentPayload = payload;
  els.rawPayloadPreview.textContent = payload || '(empty)';

  if (label) {
    els.metaName.textContent = `Name: ${label}`;
    els.metaName.classList.remove('hidden');
  } else {
    els.metaName.textContent = '';
    els.metaName.classList.add('hidden');
  }

  const byteLen = new TextEncoder().encode(payload).length;
  els.payloadCounter.textContent = `${byteLen} ${byteLen === 1 ? 'byte' : 'bytes'}`;

  checkContrast();

  if (!payload) {
    state.currentQR = null;
    els.qrCanvas.classList.add('hidden');
    els.errorState.classList.add('hidden');
    els.emptyState.classList.remove('hidden');
    els.metaVersion.textContent = 'Version —';
    els.metaGrid.textContent = '— × —';
    els.metaMode.textContent = 'Mode —';
    els.metaEc.textContent = `EC ${state.ecLevel}`;
    setExportEnabled(false);
    return;
  }

  try {
    const qr = generateQR(payload, state.ecLevel);
    state.currentQR = qr;

    els.emptyState.classList.add('hidden');
    els.errorState.classList.add('hidden');
    els.qrCanvas.classList.remove('hidden');

    const dpr = Math.max(2, window.devicePixelRatio || 2);
    const previewSize = Math.min(2048, Math.max(1024, Math.round(512 * dpr)));
    renderQRToCanvas(els.qrCanvas, qr, {
      pixelSize: previewSize,
      margin: state.margin,
      fgColor: state.fgColor,
      bgColor: state.bgColor,
      moduleStyle: state.moduleStyle,
      eyeStyle: state.eyeStyle,
      logoImage: state.logoImage,
      logoScale: state.logoScale,
      snapToGrid: true,
    });

    els.metaVersion.textContent = `Version ${qr.version}`;
    els.metaGrid.textContent = `${qr.size} × ${qr.size}`;
    els.metaMode.textContent = qr.mode.charAt(0) + qr.mode.slice(1).toLowerCase();
    els.metaEc.textContent = `EC ${qr.ecLevel}`;
    setExportEnabled(true);
  } catch (err) {
    state.currentQR = null;
    els.qrCanvas.classList.add('hidden');
    els.emptyState.classList.add('hidden');
    els.errorState.classList.remove('hidden');
    els.errorMessage.textContent = err.message || 'Unable to encode payload.';
    setExportEnabled(false);
  }
}

// History management
function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistoryItem(type, payload, label = '') {
  if (!payload) return;
  const items = loadHistory().filter((item) => !(item.payload === payload && (item.label || '') === label));
  items.unshift({ type, payload, label, ts: Date.now() });
  const trimmed = items.slice(0, 6);
  try {
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
  renderHistory();
}

function renderHistory() {
  const items = loadHistory();
  els.historyList.innerHTML = '';
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'history-empty';
    li.textContent = 'Generated codes will appear here on export.';
    els.historyList.appendChild(li);
    return;
  }

  for (const item of items) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item';

    const textSpan = document.createElement('span');
    textSpan.className = 'history-text';
    textSpan.textContent = item.label
      ? `${item.label} — ${item.payload.replace(/\s+/g, ' ')}`
      : item.payload.replace(/\s+/g, ' ');

    const typeSpan = document.createElement('span');
    typeSpan.className = 'history-type';
    typeSpan.textContent = item.type;

    btn.appendChild(textSpan);
    btn.appendChild(typeSpan);
    btn.addEventListener('click', () => {
      if (item.payload.startsWith('tel:')) {
        switchTab('phone');
        els.phoneMode.value = 'tel';
        els.smsMessageWrap.classList.add('hidden');
        els.phoneNumber.value = item.payload.slice(4);
        els.phoneName.value = item.label || '';
      } else if (item.payload.startsWith('SMSTO:')) {
        switchTab('phone');
        els.phoneMode.value = 'sms';
        els.smsMessageWrap.classList.remove('hidden');
        const rest = item.payload.slice(6);
        const colonIdx = rest.indexOf(':');
        if (colonIdx === -1) {
          els.phoneNumber.value = rest;
          els.smsMessage.value = '';
        } else if (item.type === 'phone' && item.payload.startsWith('BEGIN:VCARD')) {
        switchTab('phone');
        els.phoneMode.value = 'tel';
        els.smsMessageWrap.classList.add('hidden');
        const fnMatch = item.payload.match(/^FN:(.*)$/m);
        const telMatch = item.payload.match(/^TEL[^:]*:(.*)$/m);
        els.phoneName.value = fnMatch ? fnMatch[1].replace(/\\([\\,;n])/g, (_, ch) => (ch === 'n' ? '\n' : ch)) : (item.label || '');
        els.phoneNumber.value = telMatch ? telMatch[1] : '';
      } else {
          els.phoneNumber.value = rest.slice(0, colonIdx);
          els.smsMessage.value = rest.slice(colonIdx + 1);
        }
        els.phoneName.value = item.label || '';
      } else if (item.type === 'phone' && item.payload.startsWith('BEGIN:VCARD')) {
        switchTab('phone');
        els.phoneMode.value = 'tel';
        els.smsMessageWrap.classList.add('hidden');
        const fnMatch = item.payload.match(/^FN:(.*)$/m);
        const telMatch = item.payload.match(/^TEL[^:]*:(.*)$/m);
        els.phoneName.value = fnMatch ? fnMatch[1].replace(/\\([\\,;n])/g, (_, ch) => (ch === 'n' ? '\n' : ch)) : (item.label || '');
        els.phoneNumber.value = telMatch ? telMatch[1] : '';
      } else {
        const targetTab = /^https?:\/\//i.test(item.payload) ? 'url' : 'text';
        switchTab(targetTab);
        if (targetTab === 'url') {
          els.urlInput.value = item.payload;
        } else if (item.type === 'phone' && item.payload.startsWith('BEGIN:VCARD')) {
        switchTab('phone');
        els.phoneMode.value = 'tel';
        els.smsMessageWrap.classList.add('hidden');
        const fnMatch = item.payload.match(/^FN:(.*)$/m);
        const telMatch = item.payload.match(/^TEL[^:]*:(.*)$/m);
        els.phoneName.value = fnMatch ? fnMatch[1].replace(/\\([\\,;n])/g, (_, ch) => (ch === 'n' ? '\n' : ch)) : (item.label || '');
        els.phoneNumber.value = telMatch ? telMatch[1] : '';
      } else {
          els.textInput.value = item.payload;
        }
      }
      updateQR();
      showToast('Loaded from history');
    });

    li.appendChild(btn);
    els.historyList.appendChild(li);
  }
}

function switchTab(type) {
  state.activeType = type;
  els.tabs.forEach((t) => {
    const active = t.dataset.type === type;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', String(active));
  });
  els.panels.forEach((p) => {
    p.classList.toggle('active', p.dataset.panel === type);
  });
}

function syncColorPair(which, hexValue) {
  const normalized = hexValue.startsWith('#') ? hexValue : `#${hexValue}`;
  if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) return;
  if (which === 'fg') {
    state.fgColor = normalized.toLowerCase();
    els.fgColor.value = state.fgColor;
    els.fgHex.value = state.fgColor;
  } else {
    state.bgColor = normalized.toLowerCase();
    els.bgColor.value = state.bgColor;
    els.bgHex.value = state.bgColor;
  }
  updateQR();
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  els.themeLabel.textContent = theme === 'dark' ? 'Light' : 'Dark';
  try {
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_THEME_KEY);
  } catch {
    // ignore
  }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(saved || (prefersDark ? 'dark' : 'light'));
}

function makeExportCanvas() {
  const exportCanvas = document.createElement('canvas');
  renderQRToCanvas(exportCanvas, state.currentQR, {
    pixelSize: state.exportSize,
    margin: state.margin,
    fgColor: state.fgColor,
    bgColor: state.bgColor,
    moduleStyle: state.moduleStyle,
    eyeStyle: state.eyeStyle,
    logoImage: state.logoImage,
    logoScale: state.logoScale,
    snapToGrid: true,
  });
  return exportCanvas;
}

function triggerDownload(blobOrUrl, filename) {
  const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (typeof blobOrUrl !== 'string') {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function bindEvents() {
  els.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  els.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      switchTab(tab.dataset.type);
      updateQR();
    });
  });

  // Live input listeners across all payload fields
  const liveInputs = [
    els.urlInput,
    els.textInput,
    els.wifiSsid,
    els.wifiEncryption,
    els.wifiPassword,
    els.wifiHidden,
    els.emailTo,
    els.emailSubject,
    els.emailBody,
    els.phoneMode,
    els.phoneNumber,
    els.phoneName,
    els.smsMessage,
    els.vcardFirst,
    els.vcardLast,
    els.vcardPhone,
    els.vcardEmail,
    els.vcardOrg,
    els.vcardUrl,
  ];
  liveInputs.forEach((el) => {
    el.addEventListener('input', updateQR);
    el.addEventListener('change', updateQR);
  });

  els.urlPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      els.urlInput.value = btn.dataset.urlPreset;
      updateQR();
    });
  });

  els.urlClearBtn.addEventListener('click', () => {
    els.urlInput.value = '';
    els.urlInput.focus();
    updateQR();
  });

  els.wifiEncryption.addEventListener('change', () => {
    els.wifiPasswordWrap.classList.toggle('hidden', els.wifiEncryption.value === 'nopass');
  });

  els.toggleWifiPass.addEventListener('click', () => {
    const isPass = els.wifiPassword.type === 'password';
    els.wifiPassword.type = isPass ? 'text' : 'password';
    els.toggleWifiPass.textContent = isPass ? 'Hide' : 'Show';
  });

  els.phoneMode.addEventListener('change', () => {
    els.smsMessageWrap.classList.toggle('hidden', els.phoneMode.value !== 'sms');
  });

  // Module & Eye style segmented buttons
  els.moduleStyleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.moduleStyle = btn.dataset.moduleStyle;
      els.moduleStyleBtns.forEach((b) => b.classList.toggle('active', b === btn));
      updateQR();
    });
  });

  els.eyeStyleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.eyeStyle = btn.dataset.eyeStyle;
      els.eyeStyleBtns.forEach((b) => b.classList.toggle('active', b === btn));
      updateQR();
    });
  });

  // Colors
  els.fgColor.addEventListener('input', (e) => syncColorPair('fg', e.target.value));
  els.bgColor.addEventListener('input', (e) => syncColorPair('bg', e.target.value));
  els.fgHex.addEventListener('input', (e) => syncColorPair('fg', e.target.value));
  els.bgHex.addEventListener('input', (e) => syncColorPair('bg', e.target.value));

  els.swapColorsBtn.addEventListener('click', () => {
    const prevFg = state.fgColor;
    const prevBg = state.bgColor;
    syncColorPair('fg', prevBg);
    syncColorPair('bg', prevFg);
  });

  els.paletteDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      syncColorPair('fg', dot.dataset.fg);
      syncColorPair('bg', dot.dataset.bg);
    });
  });

  els.resetStyleBtn.addEventListener('click', () => {
    state.moduleStyle = 'square';
    state.eyeStyle = 'square';
    els.moduleStyleBtns.forEach((b) => b.classList.toggle('active', b.dataset.moduleStyle === 'square'));
    els.eyeStyleBtns.forEach((b) => b.classList.toggle('active', b.dataset.eyeStyle === 'square'));
    syncColorPair('fg', '#0f172a');
    syncColorPair('bg', '#ffffff');
    showToast('Style reset');
  });

  // Center Logo
  els.logoInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        state.logoImage = img;
        state.logoDataUrl = dataUrl;
        els.removeLogoBtn.classList.remove('hidden');
        els.logoScaleWrap.classList.remove('hidden');
        updateQR();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });

  els.removeLogoBtn.addEventListener('click', () => {
    state.logoImage = null;
    state.logoDataUrl = null;
    els.logoInput.value = '';
    els.removeLogoBtn.classList.add('hidden');
    els.logoScaleWrap.classList.add('hidden');
    updateQR();
  });

  els.logoScale.addEventListener('input', (e) => {
    const pct = parseInt(e.target.value, 10);
    state.logoScale = pct / 100;
    els.logoScaleVal.textContent = `${pct}%`;
    updateQR();
  });

  // Exports
  els.downloadPngBtn.addEventListener('click', () => {
    if (!state.currentQR) return;
    const canvas = makeExportCanvas();
    canvas.toBlob((blob) => {
      if (!blob) return;
      triggerDownload(blob, `${makeExportBasename()}-${state.exportSize}px.png`);
      saveHistoryItem(state.activeType, state.currentPayload, getActiveLabel());
      showToast('Downloaded PNG');
    }, 'image/png');
  });

  els.downloadSvgBtn.addEventListener('click', () => {
    if (!state.currentQR) return;
    const svg = renderQRToSVG(state.currentQR, {
      pixelSize: state.exportSize,
      margin: state.margin,
      fgColor: state.fgColor,
      bgColor: state.bgColor,
      moduleStyle: state.moduleStyle,
      eyeStyle: state.eyeStyle,
      logoDataUrl: state.logoDataUrl,
      logoScale: state.logoScale,
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${makeExportBasename()}.svg`);
    saveHistoryItem(state.activeType, state.currentPayload, getActiveLabel());
    showToast('Downloaded SVG');
  });

  els.copyPngBtn.addEventListener('click', async () => {
    if (!state.currentQR) return;
    try {
      const canvas = makeExportCanvas();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob || !navigator.clipboard || !window.ClipboardItem) {
        throw new Error('Clipboard image copy not supported in this browser.');
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      saveHistoryItem(state.activeType, state.currentPayload, getActiveLabel());
      showToast('QR image copied to clipboard');
    } catch {
      showToast('Clipboard blocked — use Download PNG instead');
    }
  });

  els.copyPayloadBtn.addEventListener('click', async () => {
    if (!state.currentPayload) return;
    try {
      await navigator.clipboard.writeText(state.currentPayload);
      showToast('Payload text copied');
    } catch {
      showToast('Unable to access clipboard');
    }
  });

  els.clearHistoryBtn.addEventListener('click', () => {
    try {
      localStorage.removeItem(STORAGE_HISTORY_KEY);
    } catch {
      // ignore
    }
    renderHistory();
    showToast('History cleared');
  });
}

initTheme();
bindEvents();
renderHistory();
updateQR();
})();
