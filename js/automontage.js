(() => {
  const A = window.App;

  let autoClips = [];
  let autoStyle = 'dynamic';
  let autoResultBlob = null;

  function handleAutoFiles(e) {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      if (file.type.startsWith('video/')) {
        const url = URL.createObjectURL(file);
        autoClips.push({ file, url, name: file.name, duration: 0, thumb: null });
      }
    });
    renderAutoClipList();
    if (autoClips.length >= 2) {
      document.querySelector('#autoOptions').style.display = 'block';
    }
  }
  window.handleAutoFiles = handleAutoFiles;

  function renderAutoClipList() {
    const list = document.querySelector('#autoClipList');
    list.innerHTML = autoClips.map((clip, i) => `
      <div class="auto-clip-item" id="autoClip${i}">
        <video src="${clip.url}" muted preload="metadata" onloadedmetadata="autoClipLoaded(${i}, this)"></video>
        <button class="auto-clip-remove" onclick="removeAutoClip(${i})">✕</button>
      </div>
    `).join('');

    autoClips.forEach((clip, i) => {
      const vid = list.querySelector(`#autoClip${i} video`);
      if (vid) {
        vid.onloadeddata = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 90;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(vid, 0, 0, 160, 90);
          clip.thumb = canvas.toDataURL();
        };
      }
    });
  }

  window.autoClipLoaded = (i, vid) => {
    if (autoClips[i]) autoClips[i].duration = vid.duration;
  };

  function removeAutoClip(i) {
    URL.revokeObjectURL(autoClips[i].url);
    autoClips.splice(i, 1);
    renderAutoClipList();
    if (autoClips.length < 2) {
      document.querySelector('#autoOptions').style.display = 'none';
    }
  }
  window.removeAutoClip = removeAutoClip;

  function selectAutoStyle(style) {
    autoStyle = style;
    document.querySelectorAll('.auto-style-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.style === style);
    });
  }
  window.selectAutoStyle = selectAutoStyle;

  async function generateAutoMontage() {
    if (autoClips.length < 2) {
      showToast('Ajoutez au moins 2 vidéos', 'error');
      return;
    }

    const btn = document.querySelector('#btnGenerateAuto');
    btn.disabled = true;
    btn.textContent = 'Génération...';

    document.querySelector('#autoProgress').style.display = 'flex';
    document.querySelector('#autoOptions').style.display = 'none';

    const durationSelect = document.querySelector('#autoDuration').value;
    const addSubtitles = document.querySelector('#autoSubtitles').checked;
    const addFilter = document.querySelector('#autoFilter').checked;

    const targetDuration = durationSelect === 'auto'
      ? autoClips.reduce((s, c) => s + (c.duration || 5), 0) / autoClips.length * Math.min(autoClips.length, 5)
      : parseInt(durationSelect);

    const clipsData = [];
    for (let i = 0; i < autoClips.length; i++) {
      updateProgress((i / autoClips.length) * 30, 'Analyse des clips...');
      const clip = autoClips[i];
      const analysis = await analyzeClip(clip);
      clipsData.push({ ...clip, analysis });
      await delay(100);
    }

    const timeline = buildTimeline(clipsData, targetDuration, autoStyle);
    updateProgress(40, 'Application des transitions...');

    await delay(500);
    updateProgress(55, 'Application des filtres...');

    if (addFilter) {
      applyAutoFilter(autoStyle);
    }
    await delay(500);
    updateProgress(70, 'Génération des sous-titres...');

    if (addSubtitles) {
      generateAutoSubs(timeline, clipsData);
    }
    await delay(500);
    updateProgress(85, 'Rendu final...');

    const resultBlob = await renderAutoMontage(timeline, clipsData, targetDuration);
    autoResultBlob = resultBlob;

    updateProgress(100, 'Montage terminé !');
    await delay(500);

    document.querySelector('#autoProgress').style.display = 'none';
    document.querySelector('#autoResult').style.display = 'block';

    const video = document.querySelector('#autoResultVideo');
    video.src = URL.createObjectURL(resultBlob);

    btn.disabled = false;
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5,3 19,12 5,21"/></svg>
      Générer le Montage
    `;

    showToast('Montage auto généré avec succès !', 'success');
  }
  window.generateAutoMontage = generateAutoMontage;

  async function analyzeClip(clip) {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.src = clip.url;
      video.muted = true;
      video.preload = 'metadata';

      video.onloadeddata = () => {
        video.currentTime = Math.min(1, video.duration * 0.3);
      };

      video.onseeked = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, 320, 180);

        const imageData = ctx.getImageData(0, 0, 320, 180);
        const data = imageData.data;

        let totalBrightness = 0;
        let totalSaturation = 0;
        let motion = 0;
        let prevR = 0, prevG = 0, prevB = 0;

        for (let i = 0; i < data.length; i += 16) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          totalBrightness += (r + g + b) / 3;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          totalSaturation += max === 0 ? 0 : (max - min) / max;
          motion += Math.abs(r - prevR) + Math.abs(g - prevG) + Math.abs(b - prevB);
          prevR = r; prevG = g; prevB = b;
        }

        const pixels = data.length / 4;
        resolve({
          brightness: totalBrightness / pixels,
          saturation: totalSaturation / pixels,
          motion: motion / pixels,
          duration: video.duration
        });
      };

      video.onerror = () => {
        resolve({ brightness: 128, saturation: 0.3, motion: 10, duration: clip.duration || 5 });
      };

      setTimeout(() => resolve({ brightness: 128, saturation: 0.3, motion: 10, duration: clip.duration || 5 }), 3000);
    });
  }

  function buildTimeline(clipsData, targetDuration, style) {
    const timeline = [];
    let currentTime = 0;

    const sortedClips = [...clipsData].sort((a, b) => {
      if (style === 'dynamic') return b.analysis.motion - a.analysis.motion;
      if (style === 'cinematic') return b.analysis.brightness - a.analysis.brightness;
      if (style === 'smooth') return a.analysis.motion - b.analysis.motion;
      return 0;
    });

    const clipCount = Math.min(sortedClips.length, Math.ceil(targetDuration / 3));
    const avgDuration = targetDuration / clipCount;

    for (let i = 0; i < clipCount; i++) {
      const clip = sortedClips[i % sortedClips.length];
      let clipDuration;

      if (style === 'dynamic') {
        clipDuration = 1 + Math.random() * 2;
      } else if (style === 'smooth') {
        clipDuration = avgDuration * 0.8 + Math.random() * avgDuration * 0.4;
      } else if (style === 'cinematic') {
        clipDuration = avgDuration * 0.6 + Math.random() * avgDuration * 0.8;
      } else if (style === 'music') {
        const bpm = 120;
        clipDuration = 60 / bpm * (Math.random() > 0.5 ? 1 : 2);
      } else if (style === 'vlog') {
        clipDuration = 2 + Math.random() * 4;
      } else {
        clipDuration = targetDuration / clipCount;
      }

      const clipStart = Math.random() * Math.max(0, (clip.duration || 5) - clipDuration);

      let transition = 'none';
      if (i > 0) {
        if (style === 'dynamic') {
          transition = ['glitch', 'flash', 'shake', 'zoom', 'spin'][Math.floor(Math.random() * 5)];
        } else if (style === 'smooth') {
          transition = ['dissolve', 'wipe'][Math.floor(Math.random() * 2)];
        } else if (style === 'cinematic') {
          transition = ['dissolve', 'wipe', 'pixelate'][Math.floor(Math.random() * 3)];
        } else if (style === 'music') {
          transition = ['flash', 'glitch', 'zoom'][Math.floor(Math.random() * 3)];
        } else if (style === 'vlog') {
          transition = ['zoom', 'slide-left', 'glitch'][Math.floor(Math.random() * 3)];
        } else {
          transition = ['dissolve'][0];
        }
      }

      timeline.push({
        clip,
        clipStart,
        duration: Math.min(clipDuration, (clip.duration || 5) - clipStart),
        transition,
        transitionDuration: 300 + Math.random() * 400,
        filter: getFilterForStyle(style, clip.analysis),
        speed: style === 'dynamic' ? (0.8 + Math.random() * 0.4) : 1,
        currentTime
      });

      currentTime += clipDuration;
    }

    return timeline;
  }

  function getFilterForStyle(style, analysis) {
    if (style === 'cinematic') return 'cinematic';
    if (style === 'vlog') return 'vibrant';
    if (style === 'smooth') return 'dreamy';
    if (style === 'minimal') return 'none';
    if (analysis.brightness < 80) return 'moody';
    if (analysis.saturation > 0.4) return 'vibrant';
    return 'none';
  }

  async function renderAutoMontage(timeline, clipsData, targetDuration) {
    const offscreen = document.createElement('canvas');
    offscreen.width = 1280;
    offscreen.height = 720;
    const ctx = offscreen.getContext('2d');

    const fps = 30;
    const totalFrames = Math.ceil(targetDuration * fps);

    const stream = offscreen.captureStream(fps);
    const mimeType = 'video/webm;codecs=vp9';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
    const chunks = [];

    recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };

    return new Promise((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType }));
      };

      recorder.start();

      let frame = 0;
      const clipVideos = {};

      const renderNextFrame = () => {
        if (frame >= totalFrames) {
          recorder.stop();
          Object.values(clipVideos).forEach(v => { v.pause(); v.src = ''; });
          return;
        }

        const time = frame / fps;
        const entry = timeline.find(e => time >= e.currentTime && time < e.currentTime + e.duration);

        if (entry) {
          if (!clipVideos[entry.clip.name]) {
            const v = document.createElement('video');
            v.src = entry.clip.url;
            v.muted = true;
            v.preload = 'auto';
            v.playbackRate = entry.speed;
            clipVideos[entry.clip.name] = v;
            v.play().catch(() => {});
          }

          const v = clipVideos[entry.clip.name];
          const clipTime = entry.clipStart + (time - entry.currentTime);

          if (Math.abs(v.currentTime - clipTime) > 0.2) {
            v.currentTime = clipTime;
          }

          ctx.drawImage(v, 0, 0, offscreen.width, offscreen.height);

          const localProgress = (time - entry.currentTime) / entry.duration;
          if (entry.transition !== 'none' && localProgress < 0.15 && timeline.indexOf(entry) > 0) {
            const transProgress = localProgress / 0.15;
            if (window.transitionEffects && window.transitionEffects[entry.transition]) {
              window.transitionEffects[entry.transition](ctx, offscreen.width, offscreen.height, transProgress);
            }
          }
        } else {
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, offscreen.width, offscreen.height);
        }

        frame++;
        if (frame % 30 === 0) {
          const pct = 85 + (frame / totalFrames) * 15;
          updateProgress(pct, `Rendu : ${Math.floor((frame / totalFrames) * 100)}%`);
        }
        requestAnimationFrame(renderNextFrame);
      };

      renderNextFrame();
    });
  }

  function applyAutoFilter(style) {
    const filters = {
      dynamic: 'none',
      smooth: 'dreamy',
      cinematic: 'cinematic',
      music: 'vibrant',
      vlog: 'vibrant',
      minimal: 'none'
    };
    A.currentFilter = filters[style] || 'none';
  }

  function generateAutoSubs(timeline, clipsData) {
    const texts = {
      dynamic: ['🔥 MOMENT ÉPIQUE', '⚡ ENERGY', '💥 IMPACT', '🎯 PERFECT', '🚀 LET\'S GO'],
      smooth: ['✨ Magnifique', '🌊 Tranquille', '🌸 Belle ambiance', '💫 Douceur', '🌿 Zen'],
      cinematic: ['🎬 Scene I', '🎭 Acte II', '🎬 Plan Séquence', '🎥 Clap', '🎞️ Prise'],
      music: ['🎵 Drop', '🎶 Beat', '🥁 Rythme', '🎸 Solo', '🎤 Voix'],
      vlog: ['👋 Salut !', '📍 Location', '😊 Fun', '🎉 C\'est parti', '👍 Top'],
      minimal: ['', '', '', '', '']
    };

    const styleTexts = texts[style] || texts.dynamic;
    A.subtitles = timeline.map((entry, i) => ({
      id: Date.now() + i,
      start: entry.currentTime + entry.duration * 0.2,
      end: entry.currentTime + entry.duration * 0.8,
      text: styleTexts[i % styleTexts.length],
      style: style === 'cinematic' ? 'outline' : style === 'dynamic' ? 'neon' : 'default',
      color: '#ffffff'
    })).filter(s => s.text);

    updateSubtitleList();
    if (typeof updateSubtitleTrack === 'function') updateSubtitleTrack();
  }

  function updateProgress(pct, text) {
    const circle = document.querySelector('#progressCircle');
    const percent = document.querySelector('#progressPercent');
    const status = document.querySelector('#progressText');
    if (circle) {
      const circumference = 339.3;
      circle.style.strokeDashoffset = circumference - (pct / 100) * circumference;
    }
    if (percent) percent.textContent = Math.floor(pct) + '%';
    if (status) status.textContent = text;
  }

  function openInEditor() {
    if (autoResultBlob) {
      const file = new File([autoResultBlob], 'auto_montage.webm', { type: 'video/webm' });
      const url = URL.createObjectURL(file);

      const video = document.querySelector('#videoPlayer');
      video.src = url;
      video.load();

      video.onloadedmetadata = () => {
        A.duration = video.duration;
        A.trimStart = 0;
        A.trimEnd = 1;
        video.currentTime = 0;
        document.querySelector('#uploadZone').classList.add('hidden');
        document.querySelector('#playbackControls').style.display = 'flex';
        document.querySelector('#timelineContainer').style.display = 'block';
        document.querySelector('#totalTime').textContent = fmtTime(A.duration);
        window.navigateTo('editor');
        showToast('Montage ouvert dans l\'éditeur', 'success');
      };
    }
  }
  window.openInEditor = openInEditor;

  function downloadAutoResult() {
    if (autoResultBlob) {
      const url = URL.createObjectURL(autoResultBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mobcut_auto_montage_${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Montage téléchargé !', 'success');
    }
  }
  window.downloadAutoResult = downloadAutoResult;

  function delay(ms) {
    return new Promise(r => setTimeout(r, ms));
  }
})();
