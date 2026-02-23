/* ============================================================
   SYSTEM INFO — Toggle-able nerd overlay
   Shows system-like info + fun random facts, bottom-left.
   ============================================================ */
const SystemInfo = (() => {
    const el = document.getElementById('systemInfo');
    let visible = false;
    let timerId = null;
    let publicIP = '127.0.0.1 (locating...)';

    fetch('https://api.ipify.org?format=json')
        .then(res => res.json())
        .then(data => { publicIP = data.ip; })
        .catch(() => { publicIP = '127.0.0.1 (offline)'; });

    const shellLines = [];
    const maxShellLines = 4;
    const hackerBabbles = [
        'Decrypting RSA-2048 keys...',
        'Bypassing mainframe firewall...',
        'Injecting SQL payload...',
        'Compiling native exploit...',
        'Accessing secure database...',
        'Rerouting through proxy node 7...',
        'Establishing secure socket...',
        'Kernel panic! Attempting recovery...',
        'Downloading sensitive packet data...',
        'Mounting remote filesystem...',
        'Executing buffer overflow...',
        'Brute-forcing SSH credentials...',
        'Initializing neural net interface...'
    ];

    function addShellLine() {
        if (Math.random() < 0.3) {
            shellLines.push('> ' + hackerBabbles[Math.floor(Math.random() * hackerBabbles.length)]);
            if (shellLines.length > maxShellLines) shellLines.shift();
        }
    }

    const nerdFacts = [
        'TCP handshake: SYN → SYN-ACK → ACK',
        'HTTP/3 uses QUIC over UDP',
        'A nibble is 4 bits',
        'IPv6 has 2¹²⁸ addresses',
        'The first computer bug was an actual moth',
        'ASCII 0x41 = "A"',
        'A petabyte is 1,024 terabytes',
        'Linux kernel has 30M+ lines of code',
        'UTF-8 is backward compatible with ASCII',
        'Dijkstra: "goto considered harmful"',
        '127.0.0.1 — there\'s no place like home',
        'Big-endian vs little-endian: Gulliver\'s Travels',
        'The Cloud is just someone else\'s computer',
        'DNS: the phonebook of the internet',
        'There are 10 types of people in the world...',
        'Rubber duck debugging actually works',
        'NaN !== NaN in JavaScript',
        'π ≈ 3.14159265358979...',
        'e ≈ 2.71828182845904...',
        '0xDEADBEEF — a classic hex constant',
        'Pixels are just tiny light rectangles',
        'The universe runs at ~10⁴⁴ ops/sec (Planck)',
        'A jiffy is 1/100th of a second in Linux',
        'cat /dev/urandom → infinite randomness',
        'git blame — find who broke it',
        'There are only 2 hard problems in CS...',
        ':wq — the exit strategy',
        'Segmentation fault (core dumped)',
        'rm -rf / — the forbidden command',
        'sudo make me a sandwich',
    ];

    let currentFact = nerdFacts[Math.floor(Math.random() * nerdFacts.length)];

    function formatUptime() {
        const ms = performance.now();
        const totalSec = Math.floor(ms / 1000);
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
    }

    function getResolution() {
        return `${window.innerWidth}×${window.innerHeight}`;
    }

    function getFPS() {
        return SystemInfo._fps || '--';
    }

    function update() {
        if (!visible || !el) return;

        const now = new Date();
        const timeStr = now.toLocaleTimeString('en-US', { hour12: false });
        const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

        // Rotate nerd fact every 10 seconds
        if (Math.floor(performance.now() / 10000) % 2 === 0 &&
            Math.floor(performance.now() % 10000) < 300) {
            currentFact = nerdFacts[Math.floor(Math.random() * nerdFacts.length)];
        }

        addShellLine();
        const shellHtml = shellLines.length > 0 ? '\n\n' + shellLines.map(l => `<span class="si-dim" style="color: #4CAF50;">${l}</span>`).join('\n') : '';

        el.innerHTML = `
<span class="si-label">SYS</span> ${dateStr} ${timeStr}
<span class="si-label">IP </span> ${publicIP}
<span class="si-label">RES</span> ${getResolution()} <span class="si-dim">@${getFPS()} fps</span>
<span class="si-label">UP</span>  ${formatUptime()}
<span class="si-label">MEM</span> ${navigator.deviceMemory || '?'} GB  <span class="si-dim">cores: ${navigator.hardwareConcurrency || '?'}</span>
<span class="si-label">UA</span>  ${navigator.userAgent.split(' ').slice(-1)[0]}
<span class="si-fact">💡 ${currentFact}</span>${shellHtml}`.trim();
    }

    function setVisible(v) {
        visible = v;
        if (el) el.style.display = v ? 'block' : 'none';
        if (v) {
            update();
            if (!timerId) timerId = setInterval(update, 1000);
        } else {
            if (timerId) { clearInterval(timerId); timerId = null; }
        }
    }

    // FPS counter
    let frames = 0, lastFpsTime = performance.now();
    function fpsLoop() {
        frames++;
        const now = performance.now();
        if (now - lastFpsTime >= 1000) {
            SystemInfo._fps = frames;
            frames = 0;
            lastFpsTime = now;
        }
        requestAnimationFrame(fpsLoop);
    }
    fpsLoop();

    return { setVisible, _fps: 0 };
})();
