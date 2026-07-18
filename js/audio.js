(() => {
  const A = window.App;

  function createAudioVisualizer(audio, container) {
    if (!A.audioCtx) {
      A.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    const source = A.audioCtx.createMediaElementSource(audio);
    const analyser = A.audioCtx.createAnalyser();
    analyser.fftSize = 256;

    source.connect(analyser);
    if (A.musicGainNode) {
      analyser.connect(A.musicGainNode);
    } else {
      analyser.connect(A.audioCtx.destination);
    }

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 40;
    canvas.style.width = '100%';
    canvas.style.height = '40px';
    canvas.style.borderRadius = '6px';
    canvas.style.marginTop = '8px';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');

    function draw() {
      if (audio.paused) return;
      requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = canvas.width / bufferLength * 2;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height;
        const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
        gradient.addColorStop(0, '#a855f7');
        gradient.addColorStop(1, '#ec4899');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);
        x += barWidth;
      }
    }

    audio.onplay = () => draw();
  }

  function addMusicTrack(file) {
    if (!A.audioCtx) {
      A.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const video = document.querySelector('#videoPlayer');
      if (video) {
        try {
          A.sourceNode = A.audioCtx.createMediaElementSource(video);
          A.gainNode = A.audioCtx.createGain();
          A.musicGainNode = A.audioCtx.createGain();
          A.sourceNode.connect(A.gainNode);
          A.gainNode.connect(A.audioCtx.destination);
          A.musicGainNode.connect(A.audioCtx.destination);
        } catch (e) {}
      }
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';

    const trackEl = document.createElement('div');
    trackEl.className = 'audio-track-item';
    trackEl.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--accent2)" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
      <div class="audio-track-info">
        <div class="audio-track-name">${file.name}</div>
        <div class="audio-track-duration">Chargement...</div>
      </div>
      <button class="audio-track-del" onclick="this.parentElement.remove()">✕</button>
    `;

    const container = document.querySelector('#audioTracks');
    container.appendChild(trackEl);

    audio.onloadedmetadata = () => {
      trackEl.querySelector('.audio-track-duration').textContent = window.App ? fmtTime(audio.duration) : '--:--';
      createAudioVisualizer(audio, trackEl);
    };

    audio.play().catch(() => {});
    A.audioElements.push({ file, audio, name: file.name });
  }

  function applyAudioFadeIn(audio, duration) {
    if (!A.audioCtx) return;
    const source = A.audioCtx.createMediaElementSource(audio);
    const gain = A.audioCtx.createGain();
    gain.gain.setValueAtTime(0, A.audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(1, A.audioCtx.currentTime + duration);
    source.connect(gain);
    gain.connect(A.audioCtx.destination);
  }

  function applyAudioFadeOut(audio, duration) {
    if (!A.audioCtx) return;
    const source = A.audioCtx.createMediaElementSource(audio);
    const gain = A.audioCtx.createGain();
    gain.gain.setValueAtTime(1, A.audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0, A.audioCtx.currentTime + duration);
    source.connect(gain);
    gain.connect(A.audioCtx.destination);
  }

  function crossfadeAudio(audio1, audio2, duration) {
    if (!A.audioCtx) return;
    applyAudioFadeOut(audio1, duration);
    applyAudioFadeIn(audio2, duration);
  }

  function applyEqualizer(audio, presets) {
    if (!A.audioCtx) return;
    const source = A.audioCtx.createMediaElementSource(audio);
    let lastNode = source;

    const eqBands = [
      { freq: 60, type: 'lowshelf' },
      { freq: 170, type: 'peaking' },
      { freq: 350, type: 'peaking' },
      { freq: 1000, type: 'peaking' },
      { freq: 3500, type: 'peaking' },
      { freq: 10000, type: 'highshelf' }
    ];

    eqBands.forEach((band, i) => {
      const filter = A.audioCtx.createBiquadFilter();
      filter.type = band.type;
      filter.frequency.value = band.freq;
      filter.gain.value = presets[i] || 0;
      filter.Q.value = 1;
      lastNode.connect(filter);
      lastNode = filter;
    });

    lastNode.connect(A.audioCtx.destination);
  }

  window.addMusicTrack = addMusicTrack;
  window.applyAudioFadeIn = applyAudioFadeIn;
  window.applyAudioFadeOut = applyAudioFadeOut;
  window.crossfadeAudio = crossfadeAudio;
  window.applyEqualizer = applyEqualizer;
})();
