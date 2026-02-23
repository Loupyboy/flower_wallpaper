/* ============================================================
   PARTICLE SYSTEM — Mouse Trail + Click Effects
   ============================================================ */
const Particles = (() => {
    const canvas = document.getElementById('particleCanvas');
    const ctx = canvas.getContext('2d');

    let enabled = true;
    let plexusEnabled = false;
    let color = { r: 255, g: 255, b: 255 };
    let particles = [];
    let plexusParticles = [];
    let mouseX = -1000, mouseY = -1000;
    let prevMouseX = -1000, prevMouseY = -1000;

    const MAX_PARTICLES = 600;
    const PLEXUS_COUNT = 80;

    function initPlexus() {
        plexusParticles = [];
        for (let i = 0; i < PLEXUS_COUNT; i++) {
            plexusParticles.push({
                x: Math.random() * window.innerWidth,
                y: Math.random() * window.innerHeight,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5
            });
        }
    }

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();
    initPlexus();

    /* --- Particle Class --- */
    class Particle {
        constructor(x, y, vx, vy, life, size, type) {
            this.x = x;
            this.y = y;
            this.vx = vx;
            this.vy = vy;
            this.life = life;
            this.maxLife = life;
            this.size = size;
            this.type = type; // 'trail' | 'burst' | 'ring'
            this.angle = Math.atan2(vy, vx);
            this.ringRadius = 0;
        }

        update(dt) {
            this.life -= dt;
            if (this.type === 'ring') {
                this.ringRadius += dt * 320;
            } else {
                this.x += this.vx * dt;
                this.y += this.vy * dt;
                // Gentle gravity
                this.vy += 15 * dt;
                // Friction
                this.vx *= 0.995;
                this.vy *= 0.995;
            }
        }

        get progress() {
            return 1 - (this.life / this.maxLife);
        }

        get alpha() {
            // Fade out in the last 40%
            const t = this.progress;
            if (t > 0.6) return (1 - t) / 0.4;
            return 1;
        }

        get alive() {
            return this.life > 0;
        }
    }

    /* --- Emission helpers --- */

    function emitTrail() {
        if (!enabled) return;
        // Distance-based emission
        const dx = mouseX - prevMouseX;
        const dy = mouseY - prevMouseY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const count = Math.min(Math.floor(dist / 4) + 1, 5);

        for (let i = 0; i < count; i++) {
            if (particles.length >= MAX_PARTICLES) break;
            const spread = 1.2;
            const vx = (Math.random() - 0.5) * 30 * spread;
            const vy = (Math.random() - 0.5) * 30 * spread - 15;
            const life = 0.8 + Math.random() * 0.8;
            const size = 2 + Math.random() * 3;
            particles.push(new Particle(
                mouseX + (Math.random() - 0.5) * 6,
                mouseY + (Math.random() - 0.5) * 6,
                vx, vy, life, size, 'trail'
            ));
        }
    }

    function emitBurst(x, y) {
        if (!enabled) return;
        const count = 35 + Math.floor(Math.random() * 15);
        for (let i = 0; i < count; i++) {
            if (particles.length >= MAX_PARTICLES) break;
            const angle = Math.random() * Math.PI * 2;
            const speed = 60 + Math.random() * 180;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const life = 0.5 + Math.random() * 0.9;
            const size = 1.5 + Math.random() * 3.5;
            particles.push(new Particle(x, y, vx, vy, life, size, 'burst'));
        }
    }

    function emitRing(x, y) {
        if (!enabled) return;
        const life = 0.75;
        particles.push(new Particle(x, y, 0, 0, life, 2, 'ring'));
        // Also scatter some soft particles
        const count = 18;
        for (let i = 0; i < count; i++) {
            if (particles.length >= MAX_PARTICLES) break;
            const angle = (i / count) * Math.PI * 2;
            const speed = 40 + Math.random() * 60;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const life = 0.5 + Math.random() * 0.5;
            const size = 1.5 + Math.random() * 2;
            particles.push(new Particle(x, y, vx, vy, life, size, 'trail'));
        }
    }

    /* --- Events --- */

    canvas.addEventListener('mousemove', e => {
        prevMouseX = mouseX;
        prevMouseY = mouseY;
        mouseX = e.clientX;
        mouseY = e.clientY;
        emitTrail();
    });

    canvas.addEventListener('mousedown', e => {
        if (e.button === 0) {        // Left click → ring
            emitRing(e.clientX, e.clientY);
        }
    });

    canvas.addEventListener('contextmenu', e => {
        e.preventDefault();
        emitBurst(e.clientX, e.clientY);   // Right click → burst
    });

    /* --- Render --- */

    let lastTime = performance.now();

    function render(now) {
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (!enabled && !plexusEnabled && particles.length === 0) {
            ctx.clearRect(0, 0, canvas.width, canvas.height); // Ensure blank
            requestAnimationFrame(render);
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Update & draw
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.update(dt);
            if (!p.alive) { particles.splice(i, 1); continue; }

            const alpha = p.alpha;

            if (p.type === 'ring') {
                // Expanding ring
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.ringRadius, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.4})`;
                ctx.lineWidth = 2;
                ctx.shadowBlur = 15;
                ctx.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.3})`;
                ctx.stroke();
                ctx.shadowBlur = 0;
            } else {
                // Dot particles
                ctx.beginPath();
                const sz = p.size * (1 - p.progress * 0.5);
                ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.75})`;
                ctx.shadowBlur = 6 + sz * 2;
                ctx.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.35})`;
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        }

        // Plexus Effect
        if (plexusEnabled) {
            ctx.lineWidth = 1;

            // 1. Update plexus positions
            for (let i = 0; i < plexusParticles.length; i++) {
                let p = plexusParticles[i];
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
                if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

                // mouse interaction
                let MathAbs = Math.abs;
                if (MathAbs(mouseX - p.x) < 150 && MathAbs(mouseY - p.y) < 150 && mouseX > -999) {
                    let dx = mouseX - p.x;
                    let dy = mouseY - p.y;
                    let dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 150) {
                        p.x += dx * 0.015;
                        p.y += dy * 0.015;
                    }
                }
            }

            // 2. Batch draw connections
            ctx.beginPath();
            for (let i = 0; i < plexusParticles.length; i++) {
                let p = plexusParticles[i];

                for (let j = i + 1; j < plexusParticles.length; j++) {
                    let p2 = plexusParticles[j];
                    // Fast manhattan distance rejection
                    if (Math.abs(p.x - p2.x) < 120 && Math.abs(p.y - p2.y) < 120) {
                        let d = Math.hypot(p.x - p2.x, p.y - p2.y);
                        if (d < 120) {
                            ctx.moveTo(p.x, p.y);
                            ctx.lineTo(p2.x, p2.y);
                        }
                    }
                }

                // connect to mouse
                if (Math.abs(mouseX - p.x) < 120 && Math.abs(mouseY - p.y) < 120 && mouseX > -999) {
                    let dist = Math.hypot(mouseX - p.x, mouseY - p.y);
                    if (dist < 120) {
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(mouseX, mouseY);
                    }
                }
            }
            // Stroke all connections at once
            ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, 0.25)`;
            ctx.stroke();

            // 3. Batch draw dots
            ctx.beginPath();
            for (let i = 0; i < plexusParticles.length; i++) {
                let p = plexusParticles[i];
                ctx.moveTo(p.x, p.y);
                ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
            }
            ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, 0.5)`;
            ctx.fill();
        }

        requestAnimationFrame(render);
    }

    requestAnimationFrame(render);

    /* --- Public API --- */

    function setEnabled(v) { enabled = v; if (!v) particles = []; }
    function setPlexusEnabled(v) { plexusEnabled = v; }
    function setColor(r, g, b) { color = { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) }; }
    function setColorHex(hex) {
        const n = parseInt(hex.replace('#', ''), 16);
        color = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }

    return { setEnabled, setPlexusEnabled, setColor, setColorHex };
})();
