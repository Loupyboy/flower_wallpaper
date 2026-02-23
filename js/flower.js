/* ============================================================
   MOUSE FLOWER — 3D Wireframe Companion
   ============================================================ */
const MouseFlower = (() => {
    let enabled = true;
    const canvas = document.createElement('canvas');
    canvas.id = 'mouseFlower';
    canvas.width = 400;
    canvas.height = 400;
    canvas.style.position = 'fixed';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9999';
    // Center it on the cursor point
    canvas.style.marginTop = '-200px';
    canvas.style.marginLeft = '-200px';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');

    // Configuration State
    let sizeMultiplier = 1.0;
    let blurMode = 'off'; // 'high', 'low', 'off'
    let flowerColor = { r: 255, g: 182, b: 193 }; // Pastel Pink
    let centerMode = false;
    let morphingEnabled = false;
    let reactionMode = 'none';

    // Reaction State
    let reactScale = 0;
    let reactSpin = 0;
    let audioData = new Float32Array(64);

    // Generate Morph Targets (Shapes)
    const shapes = [];

    const generateShape = (layers) => {
        const verts = [];
        const edg = [];
        const addPetal = (angle, radius, height, tilt, width) => {
            const base = { x: 0, y: 0, z: 0 };
            const tip = { x: radius, y: 0, z: height };
            const left = { x: radius * 0.6, y: -width, z: height * 0.6 + tilt };
            const right = { x: radius * 0.6, y: width, z: height * 0.6 + tilt };
            const s = Math.sin(angle), c = Math.cos(angle);
            const rotZ = (pt) => ({
                x: pt.x * c - pt.y * s,
                y: pt.x * s + pt.y * c,
                z: pt.z
            });
            const b = rotZ(base), t = rotZ(tip), l = rotZ(left), r = rotZ(right);
            const idx = verts.length;
            verts.push(b, l, t, r);
            edg.push([idx, idx + 1], [idx + 1, idx + 2], [idx + 2, idx + 3], [idx + 3, idx]);
            edg.push([idx + 1, idx + 3], [idx, idx + 2]);
        };
        layers.forEach(l => {
            for (let i = 0; i < l.count; i++) {
                addPetal(i * Math.PI * 2 / l.count + (l.offset || 0), l.radius, l.height, l.tilt, l.width);
            }
        });
        return { vertices: verts, edges: edg };
    };

    shapes.push(generateShape([
        { count: 5, radius: 8, height: 16, tilt: 2, width: 4 },
        { count: 6, radius: 16, height: 10, tilt: -1, width: 8, offset: 0.5 },
        { count: 8, radius: 24, height: 2, tilt: -4, width: 10, offset: 0.2 }
    ]));
    shapes.push(generateShape([
        { count: 8, radius: 30, height: 0, tilt: 0, width: 2 },
        { count: 8, radius: 20, height: 10, tilt: 0, width: 2, offset: 0.3 }
    ]));
    shapes.push(generateShape([
        { count: 6, radius: 4, height: 26, tilt: 8, width: 4 },
        { count: 6, radius: 10, height: 18, tilt: 6, width: 8, offset: 0.5 }
    ]));

    let currentVertices = JSON.parse(JSON.stringify(shapes[0].vertices));
    const edges = shapes[0].edges;
    const maxVerts = Math.max(...shapes.map(s => s.vertices.length));
    shapes.forEach(s => {
        while (s.vertices.length < maxVerts) s.vertices.push({ x: 0, y: 0, z: 0 });
    });
    currentVertices = JSON.parse(JSON.stringify(shapes[0].vertices));

    let shapeIndex = 0;
    let targetShapeIndex = 0;
    let morphProgress = 1.0;
    let timeSinceLastMorph = 0;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let currentX = mouseX;
    let currentY = mouseY;
    let idleTime = 0;

    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        idleTime = 0;
    });

    document.addEventListener('mousedown', () => {
        if (reactionMode === 'clicks') {
            reactScale = 1.5;
            reactSpin += 0.5;
        }
    });

    let rotX = 1.0;
    let rotY = 0;
    let rotZ = 0;

    function animate() {
        if (!enabled) {
            if (canvas.style.display !== 'none') canvas.style.display = 'none';
            requestAnimationFrame(animate);
            return;
        }
        if (canvas.style.display !== 'block') canvas.style.display = 'block';

        idleTime++;
        reactScale *= 0.92;
        reactSpin *= 0.95;

        if (reactionMode === 'audio' && audioData.length > 0) {
            let sum = 0;
            for (let i = 0; i < 8; i++) sum += audioData[i];
            const avg = sum / 8;
            if (avg > 0.05) {
                reactScale = Math.max(reactScale, avg * 1.5);
                reactSpin += avg * 0.1;
            }
        }

        if (morphingEnabled) {
            timeSinceLastMorph++;
            if (timeSinceLastMorph > 300) {
                targetShapeIndex = (targetShapeIndex + 1) % shapes.length;
                timeSinceLastMorph = 0;
                morphProgress = 0.0;
            }
            if (morphProgress < 1.0) {
                morphProgress += 0.02;
                if (morphProgress > 1.0) morphProgress = 1.0;
                const ease = morphProgress < 0.5 ? 2 * morphProgress * morphProgress : -1 + (4 - 2 * morphProgress) * morphProgress;
                for (let i = 0; i < maxVerts; i++) {
                    const start = shapes[shapeIndex].vertices[i];
                    const end = shapes[targetShapeIndex].vertices[i];
                    currentVertices[i].x = start.x + (end.x - start.x) * ease;
                    currentVertices[i].y = start.y + (end.y - start.y) * ease;
                    currentVertices[i].z = start.z + (end.z - start.z) * ease;
                }
            } else {
                shapeIndex = targetShapeIndex;
            }
        }

        let targetX = mouseX + 45;
        let targetY = mouseY + 45;
        if (centerMode) {
            targetX = window.innerWidth / 2;
            targetY = window.innerHeight / 2;
        }

        let targetRotX = 1.0;
        let targetRotY = 0;
        let targetRotZ = reactSpin;

        if (!centerMode && idleTime > 90) {
            targetX += Math.sin(idleTime * 0.02) * 20;
            targetY += Math.cos(idleTime * 0.015) * 15;
            targetRotZ += idleTime * 0.01;
            targetRotX = 1.0 + Math.sin(idleTime * 0.03) * 0.2;
            targetRotY = Math.cos(idleTime * 0.02) * 0.3;
        } else if (!centerMode) {
            let dx = mouseX - currentX;
            let dy = mouseY - currentY;
            targetRotY = dx * 0.01;
            targetRotX = 1.0 + dy * 0.01;
            targetRotZ += -dx * 0.01;
        }

        if (centerMode) {
            targetRotX = 1.2 + Math.sin(performance.now() * 0.001) * 0.2;
            targetRotY = Math.cos(performance.now() * 0.0015) * 0.2;
            targetRotZ += 0.01;
        }

        currentX += (targetX - currentX) * (centerMode ? 0.1 : 0.06);
        currentY += (targetY - currentY) * (centerMode ? 0.1 : 0.06);
        rotX += (targetRotX - rotX) * 0.1;
        rotY += (targetRotY - rotY) * 0.1;
        if (centerMode || idleTime > 90) {
            rotZ += 0.01 + Math.abs(reactSpin * 0.1);
        } else {
            rotZ = rotZ * 0.95 + targetRotZ * 0.05;
        }

        canvas.style.transform = `translate(${currentX}px, ${currentY}px)`;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const overallScale = sizeMultiplier * (centerMode ? 2.5 : 1.0) + reactScale;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        const sx = Math.sin(rotX), cx2 = Math.cos(rotX);
        const sy = Math.sin(rotY), cy2 = Math.cos(rotY);
        const sz = Math.sin(rotZ), cz2 = Math.cos(rotZ);

        const project = (v) => {
            let x1 = v.x * cz2 - v.y * sz;
            let y1 = v.x * sz + v.y * cz2;
            let z1 = v.z;
            let x2 = x1 * cy2 + z1 * sy;
            let y2 = y1;
            let z2 = -x1 * sy + z1 * cy2;
            let x3 = x2;
            let y3 = y2 * cx2 - z2 * sx;
            let z3 = y2 * sx + z2 * cx2;
            const sc = 200 / (200 - z3);
            return { x: x3 * sc * overallScale, y: y3 * sc * overallScale, z: z3 * overallScale };
        };

        const projectedVertices = currentVertices.map(v => project(v));

        ctx.beginPath();
        for (let i = 0; i < edges.length; i++) {
            const idx1 = edges[i][0];
            const idx2 = edges[i][1];
            if (idx1 < projectedVertices.length && idx2 < projectedVertices.length) {
                const p1 = projectedVertices[idx1];
                const p2 = projectedVertices[idx2];
                ctx.moveTo(cx + p1.x, cy + p1.y);
                ctx.lineTo(cx + p2.x, cy + p2.y);
            }
        }

        const colorStr = `rgba(${flowerColor.r}, ${flowerColor.g}, ${flowerColor.b}, 0.8)`;

        if (blurMode === 'high') {
            ctx.shadowBlur = Math.max(5, 15 * overallScale);
            ctx.shadowColor = `rgb(${flowerColor.r}, ${flowerColor.g}, ${flowerColor.b})`;
            ctx.strokeStyle = colorStr;
            ctx.lineWidth = Math.max(0.5, 1.0 * overallScale);
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
        } else if (blurMode === 'low') {
            ctx.strokeStyle = `rgba(${flowerColor.r}, ${flowerColor.g}, ${flowerColor.b}, 0.12)`;
            ctx.lineWidth = Math.max(2, 4 * overallScale);
            ctx.stroke();
            ctx.strokeStyle = colorStr;
            ctx.lineWidth = Math.max(0.5, 0.8 * overallScale);
            ctx.stroke();
        } else {
            ctx.strokeStyle = colorStr;
            ctx.lineWidth = Math.max(0.5, 1.0 * overallScale);
            ctx.stroke();
        }

        requestAnimationFrame(animate);
    }
    animate(); // Start the loop immediately

    return {
        setEnabled: (v) => { enabled = v; },
        setSize: (v) => { sizeMultiplier = v; },
        setBlur: (v) => {
            blurMode = v;
            if (blurMode === 'low') {
                canvas.style.filter = 'blur(4px)';
                canvas.style.opacity = '0.7';
            } else {
                canvas.style.filter = 'none';
                canvas.style.opacity = '1.0';
            }
        },
        setColor: (r, g, b) => {
            const nr = Math.round(r * 255);
            const ng = Math.round(g * 255);
            const nb = Math.round(b * 255);
            if (!isNaN(nr) && !isNaN(ng) && !isNaN(nb)) {
                flowerColor = { r: nr, g: ng, b: nb };
            }
        },
        setColorHex: (hex) => {
            if (!hex || typeof hex !== 'string') return;
            const n = parseInt(hex.replace('#', ''), 16);
            if (!isNaN(n)) {
                flowerColor = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
            }
        },
        setCenterMode: (v) => { centerMode = v; },
        setMorphing: (v) => {
            morphingEnabled = v;
            if (!v) {
                targetShapeIndex = 0;
                timeSinceLastMorph = 0;
                if (shapeIndex !== 0) morphProgress = 0.0;
            }
        },
        setReactionMode: (mode) => { reactionMode = mode; },
        onAudioData: (arr) => {
            if (arr && arr.length >= 64) {
                for (let i = 0; i < 64; i++) audioData[i] = arr[i];
            }
        }
    };
})();
