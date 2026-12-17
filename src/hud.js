export function createHUD({ onStart, onRestart, onToggleMute }) {
  const hudEl = document.getElementById('hud');
  const screenStart = document.getElementById('screen-start');
  const screenWin = document.getElementById('screen-win');
  const screenLose = document.getElementById('screen-lose');

  const elCheckpoints = document.getElementById('hud-checkpoints');
  const elTimer = document.getElementById('hud-timer');
  const timerCard = elTimer.closest('.hud-timer-card');
  const elSpeed = document.getElementById('hud-speed');
  const elAltitude = document.getElementById('hud-altitude');
  const barSpeed = document.getElementById('bar-speed');
  const barAltitude = document.getElementById('bar-altitude');
  const boostBadge = document.getElementById('boost-indicator');

  const winSummary = document.getElementById('win-summary');
  const loseTitle = document.getElementById('lose-title');
  const loseReason = document.getElementById('lose-reason');
  const btnMute = document.getElementById('btn-mute');

  document.getElementById('btn-start').addEventListener('click', onStart);
  document.getElementById('btn-restart-win').addEventListener('click', onRestart);
  document.getElementById('btn-restart-lose').addEventListener('click', onRestart);
  btnMute.addEventListener('click', () => {
    const muted = onToggleMute();
    btnMute.textContent = muted ? '🔇 Muted' : '🔊 Sound On';
  });

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  return {
    showPlaying() {
      screenStart.classList.add('hidden');
      screenWin.classList.add('hidden');
      screenLose.classList.add('hidden');
      hudEl.classList.remove('hidden');
    },
    showWin(timeLeft, totalCheckpoints) {
      hudEl.classList.add('hidden');
      winSummary.textContent = `You cleared all ${totalCheckpoints} checkpoints with ${timeLeft.toFixed(1)}s remaining!`;
      screenWin.classList.remove('hidden');
    },
    showLose(title, reason) {
      hudEl.classList.add('hidden');
      loseTitle.textContent = title;
      loseReason.textContent = reason;
      screenLose.classList.remove('hidden');
    },
    update({ speed, maxSpeed, altitude, timeLeft, completed, total, isBoosting }) {
      const knots = Math.round(speed * 3.2);
      elSpeed.textContent = knots;
      barSpeed.style.width = `${Math.min(100, (speed / maxSpeed) * 100)}%`;

      const altMeters = Math.max(0, Math.round(altitude));
      elAltitude.textContent = altMeters;
      barAltitude.style.width = `${Math.min(100, (altMeters / 220) * 100)}%`;

      elCheckpoints.textContent = `${completed} / ${total}`;
      elTimer.textContent = formatTime(timeLeft);
      timerCard.classList.toggle('warning', timeLeft <= 15);
      boostBadge.classList.toggle('hidden', !isBoosting);
    },
  };
}
