/* ============================================================
   TEXT OVERLAY MODULE — with bold/italic + time mode
   ============================================================ */
const TextOverlay = (() => {
    const overlay = document.getElementById('textOverlay');
    const content = document.getElementById('textContent');

    let displayMode = 'text'; // 'text', 'clock', 'alt'
    let timerId = null;
    let customText = ''; // Starts empty, meaning "use random word"
    const FALLBACK_WORDS = ['bloom', 'blossom', 'flower', 'petal', 'flora', 'spring', 'garden', 'nature'];
    let wordsList = [...FALLBACK_WORDS];
    let randomWord = wordsList[Math.floor(Math.random() * wordsList.length)];
    let isUppercase = false;
    let altStateIsClock = false;
    let altTimerId = null;

    let showTimerArc = false;
    const timerArcSvg = document.getElementById('timerArcSvg');
    const timerArcPath = document.getElementById('timerArcPath');

    function pickNewRandomWord() {
        if (wordsList.length > 0) {
            randomWord = wordsList[Math.floor(Math.random() * wordsList.length)];
        }
    }

    // Fetch random word list on init
    let fetchPromise = fetch('words.txt')
        .then(response => response.text())
        .then(text => {
            const fetched = text.split(/\r?\n/).map(w => w.trim()).filter(w => w.length > 0);
            if (fetched.length > 0) {
                wordsList = fetched;
                pickNewRandomWord();
            }
        })
        .catch(err => console.log('Using fallback words (fetch failed):', err));

    // We ensure something is shown after settings load
    Promise.all([fetchPromise, new Promise(r => setTimeout(r, 150))]).then(() => {
        if (!customText) {
            pickNewRandomWord();
            updateDisplayText(randomWord);
        }
    });

    function setVisible(v) {
        overlay.style.display = v ? 'flex' : 'none';
    }

    function updateDisplayText(str) {
        let finalStr = str;
        if (isUppercase) finalStr = finalStr.toUpperCase();
        content.textContent = finalStr;
    }

    function setText(str) {
        customText = str || '';
        reapplyMode();
    }

    function setUppercase(v) {
        isUppercase = v;
        reapplyMode();
    }

    let pendingHex = null;
    let pendingSize = null;
    let pendingOpacity = null;
    let updateRaf = null;

    function applyStyles() {
        if (pendingHex) document.documentElement.style.setProperty('--text-color', pendingHex);
        if (pendingSize !== null) document.documentElement.style.setProperty('--text-size', pendingSize + 'px');
        if (pendingOpacity !== null) document.documentElement.style.setProperty('--text-opacity', pendingOpacity);
        pendingHex = pendingSize = pendingOpacity = null;
        updateRaf = null;
    }

    function scheduleUpdate() {
        if (!updateRaf) updateRaf = requestAnimationFrame(applyStyles);
    }

    function setColor(r, g, b) {
        pendingHex = '#' +
            Math.round(r * 255).toString(16).padStart(2, '0') +
            Math.round(g * 255).toString(16).padStart(2, '0') +
            Math.round(b * 255).toString(16).padStart(2, '0');
        scheduleUpdate();
    }

    function setColorHex(hex) {
        pendingHex = hex;
        scheduleUpdate();
    }

    function setSize(px) {
        pendingSize = px;
        scheduleUpdate();
    }

    function setOpacity(percent) {
        pendingOpacity = (percent / 100).toString();
        scheduleUpdate();
    }

    function setBold(v) {
        content.style.fontWeight = v ? 'bold' : 'normal';
    }

    function setItalic(v) {
        content.style.fontStyle = v ? 'italic' : 'normal';
    }

    /* --- Time Mode --- */
    function updateClock() {
        const now = new Date();
        const h = String(now.getHours()).padStart(2, '0');
        const m = String(now.getMinutes()).padStart(2, '0');
        updateDisplayText(`${h}:${m}`);

        if (showTimerArc && timerArcPath) {
            const s = now.getSeconds();
            const ms = now.getMilliseconds();
            const totalSeconds = s + (ms / 1000);
            // Arc represents 60 seconds
            const fraction = totalSeconds / 60;
            // Total circumference of circle with r=45 is ~282.74
            const circ = 2 * Math.PI * 45;
            timerArcPath.style.strokeDasharray = `${circ} ${circ}`;
            timerArcPath.style.strokeDashoffset = circ - (circ * fraction);
        }
    }

    function clearTimers() {
        if (timerId) { clearInterval(timerId); timerId = null; }
        if (altTimerId) { clearInterval(altTimerId); altTimerId = null; }
    }

    function reapplyMode() {
        clearTimers();
        if (displayMode === 'clock') {
            timerArcSvg.style.display = showTimerArc ? 'block' : 'none';
            // Use 50ms for smooth arc if arc is on, otherwise 1000ms is enough for HH:MM
            timerId = setInterval(updateClock, showTimerArc ? 50 : 1000);
            updateClock(); // vertical shift fix: immediate update
        } else if (displayMode === 'alt') {
            timerArcSvg.style.display = 'none';
            altStateIsClock = false;
            altTimerId = setInterval(() => {
                altStateIsClock = !altStateIsClock;
                if (!altStateIsClock) {
                    if (timerId) { clearInterval(timerId); timerId = null; }
                    timerArcSvg.style.display = 'none';
                    updateDisplayText(customText || randomWord);
                } else {
                    timerArcSvg.style.display = showTimerArc ? 'block' : 'none';
                    updateClock();
                    if (timerId) clearInterval(timerId);
                    timerId = setInterval(updateClock, showTimerArc ? 50 : 1000);
                }
            }, 5000);
            updateDisplayText(customText || randomWord);
        } else {
            if (timerArcSvg) timerArcSvg.style.display = 'none';
            updateDisplayText(customText || randomWord);
        }
    }

    function setDisplayMode(mode) {
        displayMode = mode;
        reapplyMode();
    }

    function getDisplayMode() { return displayMode; }

    function setTimerArc(v) {
        showTimerArc = v;
        reapplyMode();
    }

    return {
        setVisible, setText, setColor, setColorHex, setSize, setOpacity,
        setBold, setItalic, setUppercase, setDisplayMode, getDisplayMode, setTimerArc
    };
})();
