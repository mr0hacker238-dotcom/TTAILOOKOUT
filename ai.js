(() => {
  if (window.__aiInstanceLoaded) return;
  window.__aiInstanceLoaded = true;

  // Generate a random integer once when ai.js loads (100000 - 999999)
  const INSTANCE_ID = (() => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return 100000 + (buf[0] % 900000);
  })();

  const STORAGE_KEY = 'tt_ai_brain_v1';
  const CHANNEL_NAME = 'tt_ai_dashboard_channel';
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

  const defaultBrain = () => ({
    instanceId: INSTANCE_ID,
    gen: 1,
    best: 0,
    w: Array.from({ length: 48 }, () => Math.random() * 2 - 1),
  });

  function loadBrain() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultBrain();
      const parsed = JSON.parse(raw);
      return {
        instanceId: INSTANCE_ID,
        gen: Number(parsed.gen) || 1,
        best: Number(parsed.best) || 0,
        w: Array.isArray(parsed.w) ? parsed.w : defaultBrain().w,
      };
    } catch {
      return defaultBrain();
    }
  }

  function buildPayload(brainData) {
    return {
      instanceId: INSTANCE_ID,
      gen: Number(brainData.gen) || 1,
      best: Number(brainData.best) || 0,
      w: Array.isArray(brainData.w) ? brainData.w : [],
      sentAt: Date.now(),
    };
  }

  function sendToDashboard(brainData, dashboardUrl = '') {
    const payload = buildPayload(brainData);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}

    if (channel) {
      channel.postMessage({ type: 'BRAIN_UPDATE', payload });
    }

    if (dashboardUrl) {
      const cleanBase = dashboardUrl.split('#')[0];
      return `${cleanBase}#${encodeURIComponent(JSON.stringify(payload))}`;
    }
    return null;
  }

  let currentBrain = loadBrain();

  function updateProgress(newGen, newBest, newWeights, dashboardUrl = '') {
    currentBrain = {
      instanceId: INSTANCE_ID,
      gen: Number(newGen) || currentBrain.gen,
      best: Math.max(Number(currentBrain.best) || 0, Number(newBest) || 0),
      w: Array.isArray(newWeights) ? newWeights : currentBrain.w,
    };
    return sendToDashboard(currentBrain, dashboardUrl);
  }

  window.__aiBridge = {
    instanceId: INSTANCE_ID,
    getBrain: () => buildPayload(currentBrain),
    send: (dashboardUrl = '') => sendToDashboard(currentBrain, dashboardUrl),
    update: (newGen, newBest, newWeights, dashboardUrl = '') =>
      updateProgress(newGen, newBest, newWeights, dashboardUrl),
  };

  // Send initial instanceId & current state on load
  sendToDashboard(currentBrain);
})();
