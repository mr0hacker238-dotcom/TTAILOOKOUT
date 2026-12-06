(() => {
  if (window.__fxStyleHud) return;

  const STORAGE_KEY = 'fx_style_hud_v1';
  const defaultCfg = {
    enabled: true,
    presets: [10, 25, 50, 75, 100],
    showTick: true,
    compact: false,
  };

  let cfg = { ...defaultCfg };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) cfg = { ...defaultCfg, ...saved };
  } catch {}

  const saveCfg = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch {}
  };

  // Hook into your slider/input or callback when a preset percentage is picked
  window.__onFxSelectPercent = window.__onFxSelectPercent || ((pct) => {
    const range = document.querySelector('input[type="range"]');
    if (range) {
      const min = Number(range.min || 0);
      const max = Number(range.max || 100);
      range.value = min + ((max - min) * pct) / 100;
      range.dispatchEvent(new Event('input', { bubbles: true }));
      range.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  const bar = document.createElement('div');
  bar.id = 'fx-style-hud';
  bar.style.cssText = [
    'position:fixed;bottom:14px;right:14px;z-index:999999;',
    'display:flex;flex-direction:column;gap:6px;padding:8px 10px;',
    'background:rgba(15,17,23,0.88);backdrop-filter:blur(6px);',
    'color:#f3f4f6;border:1px solid rgba(255,255,255,0.16);',
    'border-radius:10px;font-family:system-ui,sans-serif;font-size:12px;',
  ].join('');

  const topRow = document.createElement('div');
  topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;';

  const statusEl = document.createElement('span');
  statusEl.style.cssText = 'font-family:monospace;color:#93c5fd;';
  statusEl.textContent = 'FX HUD • Tick: 0';

  const toggleBtn = document.createElement('button');
  toggleBtn.textContent = cfg.enabled ? 'Hide' : 'Show';
  toggleBtn.style.cssText =
    'background:#1f2937;color:#fff;border:1px solid #374151;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:11px;';

  const pctRow = document.createElement('div');
  pctRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';

  function renderPresets() {
    pctRow.innerHTML = '';
    cfg.presets.forEach((pct) => {
      const btn = document.createElement('button');
      btn.textContent = `${pct}%`;
      btn.style.cssText = [
        'background:#2563eb;color:#fff;border:none;border-radius:6px;',
        'padding:5px 8px;cursor:pointer;font-weight:600;font-size:12px;',
      ].join('');
      btn.onclick = () => window.__onFxSelectPercent(pct);
      pctRow.appendChild(btn);
    });
  }

  toggleBtn.onclick = () => {
    cfg.enabled = !cfg.enabled;
    toggleBtn.textContent = cfg.enabled ? 'Hide' : 'Show';
    pctRow.style.display = cfg.enabled ? 'flex' : 'none';
    statusEl.style.display = cfg.showTick && cfg.enabled ? 'inline' : 'none';
    saveCfg();
  };

  topRow.append(statusEl, toggleBtn);
  bar.append(topRow, pctRow);
  document.body.appendChild(bar);
  renderPresets();

  window.__fxStyleHud = {
    setTick(tick) {
      if (cfg.showTick) statusEl.textContent = `FX HUD • Tick: ${tick}`;
    },
    setPresets(list) {
      if (Array.isArray(list) && list.length) {
        cfg.presets = list.map((n) => Math.max(0, Math.min(100, Number(n) || 0)));
        saveCfg();
        renderPresets();
      }
    },
    config: cfg,
  };
})();
