/* ============================================================
   AUDIO CAPTURE — Browser / Lively Wallpaper fallback
   Uses Web Audio API to capture system/tab audio when
   WallpaperEngine's wallpaperRegisterAudioListener is unavailable.

   For Lively Wallpaper: Lively injects livelyAudioListener(data)
   For Browser: uses navigator.mediaDevices.getUserMedia or
                getDisplayMedia to capture audio.
   ============================================================ */
const AudioCapture = (() => {
    let callback = null;      // function(Float32Array[128])
    let active = false;
    let analyser = null;
    let audioCtx = null;
    let dataArray = null;
    let source = null;
    let animId = null;

    /**
     * Register the callback that receives audio data.
     * Data format: Float32Array[128] — same as WallpaperEngine
     *   [0..63]  = left channel frequencies (low→high)
     *   [64..127] = right channel (duplicated from mono if stereo unavailable)
     */
    function setCallback(cb) {
        callback = cb;
    }

    /**
     * Try to start audio capture using the best available method.
     * Priority: WallpaperEngine > Lively > getDisplayMedia > getUserMedia
     */
    async function start() {
        if (active) return;

        // 1) WallpaperEngine
        if (typeof wallpaperRegisterAudioListener === 'function') {
            wallpaperRegisterAudioListener(function (audioArray) {
                if (callback) callback(audioArray);
            });
            active = true;
            console.log('[AudioCapture] Using WallpaperEngine audio listener.');
            return;
        }

        // 2) Lively Wallpaper — it calls window.livelyAudioListener(data)
        //    We register a global function for Lively to call
        window.livelyAudioListener = function (data) {
            if (!callback) return;
            // Lively provides an array of floats (typically 128)
            const arr = new Float32Array(128);
            const len = Math.min(data.length, 128);
            for (let i = 0; i < len; i++) arr[i] = data[i];
            callback(arr);
        };

        // 3) Browser fallback — getDisplayMedia (captures system audio)
        //    or getUserMedia (captures microphone)
        try {
            let stream = null;

            // Try getDisplayMedia first (captures system audio on Chromium)
            if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
                try {
                    stream = await navigator.mediaDevices.getDisplayMedia({
                        video: true,    // required by spec but we don't use it
                        audio: true
                    });
                    // Stop the video track — we only want audio
                    stream.getVideoTracks().forEach(t => t.stop());
                    console.log('[AudioCapture] Using getDisplayMedia (system audio).');
                } catch (e) {
                    console.log('[AudioCapture] getDisplayMedia declined, trying getUserMedia...');
                    stream = null;
                }
            }

            // Fallback to getUserMedia (microphone)
            if (!stream && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                try {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    console.log('[AudioCapture] Using getUserMedia (microphone).');
                } catch (e) {
                    console.log('[AudioCapture] getUserMedia declined.');
                    stream = null;
                }
            }

            if (!stream || stream.getAudioTracks().length === 0) {
                console.log('[AudioCapture] No audio source available — visualizer will show idle animation.');
                return;
            }

            // Set up Web Audio API analyser
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            source = audioCtx.createMediaStreamSource(stream);
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;  // → 128 frequency bins
            analyser.smoothingTimeConstant = 0.7;
            source.connect(analyser);
            // Don't connect to destination — we just want analysis, not playback

            dataArray = new Uint8Array(analyser.frequencyBinCount); // 128 bins
            active = true;
            pump();

        } catch (err) {
            console.warn('[AudioCapture] Audio init error:', err);
        }
    }

    /** Continuously read analyser data and push to callback. */
    function pump() {
        if (!active || !analyser) return;
        analyser.getByteFrequencyData(dataArray);

        // Convert Uint8 (0-255) → Float (0-1), format as WE-compatible 128-array
        const out = new Float32Array(128);
        const bins = dataArray.length; // 128
        for (let i = 0; i < bins && i < 64; i++) {
            const val = dataArray[i] / 255;
            out[i] = val;       // "left" channel
            out[i + 64] = val;  // "right" (mirrored)
        }

        if (callback) callback(out);
        animId = requestAnimationFrame(pump);
    }

    /** Stop audio capture. */
    function stop() {
        active = false;
        if (animId) cancelAnimationFrame(animId);
        if (source) source.disconnect();
        if (audioCtx) audioCtx.close().catch(() => { });
        analyser = null;
        audioCtx = null;
        source = null;
    }

    return { setCallback, start, stop };
})();
