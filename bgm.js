(() => {
    const SRC = "./audio/bgm.mp3";
    const KEY_TIME = "bday_bgm_time";
    const KEY_MUTED = "bday_bgm_muted";
    const KEY_ACTIVE = "bday_bgm_active";
    const TARGET_VOL = 0.45;

    const audio = new Audio(SRC);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;

    let muted = sessionStorage.getItem(KEY_MUTED) === "1";
    audio.muted = muted;

    let fadeRaf = null;
    let seekApplied = false;
    let unlockBound = false;

    function applySavedTime() {
        if (seekApplied) return;
        const savedTime = parseFloat(sessionStorage.getItem(KEY_TIME) || "0");
        if (!Number.isNaN(savedTime) && savedTime > 0 && Number.isFinite(audio.duration) && audio.duration > 0) {
            audio.currentTime = savedTime % audio.duration;
            seekApplied = true;
        }
    }

    audio.addEventListener("loadedmetadata", applySavedTime, { once: true });
    audio.addEventListener("canplay", applySavedTime, { once: true });

    function fadeTo(target, ms = 500) {
        if (fadeRaf) cancelAnimationFrame(fadeRaf);
        const start = audio.volume;
        const t0 = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - t0) / ms);
            audio.volume = start + (target - start) * p;
            if (p < 1) {
                fadeRaf = requestAnimationFrame(step);
            } else {
                fadeRaf = null;
            }
        };
        fadeRaf = requestAnimationFrame(step);
    }

    function saveNow() {
        if (audio.currentTime > 0) {
            sessionStorage.setItem(KEY_TIME, String(audio.currentTime));
        }
        sessionStorage.setItem(KEY_MUTED, muted ? "1" : "0");
        if (!audio.paused) {
            sessionStorage.setItem(KEY_ACTIVE, "1");
        }
    }

    function bindGestureUnlock() {
        if (unlockBound) return;
        unlockBound = true;
        const onGesture = () => {
            if (!muted && audio.paused) {
                startMusic();
            }
            if (!audio.paused) {
                document.removeEventListener("pointerdown", onGesture, true);
                document.removeEventListener("keydown", onGesture, true);
                unlockBound = false;
            }
        };
        document.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
        document.addEventListener("keydown", onGesture, { capture: true, passive: true });
    }

    async function startMusic() {
        if (muted) return;
        try {
            applySavedTime();
            await audio.play();
            sessionStorage.setItem(KEY_ACTIVE, "1");
            fadeTo(TARGET_VOL, 550);
            renderBtn();
        } catch (_) {
            bindGestureUnlock();
            renderBtn();
        }
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.style.cssText = `
        position:fixed;right:14px;bottom:14px;z-index:200;
        padding:7px 12px;border-radius:999px;
        border:1px solid rgba(253,248,242,.22);
        background:rgba(13,22,38,.78);color:#fdf8f2;
        font-size:12px;cursor:pointer;backdrop-filter:blur(8px);
    `;

    function renderBtn() {
        btn.textContent = audio.paused || muted ? "🔇 เปิดเพลง" : "🔊 กำลังเล่น";
    }

    btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (audio.paused || muted) {
            muted = false;
            audio.muted = false;
            sessionStorage.setItem(KEY_MUTED, "0");
            startMusic();
        } else {
            muted = true;
            audio.muted = true;
            sessionStorage.setItem(KEY_MUTED, "1");
            saveNow();
            renderBtn();
        }
    });

    function mountControls() {
        if (!document.body.contains(btn)) {
            document.body.appendChild(btn);
        }
        renderBtn();
        if (sessionStorage.getItem(KEY_ACTIVE) === "1" && !muted) {
            startMusic();
            bindGestureUnlock();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mountControls, { once: true });
    } else {
        mountControls();
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            saveNow();
        } else if (sessionStorage.getItem(KEY_ACTIVE) === "1" && !muted && audio.paused) {
            startMusic();
        }
    });

    window.addEventListener("pagehide", () => {
        saveNow();
    });

    window.addEventListener("beforeunload", saveNow);

    setInterval(() => {
        if (!audio.paused) saveNow();
    }, 400);

    window.BdayBGM = { play: startMusic, save: saveNow, audio };
})();
