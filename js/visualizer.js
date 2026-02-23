/* ============================================================
   CIRCULAR AUDIO VISUALIZER — Symmetrical
   ============================================================ */
const Visualizer = (() => {
    const canvas = document.getElementById('visualizerCanvas');
    const ctx = canvas.getContext('2d');

    let visible = true;
    let color = { r: 255, g: 255, b: 255 };
    let radius = 200;
    let opacity = 0.8;
    let blurMode = 'off'; // 'high', 'low', 'off'

    // Audio data (128 floats from WE, or empty)
    let audioData = new Float32Array(128);
    let smoothData = new Float32Array(64);  // merged L+R, smoothed

    const BAR_COUNT = 64;
    const HALF = BAR_COUNT / 2; // 32 unique bars, mirrored
    const SMOOTH_FACTOR = 0.25;

    // Precalculate angles for performance
    const cosA = new Float32Array(BAR_COUNT);
    const sinA = new Float32Array(BAR_COUNT);
    const angleStep = (Math.PI * 2) / BAR_COUNT;
    for (let i = 0; i < BAR_COUNT; i++) {
        const angle = i * angleStep - Math.PI / 2;
        cosA[i] = Math.cos(angle);
        sinA[i] = Math.sin(angle);
    }

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    /* --- Public API --- */
    function setVisible(v) { visible = v; }
    function setColor(r, g, b) { color = { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) }; }
    function setColorHex(hex) {
        const n = parseInt(hex.replace('#', ''), 16);
        color = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }
    function setRadius(r) { radius = r; }
    function setOpacity(o) { opacity = o; }
    function setBlur(v) { blurMode = v; }

    /** Called by audio capture or WE. */
    function onAudioData(arr) {
        if (arr && arr.length >= 128) {
            for (let i = 0; i < 128; i++) audioData[i] = arr[i];
        }
    }

    /**
     * Build symmetrical bar data:
     * Takes 32 unique frequency bands and mirrors them so the circle
     * reads the same clockwise and counter-clockwise.
     */
    function getSymmetricData() {
        // Merge L+R and smooth (64 bands)
        for (let i = 0; i < BAR_COUNT; i++) {
            const raw = (audioData[i] + audioData[i + 64]) / 2;
            smoothData[i] += (raw - smoothData[i]) * SMOOTH_FACTOR;
        }

        // Build symmetric 64-bar array from first 32 bands
        const sym = new Float32Array(BAR_COUNT);
        for (let i = 0; i < HALF; i++) {
            const val = smoothData[i];
            sym[i] = val;                    // first half: 0..31
            sym[BAR_COUNT - 1 - i] = val;   // mirror:     63..32
        }
        return sym;
    }

    /* --- Render --- */
    function render() {
        if (!visible) {
            ctx.clearRect(0, 0, canvas.width, canvas.height); // clear once
            requestAnimationFrame(render);
            return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const symData = getSymmetricData();

        const hasAudio = symData.some(v => v > 0.005);
        const time = performance.now() * 0.001;

        ctx.save();
        ctx.globalAlpha = opacity;

        // -- Base ring --
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, 0.18)`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // -- Outer + inner bars (symmetrical) --
        ctx.lineCap = 'round';

        for (let i = 0; i < BAR_COUNT; i++) {
            const cA = cosA[i];
            const sA = sinA[i];
            const val = symData[i];

            // Outer bar
            let outerLen;
            if (hasAudio) {
                outerLen = val * radius * 1.8;
            } else {
                // Idle pulse (also symmetric)
                const idxSym = i < HALF ? i : BAR_COUNT - 1 - i;
                outerLen = (Math.sin(time * 2 + idxSym * 0.25) * 0.5 + 0.5) * 8 + 2;
            }

            const ox1 = cx + cA * radius;
            const oy1 = cy + sA * radius;
            const ox2 = cx + cA * (radius + outerLen);
            const oy2 = cy + sA * (radius + outerLen);

            const intensity = hasAudio ? val : 0.12;

            ctx.beginPath();
            ctx.moveTo(ox1, oy1);
            ctx.lineTo(ox2, oy2);

            if (blurMode === 'high') {
                ctx.shadowBlur = 15;
                ctx.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, 1.0)`;
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.5 + intensity * 0.5})`;
                ctx.lineWidth = 3;
                ctx.stroke();
                ctx.shadowBlur = 0; // reset
            } else if (blurMode === 'low') {
                // Fast Glow (Thick translucent line)
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${(0.4 + intensity * 0.4) * 0.3})`;
                ctx.lineWidth = 6 + intensity * 8;
                ctx.stroke();

                // Core
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.35 + intensity * 0.55})`;
                ctx.lineWidth = 2.5;
                ctx.stroke();
            } else {
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.5 + intensity * 0.5})`;
                ctx.lineWidth = 2.5;
                ctx.stroke();
            }

            // Inner bar (shorter mirror)
            let innerLen;
            if (hasAudio) {
                innerLen = val * radius * 0.5;
            } else {
                const idxSym = i < HALF ? i : BAR_COUNT - 1 - i;
                innerLen = (Math.sin(time * 2 + idxSym * 0.25) * 0.5 + 0.5) * 4 + 1;
            }

            const ix2 = cx + cA * (radius - innerLen);
            const iy2 = cy + sA * (radius - innerLen);

            const intInner = hasAudio ? val : 0.08;

            ctx.beginPath();
            ctx.moveTo(ox1, oy1);
            ctx.lineTo(ix2, iy2);

            if (blurMode === 'high') {
                ctx.shadowBlur = 10;
                ctx.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, 1.0)`;
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.4 + intInner * 0.6})`;
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.shadowBlur = 0;
            } else if (blurMode === 'low') {
                // Fast Glow
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${(0.3 + intInner * 0.3) * 0.3})`;
                ctx.lineWidth = 4 + intInner * 6;
                ctx.stroke();

                // Core
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.2 + intInner * 0.35})`;
                ctx.lineWidth = 2;
                ctx.stroke();
            } else {
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.4 + intInner * 0.6})`;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }

        // -- Inner glow circle --
        const gradient = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius);
        const avgLevel = hasAudio ? symData.reduce((s, v) => s + v, 0) / BAR_COUNT : 0;
        gradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, 0.0)`);
        gradient.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, ${0.03 + avgLevel * 0.12})`);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.shadowBlur = 0;
        ctx.fill();

        ctx.restore();
        requestAnimationFrame(render);
    }

    requestAnimationFrame(render);

    return { setVisible, setColor, setColorHex, setRadius, setOpacity, setBlur, onAudioData };
})();
