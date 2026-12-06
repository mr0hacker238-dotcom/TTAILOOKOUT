(() => {
    if (window.__ttOfflineAiLoaded) return;
    window.__ttOfflineAiLoaded = true;
    window.__ttSpd = 1;

    // Generate a random 6-digit integer once per script load
    const INSTANCE_ID = (() => {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return 100000 + (buf[0] % 900000);
    })();

    const DASHBOARD_CHANNEL = 'tt_ai_dashboard_channel';
    const STORAGE_KEY = 'tt_nn';
    const dashChan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DASHBOARD_CHANNEL) : null;

    // Keep AudioContext awake on mobile/background ticks if supported
    try {
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ac.createOscillator();
        const g = ac.createGain();
        g.gain.value = 0.0001;
        osc.connect(g);
        g.connect(ac.destination);
        osc.start();
    } catch (e) {}

    const origP = performance.now.bind(performance);
    const origD = Date.now.bind(Date);
    const origRAF = window.requestAnimationFrame.bind(window);

    let baseP = origP();
    let lastRealP = baseP;
    let baseD = origD();
    let lastRealD = baseD;
    let rafCb = null;

    function isOfflineOrLocalMatch() {
        const tt = window.tt;
        if (!tt || !tt.aE || !tt.aE.lT) return false;
        // Require active match flag and non-multiplayer / local state when available
        return tt.aE.a48 === 1 && !tt.aE.isMultiplayer;
    }

    performance.now = function () {
        const now = origP();
        const mult = isOfflineOrLocalMatch() ? window.__ttSpd : 1;
        baseP += (now - lastRealP) * mult;
        lastRealP = now;
        return baseP;
    };

    Date.now = function () {
        const now = origD();
        const mult = isOfflineOrLocalMatch() ? window.__ttSpd : 1;
        baseD += (now - lastRealD) * mult;
        lastRealD = now;
        return baseD;
    };

    window.requestAnimationFrame = function (cb) {
        rafCb = cb;
        return origRAF(cb);
    };

    const wk = new Worker(URL.createObjectURL(new Blob(
        ['setInterval(() => postMessage(1), 40);'],
        { type: 'text/javascript' }
    )));

    function loadBrain() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (saved && Array.isArray(saved.w) && saved.w.length === 48) {
                return {
                    instanceId: INSTANCE_ID,
                    gen: Number(saved.gen) || 1,
                    best: Number(saved.best) || 0,
                    w: saved.w
                };
            }
        } catch (e) {}
        return {
            instanceId: INSTANCE_ID,
            gen: 1,
            best: 0,
            w: Array.from({ length: 48 }, () => Math.random() * 2 - 1)
        };
    }

    let brain = loadBrain();
    let curW = brain.w.map(v => v + (brain.gen > 1 ? (Math.random() - 0.5) * 0.25 : 0));
    let maxPct = 0;
    let inMatch = false;
    let spawned = false;
    let boatCd = 0;
    let enabled = false;

    function pushToDashboard(dashboardUrl = '') {
        const payload = {
            instanceId: INSTANCE_ID,
            gen: brain.gen,
            best: brain.best,
            w: brain.w,
            sentAt: origD()
        };
        if (dashChan) {
            dashChan.postMessage({ type: 'BRAIN_UPDATE', payload });
        }
        if (dashboardUrl) {
            const base = dashboardUrl.split('#')[0];
            return `${base}#${encodeURIComponent(JSON.stringify(payload))}`;
        }
        return null;
    }

    function runNN(inp) {
        const h = new Array(6);
        for (let j = 0; j < 6; j++) {
            let s = 0;
            for (let i = 0; i < 5; i++) s += inp[i] * curW[i * 6 + j];
            h[j] = Math.tanh(s);
        }
        const out = new Array(3);
        for (let k = 0; k < 3; k++) {
            let s = 0;
            for (let j = 0; j < 6; j++) s += h[j] * curW[30 + j * 3 + k];
            out[k] = 1 / (1 + Math.exp(-s));
        }
        return out;
    }

    function mountControls(toggleBtn, speedBtn) {
        const updateToggleLabel = () => {
            toggleBtn.innerText = `AI #${INSTANCE_ID} G${brain.gen}: ${enabled ? 'ON' : 'OFF'}`;
            toggleBtn.style.background = enabled ? '#0a6e0a' : '#222';
        };

        toggleBtn.onclick = () => {
            enabled = !enabled;
            updateToggleLabel();
            pushToDashboard();
        };

        speedBtn.onclick = () => {
            window.__ttSpd = window.__ttSpd === 1 ? 5 : 1;
            speedBtn.innerText = `SPD: ${window.__ttSpd}x`;
        };

        updateToggleLabel();
        document.body.appendChild(toggleBtn);
        document.body.appendChild(speedBtn);
        return updateToggleLabel;
    }

    window.__aiBridge = {
        instanceId: INSTANCE_ID,
        getBrain: () => ({ instanceId: INSTANCE_ID, gen: brain.gen, best: brain.best, w: brain.w }),
        send: (url = '') => pushToDashboard(url)
    };

    fetch('/').then(r => r.text()).then(html => {
        const patched = html
            .replace('m.n=1;', 'm.n=1;window.tt={aE,ah,bB,ap,am,aS};')
            .replace('window.onload=function(){c2();};', 'c2();');
        const scriptMatch = patched.match(/<script>([\s\S]*?)<\/script>/);
        if (!scriptMatch) return;

        document.open();
        document.write(
            '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,maximum-scale=1">' +
            '<style>html,body{overflow:hidden;padding:0;margin:0;background:black;color:white;}*{box-sizing:border-box;}</style>' +
            '</head><body><canvas id="canvasA" width="128" height="128"></canvas><script>' +
            scriptMatch[1] +
            '<\/script></body></html>'
        );
        document.close();

        const b = document.createElement('button');
        b.style.cssText = 'position:fixed;top:46px;left:35%;transform:translateX(-50%);z-index:999999;padding:6px 10px;color:#fff;border:2px solid #fff;font-family:monospace;font-weight:bold;border-radius:6px;font-size:12px;';

        const sb = document.createElement('button');
        sb.innerText = 'SPD: 1x';
        sb.style.cssText = 'position:fixed;top:46px;left:70%;transform:translateX(-50%);z-index:999999;padding:6px 10px;background:#222;color:#0ff;border:2px solid #0ff;font-family:monospace;font-weight:bold;border-radius:6px;font-size:12px;';

        const refreshBtn = mountControls(b, sb);
        pushToDashboard();

        wk.onmessage = () => {
            if (document.hidden && rafCb) rafCb(origP());
            if (!enabled || !isOfflineOrLocalMatch()) {
                if (inMatch) {
                    inMatch = false;
                    spawned = false;
                    if (maxPct > brain.best) {
                        brain.best = maxPct;
                        brain.w = curW.slice();
                    }
                    brain.gen++;
                    brain.instanceId = INSTANCE_ID;
                    try {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(brain));
                    } catch (e) {}
                    curW = brain.w.map(v => v + (Math.random() - 0.5) * 0.25);
                    maxPct = 0;
                    refreshBtn();
                    pushToDashboard();
                }
                return;
            }

            const { aE, ah, bB, ap, am, aS } = window.tt;
            if (!aE || !ah || !bB || !ap) return;

            if (aE.iB) {
                if (!spawned && am && aS && typeof bB.iD?.iE === 'function') {
                    let bestIdx = -1, bestScore = -1;
                    const w = am.width, ht = am.height;
                    for (let k = 0; k < 50; k++) {
                        const rx = Math.floor(w * (0.15 + Math.random() * 0.7));
                        const ry = Math.floor(ht * (0.15 + Math.random() * 0.7));
                        const idx = ry * w + rx;
                        if (aS[idx] === aE.fi) {
                            let open = 0;
                            for (let dx = -4; dx <= 4; dx += 2) {
                                for (let dy = -4; dy <= 4; dy += 2) {
                                    const nIdx = (ry + dy) * w + (rx + dx);
                                    if (nIdx >= 0 && nIdx < aS.length && aS[nIdx] === aE.fi) open++;
                                }
                            }
                            if (open > bestScore) { bestScore = open; bestIdx = idx; }
                        }
                    }
                    if (bestIdx !== -1) {
                        bB.iD.iE(bestIdx);
                        spawned = true;
                    }
                }
                return;
            }

            inMatch = true;
            const me = aE.fV;
            if (!ah.nl || ah.nl[me] === 0) return;

            const t = ah.hn?.[me] || 0;
            const l = ah.hZ?.[me] || 0;
            const pct = l / (aE.kt || 1);
            if (pct > maxPct) maxPct = pct;

            const nowReal = origD();
            if (ap.ju?.kM?.(me, true) || ap.ju?.kR?.(me, true)) {
                const hasN = ap.ju.kS?.() ? 1 : 0;
                const tgt = hasN ? aE.fi : ap.ju.kY?.(me);
                const eT = hasN ? 1 : (ah.hn?.[tgt] || 1);
                const eL = hasN ? 1 : (ah.hZ?.[tgt] || 1);

                const out = runNN([
                    Math.min(t / (l + 1), 10) / 10,
                    hasN,
                    Math.min(t / eT, 5) / 5,
                    Math.min(l / eL, 5) / 5,
                    pct
                ]);

                const ratio = Math.floor(100 + out[2] * 500);
                if (typeof bB.iD?.iK === 'function') {
                    if (hasN && out[0] > 0.55) bB.iD.iK(ratio, aE.fi);
                    else if (!hasN && out[1] > 0.6 && t > eT * 1.3) bB.iD.iK(ratio, tgt);
                }
            } else if (am && nowReal > boatCd && t > l * 3 && typeof bB.iD?.iP === 'function') {
                let best = -1, minT = Infinity;
                for (let i = 0; i < aE.fi; i++) {
                    if (i !== me && ah.nl[i] > 0 && ah.hn[i] < minT) {
                        minT = ah.hn[i];
                        best = i;
                    }
                }
                if (best !== -1 && t > minT * 2) {
                    const cx = (ah.jh[best] + ah.ji[best]) >> 1;
                    const cy = (ah.jj[best] + ah.jk[best]) >> 1;
                    bB.iD.iP(307, cy * am.width + cx);
                    boatCd = nowReal + 4000;
                }
            }
        };
    });
})();
