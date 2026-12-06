(function () {
    if (window.__ttLoaded) return;
    window.__ttLoaded = true;
    window.__ttSpd = 1;

    // Generate a random integer once for this script instance
    const INSTANCE_ID = (() => {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return 100000 + (buf[0] % 900000);
    })();

    const DASHBOARD_CHANNEL = 'tt_ai_dashboard_channel';
    const dashChan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DASHBOARD_CHANNEL) : null;

    // Silent audio loop to help keep tab/audio context alive on Android
    try {
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ac.createOscillator();
        const g = ac.createGain();
        g.gain.value = 0.0001;
        osc.connect(g);
        g.connect(ac.destination);
        osc.start();
    } catch (e) {}

    // Time-scale & background frame hooks
    let baseP = performance.now(), lastRealP = baseP;
    let baseD = Date.now(), lastRealD = baseD;
    let rafCb = null;
    const origP = performance.now.bind(performance);
    const origD = Date.now.bind(Date);
    const origRAF = window.requestAnimationFrame;

    const isActiveMatch = () => Boolean(window.tt && window.tt.aE && window.tt.aE.a48 === 1 && window.tt.aE.lT);

    performance.now = function () {
        const now = origP();
        const mult = isActiveMatch() ? window.__ttSpd : 1;
        baseP += (now - lastRealP) * mult;
        lastRealP = now;
        return baseP;
    };

    Date.now = function () {
        const now = origD();
        const mult = isActiveMatch() ? window.__ttSpd : 1;
        baseD += (now - lastRealD) * mult;
        lastRealD = now;
        return baseD;
    };

    window.requestAnimationFrame = function (cb) {
        rafCb = cb;
        return origRAF.call(window, cb);
    };

    // Unthrottled Web Worker clock
    const wk = new Worker(URL.createObjectURL(new Blob(
        ['setInterval(()=>postMessage(1),30);'],
        { type: 'text/javascript' }
    )));

    // Neuroevolution brain (saved in localStorage under tt_nn)
    let brain = JSON.parse(localStorage.getItem('tt_nn') || 'null') || {
        gen: 1,
        best: 0,
        w: Array.from({ length: 48 }, () => Math.random() * 2 - 1)
    };
    brain.instanceId = INSTANCE_ID;

    let curW = brain.w.map(v => v + (brain.gen > 1 ? (Math.random() - 0.5) * 0.3 : 0));
    let maxPct = 0, inMatch = false, spawned = false, menuCd = 0;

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
            const clean = dashboardUrl.split('#')[0];
            return `${clean}#${encodeURIComponent(JSON.stringify(payload))}`;
        }
        return null;
    }

    function runNN(inp) {
        let h = [];
        for (let j = 0; j < 6; j++) {
            let s = 0;
            for (let i = 0; i < 5; i++) s += inp[i] * curW[i * 6 + j];
            h.push(Math.tanh(s));
        }
        let out = [];
        for (let k = 0; k < 3; k++) {
            let s = 0;
            for (let j = 0; j < 6; j++) s += h[j] * curW[30 + j * 3 + k];
            out.push(1 / (1 + Math.exp(-s)));
        }
        return out;
    }

    window.__aiBridge = {
        instanceId: INSTANCE_ID,
        getBrain: () => ({ instanceId: INSTANCE_ID, gen: brain.gen, best: brain.best, w: brain.w }),
        send: (url = '') => pushToDashboard(url)
    };

    // Patch & boot game engine
    fetch('/').then(r => r.text()).then(h => {
        const p = h
            .replace('m.n=1;', 'm.n=1;window.tt={aE,ah,bB,ap,am,aS};')
            .replace('window.onload=function(){c2();};', 'c2();');
        const m = p.match(/<script>([\s\S]*?)<\/script>/);
        if (!m) return;

        document.open();
        document.write(
            '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,maximum-scale=1">' +
            '<style>html,body{overflow:hidden;padding:0;margin:0;background:black;color:white;}*{box-sizing:border-box;}</style>' +
            '</head><body><canvas id="canvasA" width="128" height="128"></canvas><script>' +
            m[1] +
            '<\/script></body></html>'
        );
        document.close();

        let on = false, boatCd = 0;

        // AI Toggle Button
        const b = document.createElement('button');
        b.innerText = 'NN G' + brain.gen + ' #' + INSTANCE_ID + ': OFF';
        b.style.cssText = 'position:fixed;top:46px;left:35%;transform:translateX(-50%);z-index:999999;padding:6px 10px;background:#222;color:#fff;border:2px solid #fff;font-family:monospace;font-weight:bold;border-radius:6px;font-size:12px;';
        b.onclick = () => {
            on = !on;
            b.innerText = on ? 'NN G' + brain.gen + ' #' + INSTANCE_ID + ': ON' : 'NN G' + brain.gen + ' #' + INSTANCE_ID + ': OFF';
            b.style.background = on ? '#0a6e0a' : '#222';
            pushToDashboard();
        };
        document.body.appendChild(b);

        // Speed Toggle Button
        const sb = document.createElement('button');
        sb.innerText = 'SPD: 1x';
        sb.style.cssText = 'position:fixed;top:46px;left:70%;transform:translateX(-50%);z-index:999999;padding:6px 10px;background:#222;color:#0ff;border:2px solid #0ff;font-family:monospace;font-weight:bold;border-radius:6px;font-size:12px;';
        sb.onclick = () => {
            window.__ttSpd = window.__ttSpd === 1 ? 10 : 1;
            sb.innerText = 'SPD: ' + window.__ttSpd + 'x';
        };
        document.body.appendChild(sb);

        pushToDashboard();

        // Background Worker Decision Loop
        wk.onmessage = () => {
            if (document.hidden && rafCb) rafCb(origP());
            if (!on || !window.tt) return;

            const { aE, ah, bB, ap, am, aS } = window.tt;

            // Match ended / Menu screen: evolve, send to dashboard & auto-rematch
            if (!aE || aE.a48 !== 1 || !aE.lT) {
                spawned = false;
                if (inMatch) {
                    inMatch = false;
                    if (maxPct > brain.best) {
                        brain.best = maxPct;
                        brain.w = curW.slice();
                    }
                    brain.gen++;
                    brain.instanceId = INSTANCE_ID;
                    localStorage.setItem('tt_nn', JSON.stringify(brain));
                    curW = brain.w.map(v => v + (Math.random() - 0.5) * 0.25);
                    maxPct = 0;
                    b.innerText = 'NN G' + brain.gen + ' #' + INSTANCE_ID + ': ON';
                    pushToDashboard();
                    menuCd = origD() + 2500;
                }
                if (origD() > menuCd) {
                    const c = document.getElementById('canvasA');
                    if (c) {
                        const r = c.getBoundingClientRect();
                        c.dispatchEvent(new MouseEvent('mousedown', { clientX: r.width * 0.65, clientY: r.height * 0.52, bubbles: true }));
                        c.dispatchEvent(new MouseEvent('mouseup', { clientX: r.width * 0.65, clientY: r.height * 0.52, bubbles: true }));
                    }
                    menuCd = origD() + 2000;
                }
                return;
            }

            // Auto-spawn phase
            if (aE.iB) {
                if (!spawned && am && aS) {
                    let bestIdx = -1, bestScore = -1, w = am.width, ht = am.height;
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
                    if (bestIdx !== -1) { bB.iD.iE(bestIdx); spawned = true; }
                }
                return;
            }

            // Active gameplay loop
            inMatch = true;
            const me = aE.fV;
            if (!ah || !ah.nl || ah.nl[me] === 0) return;

            const t = ah.hn[me], l = ah.hZ[me], pct = l / (aE.kt || 1);
            if (pct > maxPct) maxPct = pct;

            if (ap.ju.kM(me, true) || ap.ju.kR(me, true)) {
                const hasN = ap.ju.kS() ? 1 : 0;
                const tgt = hasN ? aE.fi : ap.ju.kY(me);
                const eT = hasN ? 1 : (ah.hn[tgt] || 1);
                const eL = hasN ? 1 : (ah.hZ[tgt] || 1);

                const out = runNN([
                    Math.min(t / (l + 1), 10) / 10,
                    hasN,
                    Math.min(t / eT, 5) / 5,
                    Math.min(l / eL, 5) / 5,
                    pct
                ]);

                const ratio = Math.floor(100 + out[2] * 500);
                if (hasN && out[0] > 0.55) bB.iD.iK(ratio, aE.fi);
                else if (!hasN && out[1] > 0.6 && t > eT * 1.3) bB.iD.iK(ratio, tgt);
            } else if (origD() > boatCd && t > l * 3) {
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
                    boatCd = origD() + 4000;
                }
            }
        };
    });
})();
