/* ============================================================
   MAIN — Settings Panel + Virtual Keyboard + Audio Capture
           + WallpaperEngine / Lively Bridge
   ============================================================ */
(() => {
    /* --- Settings Panel Toggle --- */
    const panel = document.getElementById('settingsPanel');
    const toggleBtn = document.getElementById('settingsToggle');
    const closeBtn = document.getElementById('settingsClose');

    toggleBtn.addEventListener('click', () => {
        panel.classList.toggle('open');
        panel.classList.toggle('closed');
    });
    closeBtn.addEventListener('click', () => {
        panel.classList.remove('open');
        panel.classList.add('closed');
    });

    // --- Click Ripple Blur ---
    const rippleToggle = document.getElementById('rippleToggle');
    let rippleEnabled = false;
    if (rippleToggle) {
        rippleToggle.addEventListener('change', () => { rippleEnabled = rippleToggle.checked; });
    }

    document.addEventListener('mousedown', (e) => {
        if (!rippleEnabled || e.target.closest('#settingsPanel') || e.target.closest('#settingsToggle')) return;

        const ripple = document.createElement('div');
        ripple.className = 'click-ripple';
        ripple.style.left = e.clientX + 'px';
        ripple.style.top = e.clientY + 'px';
        document.body.appendChild(ripple);

        // Remove after animation completes
        setTimeout(() => {
            if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
        }, 1000);
    });

    // --- Drag Line & Burst ---
    const dragCanvas = document.createElement('canvas');
    dragCanvas.style.position = 'fixed';
    dragCanvas.style.top = '0';
    dragCanvas.style.left = '0';
    dragCanvas.style.pointerEvents = 'none'; // pass-through
    dragCanvas.style.zIndex = '50';
    document.body.appendChild(dragCanvas);
    const dCtx = dragCanvas.getContext('2d');

    function resizeDragCanvas() {
        dragCanvas.width = window.innerWidth;
        dragCanvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeDragCanvas);
    resizeDragCanvas();

    let dragLineActive = false;
    let dragPoints = [];

    document.addEventListener('mousedown', (e) => {
        if (e.target.closest('#settingsPanel') || e.target.closest('#settingsToggle')) return;
        dragLineActive = true;
        dragPoints = [{ x: e.clientX, y: e.clientY }];
    });

    document.addEventListener('mousemove', (e) => {
        if (!dragLineActive) return;
        dragPoints.push({ x: e.clientX, y: e.clientY });

        // Render Line
        dCtx.clearRect(0, 0, dragCanvas.width, dragCanvas.height);
        if (dragPoints.length > 1) {
            dCtx.beginPath();
            dCtx.moveTo(dragPoints[0].x, dragPoints[0].y);
            for (let i = 1; i < dragPoints.length; i++) {
                dCtx.lineTo(dragPoints[i].x, dragPoints[i].y);
            }
            dCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            dCtx.lineWidth = 3;
            dCtx.lineCap = 'round';
            dCtx.lineJoin = 'round';
            dCtx.shadowBlur = 10;
            dCtx.shadowColor = 'rgba(100, 200, 255, 0.8)';
            dCtx.stroke();
            dCtx.shadowBlur = 0; // reset
        }
    });

    document.addEventListener('mouseup', () => {
        if (!dragLineActive) return;
        dragLineActive = false;

        dCtx.clearRect(0, 0, dragCanvas.width, dragCanvas.height);

        // Spawn Burst
        if (dragPoints.length > 2) {
            // Spawn multiple particles along the path
            const spawnCount = Math.min(dragPoints.length, 50);
            const step = Math.max(1, Math.floor(dragPoints.length / spawnCount));
            for (let i = 0; i < dragPoints.length; i += step) {
                const pt = dragPoints[i];
                // we'll trigger the explosion via Particles API
                if (typeof Particles.spawnBurst === 'function') {
                    Particles.spawnBurst(pt.x, pt.y, 2);
                }
            }
        }
        dragPoints = [];
    });

    // --- Settings Panel Drag Scrolling ---
    const settingsBody = document.querySelector('.settings-body');
    if (settingsBody) {
        let isDown = false;
        let startY;
        let scrollTop;

        settingsBody.addEventListener('mousedown', (e) => {
            // Only drag if not interacting with inputs or buttons
            if (e.target.closest('input') || e.target.closest('select') || e.target.closest('button')) return;
            isDown = true;
            settingsBody.classList.add('active-drag');
            startY = e.pageY - settingsBody.offsetTop;
            scrollTop = settingsBody.scrollTop;
        });

        settingsBody.addEventListener('mouseleave', () => {
            isDown = false;
            settingsBody.classList.remove('active-drag');
        });

        settingsBody.addEventListener('mouseup', () => {
            isDown = false;
            settingsBody.classList.remove('active-drag');
        });

        settingsBody.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const y = e.pageY - settingsBody.offsetTop;
            const walk = (y - startY) * 1.5; // multiplier for speed
            settingsBody.scrollTop = scrollTop - walk;
        });
    }

    // --- Controls Hook-up ---
    /* ========================================================
       IN-PAGE SETTINGS — wire controls to modules
       ======================================================== */

    // --- Background ---
    const blurSlider = document.getElementById('blurSlider');
    const blurValue = document.getElementById('blurValue');
    blurSlider.addEventListener('input', () => {
        blurValue.textContent = blurSlider.value;
        Background.setBlur(Number(blurSlider.value));
    });

    const wobbleSlider = document.getElementById('wobbleSlider');
    const wobbleValue = document.getElementById('wobbleValue');
    wobbleSlider.addEventListener('input', () => {
        wobbleValue.textContent = wobbleSlider.value;
        Background.setWobble(Number(wobbleSlider.value));
    });


    // Helper to handle Segmented Control clicks
    function setupSegmentedControl(id, callback) {
        const container = document.getElementById(id);
        if (!container) return;
        container.addEventListener('click', (e) => {
            const btn = e.target.closest('.seg-btn');
            if (!btn) return;
            const val = btn.getAttribute('data-value');
            container.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (callback) callback(val);
            saveSettings();
        });
    }

    // Helper to set segmented control value programmatically
    function setSegmentedValue(id, value) {
        const container = document.getElementById(id);
        if (!container) return;
        container.querySelectorAll('.seg-btn').forEach(b => {
            if (b.getAttribute('data-value') === value) b.classList.add('active');
            else b.classList.remove('active');
        });
    }

    // Attach saveSettings to all input events en masse
    document.querySelectorAll('.settings-content input').forEach(el => {
        el.addEventListener('change', saveSettings);
        el.addEventListener('input', saveSettings);
    });


    // --- Visualizer ---
    const vizToggle = document.getElementById('vizToggle');
    vizToggle.addEventListener('change', () => Visualizer.setVisible(vizToggle.checked));

    setupSegmentedControl('vizBlur', (val) => {
        if (typeof Visualizer.setBlur === 'function') Visualizer.setBlur(val);
    });

    const vizColor = document.getElementById('vizColor');
    vizColor.addEventListener('input', () => Visualizer.setColorHex(vizColor.value));

    const vizSize = document.getElementById('vizSize');
    const vizSizeValue = document.getElementById('vizSizeValue');
    vizSize.addEventListener('input', () => {
        vizSizeValue.textContent = vizSize.value;
        Visualizer.setRadius(Number(vizSize.value));
    });

    const vizOpacity = document.getElementById('vizOpacity');
    const vizOpacityValue = document.getElementById('vizOpacityValue');
    vizOpacity.addEventListener('input', () => {
        vizOpacityValue.textContent = vizOpacity.value + '%';
        Visualizer.setOpacity(Number(vizOpacity.value) / 100);
    });

    // --- Audio Capture Button ---
    const audioCapBtn = document.getElementById('audioCapBtn');
    audioCapBtn.addEventListener('click', () => {
        audioCapBtn.textContent = '⏳ ...';
        AudioCapture.start().then(() => {
            audioCapBtn.textContent = '✅ Active';
            audioCapBtn.style.borderColor = 'rgba(100, 255, 130, 0.4)';
        }).catch(() => {
            audioCapBtn.textContent = '🎤 Capture';
        });
    });

    // --- Text ---
    const textToggle = document.getElementById('textToggle');
    textToggle.addEventListener('change', () => TextOverlay.setVisible(textToggle.checked));

    setupSegmentedControl('timeModeSelect', (val) => {
        TextOverlay.setDisplayMode(val);
    });

    const upperCaseToggle = document.getElementById('upperCaseToggle');
    if (upperCaseToggle) upperCaseToggle.addEventListener('change', () => TextOverlay.setUppercase(upperCaseToggle.checked));

    const timerArcToggle = document.getElementById('timerArcToggle');
    if (timerArcToggle) timerArcToggle.addEventListener('change', () => {
        TextOverlay.setTimerArc(timerArcToggle.checked);
    });

    const textInput = document.getElementById('textInput');
    // textInput is now readonly — typed via virtual keyboard

    const textColorPicker = document.getElementById('textColorPicker');
    textColorPicker.addEventListener('input', () => TextOverlay.setColorHex(textColorPicker.value));

    const textSizeSlider = document.getElementById('textSizeSlider');
    const textSizeValue = document.getElementById('textSizeValue');
    textSizeSlider.addEventListener('input', () => {
        textSizeValue.textContent = textSizeSlider.value;
        TextOverlay.setSize(Number(textSizeSlider.value));
    });

    const textOpacitySlider = document.getElementById('textOpacitySlider');
    const textOpacityValue = document.getElementById('textOpacityValue');
    textOpacitySlider.addEventListener('input', () => {
        textOpacityValue.textContent = textOpacitySlider.value + '%';
        TextOverlay.setOpacity(Number(textOpacitySlider.value));
    });

    // --- Bold / Italic ---
    const boldBtn = document.getElementById('boldBtn');
    const italicBtn = document.getElementById('italicBtn');
    let isBold = false, isItalic = false;

    boldBtn.addEventListener('click', () => {
        isBold = !isBold;
        boldBtn.classList.toggle('active', isBold);
        TextOverlay.setBold(isBold);
        saveSettings();
    });

    italicBtn.addEventListener('click', () => {
        isItalic = !isItalic;
        italicBtn.classList.toggle('active', isItalic);
        TextOverlay.setItalic(isItalic);
        saveSettings();
    });

    // --- Virtual Keyboard ---
    const vkContainer = document.getElementById('virtualKeyboard');
    let currentText = textInput.value;

    function updateTextFromVK() {
        textInput.value = currentText;
        TextOverlay.setText(currentText);
    }

    vkContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.vk-key');
        if (!btn) return;

        const key = btn.getAttribute('data-key');
        const action = btn.getAttribute('data-action');

        if (key !== null) {
            currentText += key;
        } else if (action === 'backspace') {
            currentText = currentText.slice(0, -1);
        } else if (action === 'clear') {
            currentText = '';
        }

        updateTextFromVK();
        saveSettings(); // save custom typed text
    });

    // --- Particles ---
    const particleToggle = document.getElementById('particleToggle');
    particleToggle.addEventListener('change', () => Particles.setEnabled(particleToggle.checked));

    const particleColorPicker = document.getElementById('particleColorPicker');
    particleColorPicker.addEventListener('input', () => Particles.setColorHex(particleColorPicker.value));

    const plexusToggle = document.getElementById('plexusToggle');
    if (plexusToggle) plexusToggle.addEventListener('change', () => Particles.setPlexusEnabled(plexusToggle.checked));

    // --- Petals ---
    const petalToggle = document.getElementById('petalToggle');
    petalToggle.addEventListener('change', () => Petals.setEnabled(petalToggle.checked));

    const flowerToggle = document.getElementById('flowerToggle');
    if (flowerToggle) flowerToggle.addEventListener('change', () => MouseFlower.setEnabled(flowerToggle.checked));

    setupSegmentedControl('flowerBlur', (val) => {
        if (typeof MouseFlower.setBlur === 'function') MouseFlower.setBlur(val);
    });

    const flowerColor = document.getElementById('flowerColor');
    if (flowerColor) flowerColor.addEventListener('input', () => MouseFlower.setColorHex(flowerColor.value));

    const flowerSize = document.getElementById('flowerSize');
    const flowerSizeValue = document.getElementById('flowerSizeValue');
    if (flowerSize) flowerSize.addEventListener('input', () => {
        flowerSizeValue.textContent = flowerSize.value + '%';
        MouseFlower.setSize(Number(flowerSize.value) / 100);
    });

    const flowerCenter = document.getElementById('flowerCenter');
    if (flowerCenter) flowerCenter.addEventListener('change', () => MouseFlower.setCenterMode(flowerCenter.checked));

    const flowerMorph = document.getElementById('flowerMorph');
    if (flowerMorph) flowerMorph.addEventListener('change', () => MouseFlower.setMorphing(flowerMorph.checked));

    setupSegmentedControl('flowerReact', (val) => {
        if (typeof MouseFlower.setReactionMode === 'function') MouseFlower.setReactionMode(val);
    });

    // --- Shortcuts ---
    const shortcutsContainer = document.getElementById('shortcutsContainer');
    const shortcutToggle = document.getElementById('shortcutToggle');
    shortcutToggle.addEventListener('change', () => {
        shortcutsContainer.style.display = shortcutToggle.checked ? 'flex' : 'none';
    });

    const shortcutColor = document.getElementById('shortcutColor');
    const shortcutOpacity = document.getElementById('shortcutOpacity');
    const shortcutOpacityValue = document.getElementById('shortcutOpacityValue');

    let shortcutRaf = null;

    function applyShortcutStyles() {
        const hex = shortcutColor.value;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const o = Number(shortcutOpacity.value) / 100;
        document.documentElement.style.setProperty('--shortcut-bg', `rgba(${r}, ${g}, ${b}, ${o * 0.16})`);
        document.documentElement.style.setProperty('--shortcut-color', `rgba(${r}, ${g}, ${b}, ${o})`);
        document.documentElement.style.setProperty('--shortcut-hover-bg', `rgba(${r}, ${g}, ${b}, ${Math.min(1, o * 0.3)})`);
        document.documentElement.style.setProperty('--shortcut-hover-color', `rgba(${r}, ${g}, ${b}, ${Math.min(1, o * 1.7)})`);
        shortcutRaf = null;
    }

    function updateShortcutStyles() {
        if (!shortcutRaf && shortcutColor && shortcutOpacity) {
            shortcutRaf = requestAnimationFrame(applyShortcutStyles);
        }
    }

    if (shortcutColor) shortcutColor.addEventListener('input', updateShortcutStyles);
    if (shortcutOpacity) shortcutOpacity.addEventListener('input', () => {
        shortcutOpacityValue.textContent = shortcutOpacity.value + '%';
        updateShortcutStyles();
    });

    // --- System Info ---
    const sysInfoToggle = document.getElementById('sysInfoToggle');
    sysInfoToggle.addEventListener('change', () => SystemInfo.setVisible(sysInfoToggle.checked));

    const sysInfoScale = document.getElementById('sysInfoScale');
    const sysInfoScaleValue = document.getElementById('sysInfoScaleValue');
    if (sysInfoScale) {
        sysInfoScale.addEventListener('input', () => {
            sysInfoScaleValue.textContent = sysInfoScale.value + '%';
            document.documentElement.style.setProperty('--sys-scale', (Number(sysInfoScale.value) / 100).toString());
        });
    }

    // Dynamic 3D rotation relative to screen center
    document.addEventListener('mousemove', (e) => {
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        const mouseX = e.clientX;
        const mouseY = e.clientY;

        // Calculate rotation (max 15 degrees)
        const rotY = ((mouseX - centerX) / centerX) * 15;
        const rotX = ((centerY - mouseY) / centerY) * 15;

        document.documentElement.style.setProperty('--rotX', `${rotX.toFixed(2)}deg`);
        document.documentElement.style.setProperty('--rotY', `${rotY.toFixed(2)}deg`);
    });

    // Draggable System Info
    const sysBox = document.getElementById('systemInfo');
    let isDragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    sysBox.addEventListener('mousedown', (e) => {
        isDragging = true;
        sysBox.style.cursor = 'grabbing';
        sysBox.style.transition = 'none'; // disable hover transition while dragging
        const rect = sysBox.getBoundingClientRect();
        dragOffsetX = e.clientX - rect.left;
        dragOffsetY = e.clientY - rect.top;
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        sysBox.style.left = (e.clientX - dragOffsetX) + 'px';
        sysBox.style.top = (e.clientY - dragOffsetY) + 'px';
        sysBox.style.bottom = 'auto'; // release bottom anchoring
        sysBox.style.right = 'auto';
    });

    document.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            sysBox.style.cursor = 'grab';
            sysBox.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), box-shadow 0.4s';
        }
    });

    /* ========================================================
       Set initial values from the controls
       ======================================================== */
    Background.setBlur(Number(blurSlider.value));
    Background.setWobble(Number(wobbleSlider.value));
    Visualizer.setRadius(Number(vizSize.value));
    Visualizer.setOpacity(Number(vizOpacity.value) / 100);
    TextOverlay.setSize(Number(textSizeSlider.value));
    TextOverlay.setOpacity(Number(textOpacitySlider.value));
    if (shortcutColor) updateShortcutStyles();
    if (rippleStrength) {
        document.documentElement.style.setProperty('--ripple-scale', (Number(rippleStrength.value) / 50).toString());
    }
    if (sysInfoScale) {
        document.documentElement.style.setProperty('--sys-scale', (Number(sysInfoScale.value) / 100).toString());
    }

    /* ========================================================
       AUDIO CAPTURE — Set callback + auto-start
       ======================================================== */
    AudioCapture.setCallback(function (audioArray) {
        Visualizer.onAudioData(audioArray);
        if (typeof MouseFlower.onAudioData === 'function') MouseFlower.onAudioData(audioArray);
    });

    // Auto-start audio capture (will use WE/Lively if available, else wait for user click)
    AudioCapture.start().then(() => {
        audioCapBtn.textContent = '✅ Active';
        audioCapBtn.style.borderColor = 'rgba(100, 255, 130, 0.4)';
    }).catch(() => {
        // Needs user interaction — button click will trigger it
    });

    // --- Save/Load Settings ---
    function saveSettings() {
        try {
            const settings = {};

            // Background
            if (blurSlider) settings.blurSlider = blurSlider.value;
            if (wobbleSlider) settings.wobbleSlider = wobbleSlider.value;
            if (rippleToggle) settings.rippleToggle = rippleToggle.checked;
            if (rippleStrength) settings.rippleStrength = rippleStrength.value;

            // Visualizer
            if (vizToggle) settings.vizToggle = vizToggle.checked;
            if (vizBlur) settings.vizBlur = vizBlur.value;
            if (vizColor) settings.vizColor = vizColor.value;
            if (vizSize) settings.vizSize = vizSize.value;
            if (vizOpacity) settings.vizOpacity = vizOpacity.value;

            // Text Overlay
            if (textToggle) settings.textToggle = textToggle.checked;
            if (textInput) settings.textInput = textInput.value;
            if (textColorPicker) settings.textColorPicker = textColorPicker.value;
            if (textSizeSlider) settings.textSizeSlider = textSizeSlider.value;
            if (textOpacitySlider) settings.textOpacitySlider = textOpacitySlider.value;
            if (timeModeSelect) settings.timeModeSelect = timeModeSelect.value;
            if (timerArcToggle) settings.timerArcToggle = timerArcToggle.checked;
            if (upperCaseToggle) settings.upperCaseToggle = upperCaseToggle.checked;
            settings.isBold = isBold;
            settings.isItalic = isItalic;

            // Particles
            if (particleToggle) settings.particleToggle = particleToggle.checked;
            if (particleColorPicker) settings.particleColorPicker = particleColorPicker.value;
            if (plexusToggle) settings.plexusToggle = plexusToggle.checked;

            // Petals
            if (petalToggle) settings.petalToggle = petalToggle.checked;
            if (flowerToggle) settings.flowerToggle = flowerToggle.checked;
            if (flowerBlur) settings.flowerBlur = flowerBlur.value;
            if (flowerColor) settings.flowerColor = flowerColor.value;
            if (flowerSize) settings.flowerSize = flowerSize.value;
            if (flowerCenter) settings.flowerCenter = flowerCenter.checked;
            if (flowerMorph) settings.flowerMorph = flowerMorph.checked;
            if (flowerReact) settings.flowerReact = flowerReact.value;

            // Shortcuts
            if (shortcutToggle) settings.shortcutToggle = shortcutToggle.checked;
            if (shortcutColor) settings.shortcutColor = shortcutColor.value;
            if (shortcutOpacity) settings.shortcutOpacity = shortcutOpacity.value;

            // System Info
            if (sysInfoToggle) settings.sysInfoToggle = sysInfoToggle.checked;
            if (sysInfoScale) settings.sysInfoScale = sysInfoScale.value;

            // Segmented Controls Helper for saving
            const getSegVal = (id) => {
                const active = document.querySelector(`#${id} .seg-btn.active`);
                return active ? active.getAttribute('data-value') : null;
            };
            settings.vizBlur = getSegVal('vizBlur');
            settings.timeModeSelect = getSegVal('timeModeSelect');
            settings.flowerBlur = getSegVal('flowerBlur');
            settings.flowerReact = getSegVal('flowerReact');

            localStorage.setItem('wp_live_settings', JSON.stringify(settings));
        } catch (e) {
            console.error('Failed to save wallpaper settings to localStorage', e);
        }
    }

    // --- Load Cached Settings ---
    function loadSettings() {
        try {
            const cached = localStorage.getItem('wp_live_settings');
            if (!cached) return;
            const settings = JSON.parse(cached);

            if (blurSlider && settings.hasOwnProperty('blurSlider')) { blurSlider.value = settings.blurSlider; Background.setBlur(Number(settings.blurSlider)); if (blurValue) blurValue.textContent = settings.blurSlider; }
            if (wobbleSlider && settings.hasOwnProperty('wobbleSlider')) { wobbleSlider.value = settings.wobbleSlider; Background.setWobble(Number(settings.wobbleSlider)); if (wobbleValue) wobbleValue.textContent = settings.wobbleSlider; }
            if (rippleToggle && settings.hasOwnProperty('rippleToggle')) { rippleToggle.checked = settings.rippleToggle; rippleEnabled = settings.rippleToggle; }
            if (rippleStrength && settings.hasOwnProperty('rippleStrength')) {
                rippleStrength.value = settings.rippleStrength;
                if (rippleStrengthValue) rippleStrengthValue.textContent = settings.rippleStrength + '%';
                document.documentElement.style.setProperty('--ripple-scale', (Number(settings.rippleStrength) / 50).toString());
            }

            if (vizToggle && settings.hasOwnProperty('vizToggle')) { vizToggle.checked = settings.vizToggle; Visualizer.setVisible(settings.vizToggle); }
            if (settings.vizBlur) { setSegmentedValue('vizBlur', settings.vizBlur); if (typeof Visualizer.setBlur === 'function') Visualizer.setBlur(settings.vizBlur); }
            if (vizColor && settings.hasOwnProperty('vizColor')) { vizColor.value = settings.vizColor; Visualizer.setColorHex(settings.vizColor); }
            if (vizSize && settings.hasOwnProperty('vizSize')) { vizSize.value = settings.vizSize; if (vizSizeValue) vizSizeValue.textContent = settings.vizSize; Visualizer.setRadius(Number(settings.vizSize)); }
            if (vizOpacity && settings.hasOwnProperty('vizOpacity')) { vizOpacity.value = settings.vizOpacity; if (vizOpacityValue) vizOpacityValue.textContent = settings.vizOpacity + '%'; Visualizer.setOpacity(Number(settings.vizOpacity) / 100); }

            if (textToggle && settings.hasOwnProperty('textToggle')) { textToggle.checked = settings.textToggle; TextOverlay.setVisible(settings.textToggle); }
            if (settings.timeModeSelect) { setSegmentedValue('timeModeSelect', settings.timeModeSelect); TextOverlay.setDisplayMode(settings.timeModeSelect); }
            if (upperCaseToggle && settings.hasOwnProperty('upperCaseToggle')) { upperCaseToggle.checked = settings.upperCaseToggle; TextOverlay.setUppercase(settings.upperCaseToggle); }
            if (timerArcToggle && settings.hasOwnProperty('timerArcToggle')) { timerArcToggle.checked = settings.timerArcToggle; TextOverlay.setTimerArc(settings.timerArcToggle); }

            if (textInput && settings.hasOwnProperty('textInput')) {
                textInput.value = settings.textInput;
                currentText = settings.textInput;
                // TextOverlay will pick this up when words.txt fetch completes, or immediately if fast enough
                TextOverlay.setText(settings.textInput);
            }

            if (textColorPicker && settings.hasOwnProperty('textColorPicker')) { textColorPicker.value = settings.textColorPicker; TextOverlay.setColorHex(settings.textColorPicker); }
            if (textSizeSlider && settings.hasOwnProperty('textSizeSlider')) { textSizeSlider.value = settings.textSizeSlider; if (textSizeValue) textSizeValue.textContent = settings.textSizeSlider; TextOverlay.setSize(Number(settings.textSizeSlider)); }
            if (textOpacitySlider && settings.hasOwnProperty('textOpacitySlider')) { textOpacitySlider.value = settings.textOpacitySlider; if (textOpacityValue) textOpacityValue.textContent = settings.textOpacitySlider + '%'; TextOverlay.setOpacity(Number(settings.textOpacitySlider)); }

            if (settings.hasOwnProperty('isBold')) { isBold = settings.isBold; if (boldBtn) boldBtn.classList.toggle('active', isBold); TextOverlay.setBold(isBold); }
            if (settings.hasOwnProperty('isItalic')) { isItalic = settings.isItalic; if (italicBtn) italicBtn.classList.toggle('active', isItalic); TextOverlay.setItalic(isItalic); }

            if (particleToggle && settings.hasOwnProperty('particleToggle')) { particleToggle.checked = settings.particleToggle; Particles.setEnabled(settings.particleToggle); }
            if (particleColorPicker && settings.hasOwnProperty('particleColorPicker')) { particleColorPicker.value = settings.particleColorPicker; Particles.setColorHex(settings.particleColorPicker); }
            if (plexusToggle && settings.hasOwnProperty('plexusToggle')) { plexusToggle.checked = settings.plexusToggle; Particles.setPlexusEnabled(settings.plexusToggle); }
            if (petalToggle && settings.hasOwnProperty('petalToggle')) { petalToggle.checked = settings.petalToggle; Petals.setEnabled(settings.petalToggle); }

            if (flowerToggle && settings.hasOwnProperty('flowerToggle')) { flowerToggle.checked = settings.flowerToggle; MouseFlower.setEnabled(settings.flowerToggle); }
            if (settings.flowerBlur) { setSegmentedValue('flowerBlur', settings.flowerBlur); if (typeof MouseFlower.setBlur === 'function') MouseFlower.setBlur(settings.flowerBlur); }
            if (flowerColor && settings.hasOwnProperty('flowerColor')) { flowerColor.value = settings.flowerColor; MouseFlower.setColorHex(settings.flowerColor); }
            if (flowerSize && settings.hasOwnProperty('flowerSize')) { flowerSize.value = settings.flowerSize; if (flowerSizeValue) flowerSizeValue.textContent = settings.flowerSize + '%'; MouseFlower.setSize(Number(settings.flowerSize) / 100); }
            if (flowerCenter && settings.hasOwnProperty('flowerCenter')) { flowerCenter.checked = settings.flowerCenter; MouseFlower.setCenterMode(settings.flowerCenter); }
            if (flowerMorph && settings.hasOwnProperty('flowerMorph')) { flowerMorph.checked = settings.flowerMorph; MouseFlower.setMorphing(settings.flowerMorph); }
            if (settings.flowerReact) { setSegmentedValue('flowerReact', settings.flowerReact); MouseFlower.setReactionMode(settings.flowerReact); }

            if (shortcutToggle && settings.hasOwnProperty('shortcutToggle')) { shortcutToggle.checked = settings.shortcutToggle; if (shortcutsContainer) shortcutsContainer.style.display = settings.shortcutToggle ? 'flex' : 'none'; }
            if (shortcutColor && settings.hasOwnProperty('shortcutColor')) { shortcutColor.value = settings.shortcutColor; }
            if (shortcutOpacity && settings.hasOwnProperty('shortcutOpacity')) { shortcutOpacity.value = settings.shortcutOpacity; if (shortcutOpacityValue) shortcutOpacityValue.textContent = settings.shortcutOpacity + '%'; }
            if (shortcutColor || shortcutOpacity) updateShortcutStyles();

            if (sysInfoToggle && settings.hasOwnProperty('sysInfoToggle')) { sysInfoToggle.checked = settings.sysInfoToggle; SystemInfo.setVisible(settings.sysInfoToggle); }
            if (sysInfoScale && settings.hasOwnProperty('sysInfoScale')) {
                sysInfoScale.value = settings.sysInfoScale;
                if (sysInfoScaleValue) sysInfoScaleValue.textContent = settings.sysInfoScale + '%';
                document.documentElement.style.setProperty('--sys-scale', (Number(settings.sysInfoScale) / 100).toString());
            }

            if (rippleToggle && settings.hasOwnProperty('rippleToggle')) { rippleToggle.checked = settings.rippleToggle; rippleEnabled = settings.rippleToggle; }
        } catch (e) {
            console.error('Failed to load wallpaper settings from localStorage', e);
        }
    }

    // Load initially
    document.addEventListener('DOMContentLoaded', loadSettings);

    /* ========================================================
       WALLPAPER ENGINE INTEGRATION
       ======================================================== */

    /** Helper: WE color string "R G B" (0-1) → {r, g, b} (0-1). */
    function parseWEColor(str) {
        const parts = str.split(' ').map(Number);
        return { r: parts[0] || 0, g: parts[1] || 0, b: parts[2] || 0 };
    }

    /** Helper: {r,g,b} (0-1) → hex "#rrggbb". */
    function colorToHex(c) {
        const r = Math.round(c.r * 255).toString(16).padStart(2, '0');
        const g = Math.round(c.g * 255).toString(16).padStart(2, '0');
        const b = Math.round(c.b * 255).toString(16).padStart(2, '0');
        return '#' + r + g + b;
    }

    // WE Property Listener
    window.wallpaperPropertyListener = {
        applyUserProperties: function (properties) {
            if (properties.blurlevel) {
                const v = properties.blurlevel.value;
                Background.setBlur(v);
                blurSlider.value = v;
                blurValue.textContent = v;
            }
            if (properties.wobbleintensity) {
                const v = properties.wobbleintensity.value;
                Background.setWobble(v);
                wobbleSlider.value = v;
                wobbleValue.textContent = v;
            }
            if (properties.showvisualizer) {
                const v = properties.showvisualizer.value;
                Visualizer.setVisible(v);
                vizToggle.checked = v;
            }
            if (properties.visualizercolor) {
                const c = parseWEColor(properties.visualizercolor.value);
                Visualizer.setColor(c.r, c.g, c.b);
                vizColor.value = colorToHex(c);
            }
            if (properties.visualizerblur) {
                let v = properties.visualizerblur.value;
                if (v === 1 || v === "1" || v === "high") v = "high";
                else if (v === 2 || v === "2" || v === "low") v = "low";
                else v = "off";
                if (typeof Visualizer.setBlur === 'function') Visualizer.setBlur(v);
                setSegmentedValue('vizBlur', v);
            }
            if (properties.visualizersize) {
                const v = properties.visualizersize.value;
                Visualizer.setRadius(v);
                vizSize.value = v;
                vizSizeValue.textContent = v;
            }
            if (properties.visualizeropacity) {
                const v = properties.visualizeropacity.value;
                Visualizer.setOpacity(v / 100);
                vizOpacity.value = v;
                vizOpacityValue.textContent = v + '%';
            }
            if (properties.showtext) {
                const v = properties.showtext.value;
                TextOverlay.setVisible(v);
                textToggle.checked = v;
            }
            if (properties.overlaytext) {
                const v = properties.overlaytext.value;
                TextOverlay.setText(v);
                textInput.value = v;
                currentText = v;
            }
            if (properties.textcolor) {
                const c = parseWEColor(properties.textcolor.value);
                TextOverlay.setColor(c.r, c.g, c.b);
                textColorPicker.value = colorToHex(c);
            }
            if (properties.textsize) {
                const v = properties.textsize.value;
                TextOverlay.setSize(v);
                textSizeSlider.value = v;
                textSizeValue.textContent = v;
            }
            if (properties.textopacity) {
                const v = properties.textopacity.value;
                TextOverlay.setOpacity(v);
                textOpacitySlider.value = v;
                textOpacityValue.textContent = v + '%';
            }
            if (properties.timemode) {
                let v = properties.timemode.value;
                // normalize input
                if (v === 1 || v === "1" || v === true || v === "true") v = "clock";
                else if (v === 2 || v === "2") v = "alt";
                else if (v === 0 || v === "0" || v === false || v === "false") v = "text";
                else v = "text";

                TextOverlay.setDisplayMode(v);
                setSegmentedValue('timeModeSelect', v);
            }
            if (properties.showtimerarc) {
                const v = properties.showtimerarc.value;
                TextOverlay.setTimerArc(v);
                if (timerArcToggle) timerArcToggle.checked = v;
            }
            if (properties.textuppercase) {
                const v = properties.textuppercase.value;
                TextOverlay.setUppercase(v);
                if (upperCaseToggle) upperCaseToggle.checked = v;
            }
            if (properties.particlesenabled) {
                const v = properties.particlesenabled.value;
                Particles.setEnabled(v);
                particleToggle.checked = v;
            }
            if (properties.plexusenabled) {
                const v = properties.plexusenabled.value;
                Particles.setPlexusEnabled(v);
                if (plexusToggle) plexusToggle.checked = v;
            }
            if (properties.flowerenabled) {
                const v = properties.flowerenabled.value;
                MouseFlower.setEnabled(v);
                if (flowerToggle) flowerToggle.checked = v;
            }
            if (properties.flowerblur) {
                let v = properties.flowerblur.value;
                // handle weird boolean conversion states gracefully
                if (v === 1 || v === "1" || v === "high" || v === true) v = "high";
                else if (v === 2 || v === "2" || v === "low") v = "low";
                else v = "off";
                if (typeof MouseFlower.setBlur === 'function') MouseFlower.setBlur(v);
                setSegmentedValue('flowerBlur', v);
            }
            if (properties.flowersize) {
                const v = properties.flowersize.value;
                if (typeof MouseFlower.setSize === 'function') MouseFlower.setSize(v / 100);
                if (flowerSize) { flowerSize.value = v; flowerSizeValue.textContent = v + '%'; }
            }
            if (properties.flowercolor) {
                const c = parseWEColor(properties.flowercolor.value);
                if (typeof MouseFlower.setColor === 'function') MouseFlower.setColor(c.r, c.g, c.b);
                if (flowerColor) flowerColor.value = colorToHex(c);
            }
            if (properties.flowercenter) {
                const v = properties.flowercenter.value;
                if (typeof MouseFlower.setCenterMode === 'function') MouseFlower.setCenterMode(v);
                if (flowerCenter) flowerCenter.checked = v;
            }
            if (properties.flowermorph) {
                const v = properties.flowermorph.value;
                if (typeof MouseFlower.setMorphing === 'function') MouseFlower.setMorphing(v);
                if (flowerMorph) flowerMorph.checked = v;
            }
            if (properties.flowerreact) {
                let v = properties.flowerreact.value;
                // convert index to string if needed
                if (v === 1 || v === "1") v = "clicks";
                else if (v === 2 || v === "2") v = "audio";
                else v = "none";
                if (typeof MouseFlower.setReactionMode === 'function') MouseFlower.setReactionMode(v);
                setSegmentedValue('flowerReact', v);
            }
            if (properties.particlecolor) {
                const c = parseWEColor(properties.particlecolor.value);
                Particles.setColor(c.r, c.g, c.b);
                particleColorPicker.value = colorToHex(c);
            }
            if (properties.shortcutsenabled) {
                const v = properties.shortcutsenabled.value;
                shortcutsContainer.style.display = v ? 'flex' : 'none';
                shortcutToggle.checked = v;
            }
            if (properties.shortcutcolor) {
                const c = parseWEColor(properties.shortcutcolor.value);
                shortcutColor.value = colorToHex(c);
                updateShortcutStyles();
            }
            if (properties.shortcutopacity) {
                const v = properties.shortcutopacity.value;
                shortcutOpacity.value = v;
                shortcutOpacityValue.textContent = v + '%';
                updateShortcutStyles();
            }
            if (properties.sysinfoenabled) {
                const v = properties.sysinfoenabled.value;
                SystemInfo.setVisible(v);
                sysInfoToggle.checked = v;
                // auto-enable pointer events for dragging if visible
                sysBox.style.pointerEvents = v ? 'auto' : 'none';
            }
            if (properties.sysinfoscale) {
                const v = properties.sysinfoscale.value;
                sysBox.style.transform = `scale(${v / 100})`;
                if (sysInfoScale) {
                    sysInfoScale.value = v;
                    sysInfoScaleValue.textContent = v + '%';
                }
            }
            if (properties.clickripple) {
                const v = properties.clickripple.value;
                rippleEnabled = v;
                if (rippleToggle) rippleToggle.checked = v;
            }
            if (properties.ripplestrength) {
                const v = properties.ripplestrength.value;
                document.documentElement.style.setProperty('--ripple-scale', (v / 50).toString());
                if (rippleStrength) {
                    rippleStrength.value = v;
                    if (rippleStrengthValue) rippleStrengthValue.textContent = v + '%';
                }
            }
        }
    };

    /* ========================================================
       LIVELY WALLPAPER INTEGRATION
       Lively calls these global functions if they exist.
       ======================================================== */
    window.livelyPropertyListener = function (name, val) {
        // Map Lively property names to our settings
        const map = {
            'blurlevel': () => { Background.setBlur(Number(val)); blurSlider.value = val; blurValue.textContent = val; },
            'wobbleintensity': () => { Background.setWobble(Number(val)); wobbleSlider.value = val; wobbleValue.textContent = val; },
            'showvisualizer': () => { const v = val === 'true' || val === true; Visualizer.setVisible(v); vizToggle.checked = v; },
            'showtext': () => { const v = val === 'true' || val === true; TextOverlay.setVisible(v); textToggle.checked = v; },
            'overlaytext': () => { TextOverlay.setText(val); textInput.value = val; currentText = val; },
        };
        if (map[name]) map[name]();
    };

})();
