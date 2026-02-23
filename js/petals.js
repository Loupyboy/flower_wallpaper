/* ============================================================
   FALLING PETALS — Toggle-able second particle layer
   ============================================================ */
const Petals = (() => {
    const canvas = document.createElement('canvas');
    canvas.id = 'petalsCanvas';
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:1;';
    document.body.insertBefore(canvas, document.getElementById('visualizerCanvas'));
    const ctx = canvas.getContext('2d');

    let enabled = true;
    let petals = [];
    const MAX_PETALS = 80;
    const SPAWN_RATE = 0.4; // petals per frame (~24/sec at 60fps)
    let spawnAccum = 0;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    /* --- Petal shape --- */
    class Petal {
        constructor() {
            this.reset();
        }

        reset() {
            this.x = Math.random() * (canvas.width + 200) - 100;
            this.y = -30 - Math.random() * 80;
            this.size = 6 + Math.random() * 10;
            this.speedY = 18 + Math.random() * 25;          // fall speed
            this.speedX = -8 + Math.random() * 16;           // horizontal drift
            this.rotation = Math.random() * Math.PI * 2;
            this.rotSpeed = (Math.random() - 0.5) * 2.5;     // spin
            this.wobblePhase = Math.random() * Math.PI * 2;
            this.wobbleAmp = 15 + Math.random() * 25;        // side oscillation
            this.wobbleFreq = 0.6 + Math.random() * 0.8;
            this.opacity = 0.35 + Math.random() * 0.35;
            // Soft petal colors — pinks, whites, light lavenders
            const palette = [
                [255, 183, 197],  // sakura pink
                [255, 210, 220],  // light pink
                [255, 240, 245],  // near-white pink
                [230, 200, 255],  // lavender
                [255, 230, 240],  // blush
                [255, 255, 255],  // white
            ];
            this.color = palette[Math.floor(Math.random() * palette.length)];
            this.alive = true;
        }

        update(dt) {
            this.wobblePhase += this.wobbleFreq * dt;
            this.x += this.speedX * dt + Math.sin(this.wobblePhase) * this.wobbleAmp * dt;
            this.y += this.speedY * dt;
            this.rotation += this.rotSpeed * dt;

            // Off screen
            if (this.y > canvas.height + 40 || this.x < -60 || this.x > canvas.width + 60) {
                this.alive = false;
            }
        }

        draw(ctx) {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);
            ctx.globalAlpha = this.opacity;
            ctx.scale(1, 0.6); // flatten into petal shape

            // Draw petal as an elliptical shape
            ctx.beginPath();
            ctx.moveTo(0, -this.size);
            ctx.bezierCurveTo(
                this.size * 0.8, -this.size * 0.5,
                this.size * 0.8, this.size * 0.5,
                0, this.size
            );
            ctx.bezierCurveTo(
                -this.size * 0.8, this.size * 0.5,
                -this.size * 0.8, -this.size * 0.5,
                0, -this.size
            );
            ctx.closePath();

            const [r, g, b] = this.color;
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 1)`;
            ctx.shadowBlur = 6;
            ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.3)`;
            ctx.fill();
            ctx.restore();
        }
    }

    /* --- Render loop --- */
    let lastTime = performance.now();

    function render(now) {
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (!enabled && petals.length === 0) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            requestAnimationFrame(render);
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (enabled) {
            // Spawn new petals
            spawnAccum += SPAWN_RATE;
            while (spawnAccum >= 1 && petals.length < MAX_PETALS) {
                petals.push(new Petal());
                spawnAccum -= 1;
            }
            if (spawnAccum >= 1) spawnAccum = 0;
        }

        // Update & draw
        for (let i = petals.length - 1; i >= 0; i--) {
            const p = petals[i];
            p.update(dt);
            if (!p.alive) { petals.splice(i, 1); continue; }
            p.draw(ctx);
        }

        requestAnimationFrame(render);
    }

    requestAnimationFrame(render);

    /* --- Public API --- */
    function setEnabled(v) {
        enabled = v;
        if (!v) petals = [];
    }

    return { setEnabled };
})();
