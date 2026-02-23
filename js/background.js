/* ============================================================
   BACKGROUND MODULE — Video, Blur, Wobble
   ============================================================ */
const Background = (() => {
  const video = document.getElementById('bgVideo');
  let wobbleIntensity = 3;
  let wobblePhase = 0;
  let animId = null;

  let multiVideoEnabled = true;
  let schedule = [];
  let currentScheduledVideo = '';

  // Fetch the schedule configuration
  fetch('videos.txt')
    .then(res => res.text())
    .then(text => {
      const lines = text.split('\n');
      lines.forEach(line => {
        line = line.trim();
        if (!line || line.startsWith('#')) return;
        const [timeStr, path] = line.split(',');
        if (timeStr && path) {
          const [h, m] = timeStr.trim().split(':').map(Number);
          schedule.push({ time: h * 60 + m, path: path.trim() });
        }
      });
      schedule.sort((a, b) => a.time - b.time);
      checkTime();
    })
    .catch(() => console.warn('No videos.txt config found.'));

  function checkTime() {
    if (schedule.length === 0) return;
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();

    let activePath = schedule[schedule.length - 1].path;
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (mins >= schedule[i].time) {
        activePath = schedule[i].path;
        break;
      }
    }

    if (activePath !== currentScheduledVideo) {
      currentScheduledVideo = activePath;
      video.src = activePath;
      video.load();
      video.play().catch(() => { });
    }
  }

  setInterval(checkTime, 60000); // evaluate every minute

  /** Set blur level (px). */
  function setBlur(px) {
    document.documentElement.style.setProperty('--blur-level', px + 'px');
  }

  /** Set wobble strength (0 = off). */
  function setWobble(intensity) {
    wobbleIntensity = Math.max(0, intensity);
  }


  /** Internal wobble animation loop. */
  function wobbleLoop(time) {
    wobblePhase = time * 0.001; // seconds
    const tx = Math.sin(wobblePhase * 0.7) * wobbleIntensity;
    const ty = Math.cos(wobblePhase * 0.5) * wobbleIntensity * 0.7;
    const sc = 1 + Math.sin(wobblePhase * 0.3) * wobbleIntensity * 0.002;
    video.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(${sc})`;
    animId = requestAnimationFrame(wobbleLoop);
  }

  /** Start the wobble effect. */
  function start() {
    if (!animId) animId = requestAnimationFrame(wobbleLoop);
  }

  /** Stop wobble (optional). */
  function stop() {
    if (animId) { cancelAnimationFrame(animId); animId = null; }
  }

  // Auto-start
  start();

  return { setBlur, setWobble, start, stop };
})();
