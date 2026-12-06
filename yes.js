(() => {
    if (window.__yesBotLoaded) return;
    window.__yesBotLoaded = true;

    let enabled = false;
    let phase = 'IDLE'; // 'IDLE' | 'NO_TT' | 'MENU' | 'SPAWN' | 'OPENING' | 'ACTIVE'
    let openingStep = 0;
    let openingDone = false;
    let openingStartTime = 0;
    let spawned = false;

    const OPENING_CYCLES = [
        {
            cycle: 1,
            land: 144,
            troops: 799,
            steps: [
                { tick: 7.0, pct: 20.8008 },
                { tick: 9.1, pct: 17.8711 }
            ]
        },
        {
            cycle: 2,
            land: 544,
            troops: 1045,
            steps: [
                { tick: 6.1, pct: 16.69921875 },
                { tick: 7.5, pct: 18.75 },
                { tick: 8.2, pct: 39.74609375 },
                { tick: 9.6, pct: 24.21875 }
            ]
        },
        {
            cycle: 3,
            land: 1104,
            troops: 1656,
            steps: [
                { tick: 6.6, pct: 0.0977 },
                { tick: 7.3, pct: 22.36328125 },
                { tick: 8.0, pct: 52.5390625 },
                { tick: 9.4, pct: 30.17578125 }
            ]
        },
        {
            cycle: 4,
            land: 2244,
            troops: 2484,
            steps: [
                { tick: 6.4, pct: 0.0977 },
                { tick: 7.1, pct: 47.36328125 },
                { tick: 8.5, pct: 36.1328125 },
                { tick: 9.2, pct: 88.37890625 }
            ]
        },
        {
            cycle: 5,
            land: 3784,
            troops: 4378,
            steps: [
                { tick: 6.2, pct: 28.7109375 },
                { tick: 7.6, pct: 23.92578125 },
                { tick: 8.3, pct: 31.8359375 },
                { tick: 9.1, pct: 71.7773 }
            ]
        }
    ];

    const OPENING_SEQUENCE = OPENING_CYCLES.flatMap((c) =>
        c.steps.map((s) => ({
            cycle: c.cycle,
            tick: s.tick,
            pct: s.pct,
            ratio1024: Math.round((s.pct / 100) * 1024)
        }))
    );

    const aggressiveBots = new Set();
    const prevTroops = new Map();
    const activeAttacks = new Map(); // targetId -> { startedAt, minObservedTroops }

    const btn = document.createElement('button');
    btn.id = 'yes-circle-toggle';
    btn.title = 'Toggle Bot (OFF)';
    btn.style.cssText = [
        'position:fixed;',
        'top:12px;',
        'left:50%;',
        'transform:translateX(-50%);',
        'width:36px;',
        'height:36px;',
        'border-radius:50%;',
        'border:2px solid #ffffff;',
        'background:#222222;',
        'color:#ffffff;',
        'font-family:monospace;',
        'font-size:10px;',
        'font-weight:bold;',
        'cursor:pointer;',
        'z-index:999999;',
        'display:flex;',
        'align-items:center;',
        'justify-content:center;',
        'box-shadow:0 2px 8px rgba(0,0,0,0.5);'
    ].join('');
    btn.textContent = 'OFF';

    btn.onclick = () => {
        enabled = !enabled;
        btn.textContent = enabled ? 'ON' : 'OFF';
        btn.style.background = enabled ? '#16a34a' : '#222222';
        btn.title = `Toggle Bot (${enabled ? 'ON' : 'OFF'})`;
        if (!enabled) {
            phase = 'IDLE';
            activeAttacks.clear();
        }
    };

    document.body.appendChild(btn);

    function detectGameStatus(tt) {
        if (!tt || !tt.aE || tt.aE.a48 !== 1 || !tt.aE.lT) {
            return 'MENU';
        }
        if (tt.aE.iB) {
            return 'SPAWN';
        }
        return openingDone ? 'ACTIVE' : 'OPENING';
    }

    function resetMatchState() {
        openingStep = 0;
        openingDone = false;
        openingStartTime = 0;
        spawned = false;
        aggressiveBots.clear();
        prevTroops.clear();
        activeAttacks.clear();
    }

    function getCurrentTick(tt) {
        if (typeof tt?.aE?.tick === 'number') return tt.aE.tick;
        if (!openingStartTime) openingStartTime = Date.now();
        return (Date.now() - openingStartTime) / 100;
    }

    function sendAttackAction(tt, ratioOrPct, target) {
        const iD = tt?.bB?.iD;
        if (!iD) return false;
        if (typeof iD.iK === 'function') {
            iD.iK(ratioOrPct, target);
            return true;
        }
        return false;
    }

    function cancelAttackAction(bB, targetId) {
        const iD = bB?.iD;
        if (!iD) return false;
        if (typeof iD.iL === 'function') {
            iD.iL(targetId);
            return true;
        }
        if (typeof iD.cancel === 'function') {
            iD.cancel(targetId);
            return true;
        }
        return false;
    }

    function runOpeningStep(tt) {
        if (!OPENING_SEQUENCE.length || openingStep >= OPENING_SEQUENCE.length) {
            openingDone = true;
            return;
        }
        const step = OPENING_SEQUENCE[openingStep];
        const curTick = getCurrentTick(tt);
        if (curTick < step.tick) return;

        const { aE, ap } = tt;
        const me = aE?.fV;
        const candidateTarget = (me !== undefined && ap?.ju?.kY) ? ap.ju.kY(me) : -1;
        const target = candidateTarget >= 0 ? candidateTarget : (aE?.fi ?? 0);
        const attackParam = Math.max(0, Math.min(1024, Math.round((step.pct / 100) * 1024)));

        sendAttackAction(tt, attackParam, target);

        openingStep++;
        if (openingStep >= OPENING_SEQUENCE.length) {
            openingDone = true;
        }
    }

    function updateBotAggression(aE, ah, me) {
        if (!ah || !ah.nl || !ah.hn) return;
        const count = aE.fi || 0;
        for (let i = 0; i < count; i++) {
            if (i === me || ah.nl[i] === 0) continue;
            const curT = ah.hn[i] || 0;
            const lastT = prevTroops.get(i);
            if (lastT !== undefined && lastT > 0 && curT < lastT * 0.82) {
                aggressiveBots.add(i);
            }
            prevTroops.set(i, curT);
        }
    }

    function cancelAttackIfTargetRecovering(bB, ah) {
        if (!bB || !bB.iD || !ah || !ah.hn) return;
        for (const [targetId, info] of activeAttacks.entries()) {
            const curTargetTroops = ah.hn[targetId] || 0;
            if (curTargetTroops > info.minObservedTroops * 1.05 || ah.nl[targetId] === 0) {
                cancelAttackAction(bB, targetId);
                activeAttacks.delete(targetId);
            } else if (curTargetTroops < info.minObservedTroops) {
                info.minObservedTroops = curTargetTroops;
            }
        }
    }

    function runActiveLogic(tt) {
        const { aE, ah, bB, ap } = tt;
        const me = aE.fV;
        if (me === undefined || !ah || !ah.nl || ah.nl[me] === 0) return;

        updateBotAggression(aE, ah, me);
        cancelAttackIfTargetRecovering(bB, ah);

        const myTroops = ah.hn[me] || 0;
        if (ap?.ju?.kR && ap.ju.kR(me, true)) {
            const candidate = ap.ju.kY ? ap.ju.kY(me) : -1;
            if (
                candidate >= 0 &&
                candidate !== aE.fi &&
                aggressiveBots.has(candidate) &&
                !activeAttacks.has(candidate)
            ) {
                const targetTroops = ah.hn[candidate] || 0;
                if (myTroops > targetTroops * 1.25) {
                    const sent = sendAttackAction(tt, 250, candidate);
                    if (sent) {
                        activeAttacks.set(candidate, {
                            startedAt: Date.now(),
                            minObservedTroops: targetTroops
                        });
                    }
                }
            }
        }
    }

    setInterval(() => {
        if (!enabled) return;

        if (!window.tt) {
            phase = 'NO_TT';
            return;
        }

        const status = detectGameStatus(window.tt);
        phase = status;

        if (status === 'MENU') {
            resetMatchState();
            return;
        }

        if (status === 'SPAWN') {
            if (!spawned && window.tt.am && window.tt.aS && typeof window.tt.bB?.iD?.iE === 'function') {
                const { aE, am, aS, bB } = window.tt;
                const rx = Math.floor(am.width * 0.5);
                const ry = Math.floor(am.height * 0.5);
                const idx = ry * am.width + rx;
                if (aS[idx] === aE.fi) {
                    bB.iD.iE(idx);
                    spawned = true;
                }
            }
            return;
        }

        if (status === 'OPENING') {
            runOpeningStep(window.tt);
            return;
        }

        if (status === 'ACTIVE') {
            runActiveLogic(window.tt);
        }
    }, 60);

    window.__yesBot = {
        getStatus: () => ({
            enabled,
            hasTT: Boolean(window.tt),
            phase,
            openingStep,
            openingDone,
            aggressiveBots: [...aggressiveBots],
            activeAttacks: [...activeAttacks.keys()]
        }),
        setOpening: (steps) => {
            OPENING_SEQUENCE.length = 0;
            OPENING_SEQUENCE.push(...steps);
            openingStep = 0;
            openingDone = false;
            openingStartTime = 0;
        }
    };
})();
