(function () {
    if (window.__ttLoaded) return;
    window.__ttLoaded = true;
    window.__ttSpd = 1;

    const TAB_ID = 'T-' + Math.floor(100 + Math.random() * 900);
    const DC_WEBHOOK = '';

    try {
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ac.createOscillator();
        const g = ac.createGain();
        g.gain.value = 0.0001;
        osc.connect(g);
        g.connect(ac.destination);
        osc.start();
    } catch (e) {}

    let baseP = performance.now(), lastRealP = baseP;
    let baseD = Date.now(), lastRealD = baseD;
    let rafCb = null;
    const origP = performance.now.bind(performance);
    const origD = Date.now.bind(Date);
    const origRAF = window.requestAnimationFrame;

    performance.now = function () {
        const now = origP();
        const mult = (window.tt && window.tt.aE.a48 === 1 && window.tt.aE.lT) ? window.__ttSpd : 1;
        baseP += (now - lastRealP) * mult;
        lastRealP = now;
        return baseP;
    };

    Date.now = function () {
        const now = origD();
        const mult = (window.tt && window.tt.aE.a48 === 1 && window.tt.aE.lT) ? window.__ttSpd : 1;
        baseD += (now - lastRealD) * mult;
        lastRealD = now;
        return baseD;
    };

    window.requestAnimationFrame = function (cb) {
        rafCb = cb;
        return origRAF.call(window, cb);
    };

    const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(1),35);'], { type: 'text/javascript' })));

    function loadBrain() {
        return JSON.parse(localStorage.getItem('tt_nn') || 'null') || {
            gen: 1,
            best: 0,
            w: Array.from({ length: 48 }, () => Math.random() * 2 - 1)
        };
    }

    let brain = loadBrain();
    let curW = brain.w.map(v => v + (brain.gen > 1 ? (Math.random() - 0.5) * 0.3 : 0));
    let maxPct = 0, inMatch = false, spawned = false, menuCd = 0;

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

    function sendSeaAttack(ttObj, targetId) {
        const { ah, am, bB } = ttObj;
        const midX = Math.floor((ah.jh[targetId] + ah.ji[targetId]) / 2);
        const midY = Math.floor((ah.jj[targetId] + ah.jk[targetId]) / 2);
        const targetTile = (midY * am.width) + midX;
        bB.iD.iP(307, targetTile);
    }

    fetch('/').then(r => r.text()).then(h => {
        const p = h
            .replace('m.n=1;', 'm.n=1;window.tt={aE,ah,bB,ap,am,aS};')
            .replace('window.onload=function(){c2();};', 'c2();');
        const m = p.match(/<script>([\s\S]*?)<\/script>/);
        if (!m) return;

        document.open();
        document.write('<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,maximum-scale=1"><style>html,body{overflow:hidden;padding:0;margin:0;background:black;color:white;}*{box-sizing:border-box;}</style></head><body><canvas id="canvasA" width="128" height="128"></canvas><script>' + m[1] + '<\/script></body></html>');
        document.close();

        let on = false, boatTimer = 0;

        const b = document.createElement('button');
        b.innerText = `${TAB_ID} G${brain.gen}: OFF`;
        b.style.cssText = 'position:fixed;top:46px;left:35%;transform:translateX(-50%);z-index:999999;padding:6px 10px;background:#222;color:#fff;border:2px solid #fff;font-family:monospace;font-weight:bold;border-radius:6px;font-size:12px;';
        b.onclick = () => {
            on = !on;
            const latest = loadBrain();
            b.innerText = on ? `${TAB_ID} G${latest.gen}: ON` : `${TAB_ID} G${latest.gen}: OFF`;
            b.style.background = on ? '#0a6e0a' : '#222';
        };
        document.body.appendChild(b);

        const sb = document.createElement('button');
        sb.innerText = 'SPD: 1x';
        sb.style.cssText = 'position:fixed;top:46px;left:70%;transform:translateX(-50%);z-index:999999;padding:6px 10px;background:#222;color:#0ff;border:2px solid #0ff;font-family:monospace;font-weight:bold;border-radius:6px;font-size:12px;';
        sb.onclick = () => {
            window.__ttSpd = window.__ttSpd === 1 ? 5 : 1;
            sb.innerText = 'SPD: ' + window.__ttSpd + 'x';
        };
        document.body.appendChild(sb);

        wk.onmessage = () => {
            if (document.hidden && rafCb) rafCb(performance.now());
            if (!on || !window.tt) return;

            const { aE, ah, bB, ap, am, aS } = window.tt;

            if (aE.a48 !== 1 || !aE.lT) {
                spawned = false;
                if (inMatch) {
                    inMatch = false;
                    const shared = loadBrain();
                    const isRecord = maxPct > shared.best;
                    if (isRecord) {
                        shared.best = maxPct;
                        shared.w = curW;
                    }
                    shared.gen++;
                    localStorage.setItem('tt_nn', JSON.stringify(shared));

                    if (isRecord && DC_WEBHOOK.startsWith('https://')) {
                        fetch(DC_WEBHOOK, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                username: 'Territorial AI Swarm',
                                embeds: [{
                                    title: `🏆 New Swarm Record (${TAB_ID})`,
                                    color: 15844367,
                                    fields: [
                                        { name: 'Generation', value: 'G' + shared.gen, inline: true },
                                        { name: 'Best Map Control', value: (shared.best * 100).toFixed(2) + '%', inline: true }
                                    ]
                                }]
                            })
                        }).catch(() => {});
                    }

                    curW = shared.w.map(v => v + (Math.random() - 0.5) * 0.25);
                    maxPct = 0;
                    b.innerText = `${TAB_ID} G${shared.gen}: ON`;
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
                                    if (aS[(ry + dy) * w + (rx + dx)] === aE.fi) open++;
                                }
                            }
                            if (open > bestScore) { bestScore = open; bestIdx = idx; }
                        }
                    }
                    if (bestIdx !== -1) { bB.iD.iE(bestIdx); spawned = true; }
                }
                return;
            }

            inMatch = true;
            const me = aE.fV;
            if (ah.nl[me] === 0) return;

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
            } else if (Date.now() > boatTimer && t > l * 3) {
                let best = -1, minT = Infinity;
                for (let i = 0; i < aE.fi; i++) {
                    if (i !== me && ah.nl[i] > 0 && ah.hn[i] < minT) {
                        minT = ah.hn[i];
                        best = i;
                    }
                }
                if (best !== -1 && t > minT * 2) {
                    sendSeaAttack(window.tt, best);
                    boatTimer = Date.now() + 4000;
                }
            }
        };
    });
})();
