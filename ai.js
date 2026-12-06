(() => {
    if (window.__aiBridgeLoaded) return;
    window.__aiBridgeLoaded = true;

    const INSTANCE_ID = (() => {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return 100000 + (buf[0] % 900000);
    })();

    const CHANNEL_NAME = 'tt_ai_dashboard_channel';
    const STORAGE_KEY = 'tt_nn';
    const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

    function readBrain() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            return {
                instanceId: INSTANCE_ID,
                gen: Number(parsed?.gen) || 1,
                best: Number(parsed?.best) || 0,
                w: Array.isArray(parsed?.w) ? parsed.w : []
            };
        } catch {
            return { instanceId: INSTANCE_ID, gen: 1, best: 0, w: [] };
        }
    }

    function send(dashboardUrl = '') {
        const payload = { ...readBrain(), instanceId: INSTANCE_ID, sentAt: Date.now() };
        if (chan) {
            chan.postMessage({ type: 'BRAIN_UPDATE', payload });
        }
        if (dashboardUrl) {
            const base = dashboardUrl.split('#')[0];
            return `${base}#${encodeURIComponent(JSON.stringify(payload))}`;
        }
        return null;
    }

    window.__aiBridge = {
        instanceId: INSTANCE_ID,
        getBrain: readBrain,
        send
    };

    send();
})();
