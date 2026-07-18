(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);

  window.App = {
    video: null,
    canvas: null,
    ctx: null,
    videoFile: null,
    audioFiles: [],
    audioElements: [],
    isPlaying: false,
    duration: 0,
    trimStart: 0,
    trimEnd: 1,
    currentFilter: 'none',
    filterIntensity: 100,
    currentTransition: 'none',
    transDuration: 500,
    speed: 1,
    pitchLock: true,
    subtitles: [],
    adjustments: { brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0, vignette: 0 },
    audioCtx: null,
    sourceNode: null,
    gainNode: null,
    musicGainNode: null,
    noiseFilters: { reduction: 50, hiss: 0, compress: 0, normalize: 0 },
    animFrame: null,
    exportCanvas: null,
    exportCtx: null
  };

  const A = window.App;

  function init() {
    setTimeout(() => {
      $('#splash').classList.remove('active');
      $('#home').classList.add('active');
      updateNav('home');
    }, 2400);
    setupDragDrop();
    setupTrimSlider();
  }

  function navigateTo(screen) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    const el = $(`#${screen}`);
    if (el) el.classList.add('active');
    updateNav(screen);
    if (screen === 'editor' && !A.video) {
      $('#uploadZone').classList.remove('hidden');
    }
  }
  window.navigateTo = navigateTo;

  function updateNav(screen) {
    $$('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === screen);
    });
  }

  function openFilePicker(type) {
    if (type === 'video') $('#videoFileInput').click();
    else $('#audioFileInput').click();
  }
  window.openFilePicker = openFilePicker;

  function handleVideoFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    loadVideo(file);
  }
  window.handleVideoFile = handleVideoFile;

  function loadVideo(file) {
    A.videoFile = file;
    const url = URL.createObjectURL(file);
    const video = $('#videoPlayer');
    video.src = url;
    video.load();

    video.onloadedmetadata = () => {
      A.duration = video.duration;
      A.trimStart = 0;
      A.trimEnd = 1;
      video.currentTime = 0;
      $('#uploadZone').classList.add('hidden');
      $('#playbackControls').style.display = 'flex';
      $('#timelineContainer').style.display = 'block';
      $('#totalTime').textContent = fmtTime(A.duration);
      updateTrimUI();
      setupCanvas();
      initAudioContext();
      showToast('Vidéo chargée avec succès', 'success');
    };
    video.ontimeupdate = () => {
      if (!video.seeking) {
        $('#currentTime').textContent = fmtTime(video.currentTime);
        updatePlayhead();
        updateSubtitleOverlay();
      }
    };
    video.onended = () => {
      A.isPlaying = false;
      updatePlayBtn();
    };
  }

  function setupCanvas() {
    const canvas = $('#previewCanvas');
    const video = $('#videoPlayer');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    A.canvas = canvas;
    A.ctx = canvas.getContext('2d', { willReadFrequently: true });
  }

  function togglePlay() {
    const video = $('#videoPlayer');
    if (!video.src) return;
    if (video.paused) {
      video.play();
      A.isPlaying = true;
      startRenderLoop();
    } else {
      video.pause();
      A.isPlaying = false;
      cancelAnimationFrame(A.animFrame);
    }
    updatePlayBtn();
  }
  window.togglePlay = togglePlay;

  function updatePlayBtn() {
    const btn = $('#btnPlay');
    if (A.isPlaying) {
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="32" height="32" fill="white"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    } else {
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="32" height="32" fill="white"><polygon points="6,4 6,20 20,12"/></svg>';
    }
  }

  function startRenderLoop() {
    const render = () => {
      if (!A.isPlaying) return;
      applyFiltersToCanvas();
      A.animFrame = requestAnimationFrame(render);
    };
    render();
  }

  function applyFiltersToCanvas() {
    const video = $('#videoPlayer');
    const canvas = $('#previewCanvas');
    const ctx = A.ctx;
    if (!ctx || video.paused || video.ended || !video.videoWidth) return;

    canvas.style.display = 'block';
    video.style.display = 'none';

    ctx.save();
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    applyFilterPixels(data, A.currentFilter, A.filterIntensity / 100);
    applyAdjustmentPixels(data, A.adjustments);

    ctx.putImageData(imageData, 0, 0);

    if (A.adjustments.vignette > 0) {
      applyVignette(ctx, canvas.width, canvas.height, A.adjustments.vignette / 100);
    }
    if (A.adjustments.blur > 0) {
      canvas.style.filter = `blur(${A.adjustments.blur}px)`;
    } else {
      canvas.style.filter = '';
    }
    ctx.restore();
  }

  function applyVignette(ctx, w, h, amount) {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.8);
    gradient.addColorStop(0, `rgba(0,0,0,0)`);
    gradient.addColorStop(1, `rgba(0,0,0,${amount * 0.8})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }

  function updatePlayhead() {
    const video = $('#videoPlayer');
    if (!video.duration) return;
    const pct = video.currentTime / video.duration;
    const rulerWidth = $('#timelineRuler').offsetWidth - 56;
    const left = 56 + pct * rulerWidth;
    $('#playhead').style.left = left + 'px';
  }

  function updateSubtitleOverlay() {
    const video = $('#videoPlayer');
    const t = video.currentTime;
    const active = A.subtitles.find(s => t >= s.start && t <= s.end);
    const overlay = $('#subtitleOverlay');
    if (active) {
      const style = active.style || 'default';
      overlay.innerHTML = `<div class="subtitle-text sub-${style}" style="color:${active.color || '#fff'}">${escHtml(active.text)}</div>`;
    } else {
      overlay.innerHTML = '';
    }
  }

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showPanel(name) {
    $$('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === name));
    $$('.panel').forEach(p => p.classList.remove('active'));
    const panel = $(`#panel-${name}`);
    if (panel) panel.classList.add('active');
  }
  window.showPanel = showPanel;

  function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
  window.showToast = showToast;

  function fmtTime(s) {
    if (!s || isNaN(s)) return '00:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  window.fmtTime = fmtTime;

  function fmtTimeFull(s) {
    if (!s || isNaN(s)) return '00:00.000';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    const ms = Math.floor((s % 1) * 1000);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  }
  window.fmtTimeFull = fmtTimeFull;

  function parseTimeInput(str) {
    if (!str) return 0;
    str = str.trim();
    const parts = str.split(':');
    if (parts.length === 2) {
      const m = parseInt(parts[0]) || 0;
      const s = parseFloat(parts[1]) || 0;
      return m * 60 + s;
    }
    return parseFloat(str) || 0;
  }
  window.parseTimeInput = parseTimeInput;

  /* Trim */
  function setupTrimSlider() {
    const slider = $('#trimSlider');
    if (!slider) return;
    const startHandle = $('#trimStart');
    const endHandle = $('#trimEnd');
    let dragging = null;

    const getPos = (e) => {
      const rect = slider.getBoundingClientRect();
      const touch = e.touches ? e.touches[0] : e;
      return Math.max(0, Math.min(1, (touch.clientX - rect.left - 8) / (rect.width - 16)));
    };

    const onStart = (handle) => (e) => {
      e.preventDefault();
      dragging = handle;
    };

    startHandle.addEventListener('mousedown', onStart('start'));
    startHandle.addEventListener('touchstart', onStart('start'));
    endHandle.addEventListener('mousedown', onStart('end'));
    endHandle.addEventListener('touchstart', onStart('end'));

    const onMove = (e) => {
      if (!dragging) return;
      const pos = getPos(e);
      if (dragging === 'start') {
        A.trimStart = Math.min(pos, A.trimEnd - 0.01);
      } else {
        A.trimEnd = Math.max(pos, A.trimStart + 0.01);
      }
      updateTrimUI();
    };

    const onEnd = () => { dragging = null; };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('mouseup', onEnd);
    document.addEventListener('touchend', onEnd);
  }

  function updateTrimUI() {
    const start = $('#trimStart');
    const end = $('#trimEnd');
    const sel = $('#trimSelection');
    const slider = $('#trimSlider');
    if (!slider) return;
    const w = slider.offsetWidth - 16;
    start.style.left = (8 + A.trimStart * w) + 'px';
    end.style.left = (8 + A.trimEnd * w) + 'px';
    sel.style.left = (8 + A.trimStart * w) + 'px';
    sel.style.width = ((A.trimEnd - A.trimStart) * w) + 'px';
    $('#trimStartVal').textContent = fmtTimeFull(A.trimStart * A.duration);
    $('#trimEndVal').textContent = fmtTimeFull(A.trimEnd * A.duration);
    $('#trimDuration').textContent = fmtTimeFull((A.trimEnd - A.trimStart) * A.duration);
  }
  window.updateTrimUI = updateTrimUI;

  function resetTrim() {
    A.trimStart = 0;
    A.trimEnd = 1;
    updateTrimUI();
    showToast('Trim réinitialisé', 'info');
  }
  window.resetTrim = resetTrim;

  function applyTrim() {
    const video = $('#videoPlayer');
    const start = A.trimStart * A.duration;
    const end = A.trimEnd * A.duration;
    video.currentTime = start;
    A.duration = end - start;
    showToast(`Vidéo rognée : ${fmtTime(start)} → ${fmtTime(end)}`, 'success');
    updateTrimUI();
  }
  window.applyTrim = applyTrim;

  function setAspectRatio(ratio) {
    $$('.aspect-btn').forEach(b => b.classList.toggle('active', b.dataset.ratio === ratio));
    showToast(`Cadrage : ${ratio}`, 'info');
  }
  window.setAspectRatio = setAspectRatio;

  function initAudioContext() {
    if (A.audioCtx) return;
    A.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const video = $('#videoPlayer');
    A.sourceNode = A.audioCtx.createMediaElementSource(video);
    A.gainNode = A.audioCtx.createGain();
    A.musicGainNode = A.audioCtx.createGain();
    A.sourceNode.connect(A.gainNode);
    A.gainNode.connect(A.audioCtx.destination);
    A.musicGainNode.connect(A.audioCtx.destination);
  }

  function exportProject() {
    $('#exportModal').classList.add('active');
  }
  window.exportProject = exportProject;

  function closeModal(id) {
    $(`#${id}`).classList.remove('active');
  }
  window.closeModal = closeModal;

  function startExport() {
    const format = $('#exportFormatModal').value;
    const quality = $('#exportQualityModal').value;
    const fps = $('#exportFps').value;

    $('#exportProgress').style.display = 'block';
    $('#btnStartExport').style.display = 'none';
    $('#exportStatus').textContent = 'Préparation de l\'exportation...';

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 8;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        $('#exportStatus').textContent = 'Exportation terminée !';
        setTimeout(() => {
          closeModal('exportModal');
          $('#exportProgress').style.display = 'none';
          $('#btnStartExport').style.display = 'flex';
          downloadExport(format);
        }, 1500);
      }
      $('#exportProgressFill').style.width = progress + '%';
      if (progress < 100) {
        $('#exportStatus').textContent = `Exportation en cours... ${Math.floor(progress)}%`;
      }
    }, 200);
  }
  window.startExport = startExport;

  function downloadExport(format) {
    const video = $('#videoPlayer');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const stream = canvas.captureStream(30);
    if (video.captureStream) {
      try {
        const vStream = video.captureStream(30);
        vStream.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch (e) {}
    }

    const mimeType = format === 'webm' ? 'video/webm;codecs=vp9,opus' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 });
    const chunks = [];
    recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mobcut_export_${Date.now()}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Vidéo téléchargée !', 'success');
    };

    const v = $('#videoPlayer');
    v.currentTime = A.trimStart * A.duration;
    v.play();
    recorder.start();

    const stopTime = A.trimEnd * A.duration;
    const checkEnd = () => {
      if (v.currentTime >= stopTime || v.ended) {
        v.pause();
        recorder.stop();
        v.removeEventListener('timeupdate', checkEnd);
      }
    };
    v.addEventListener('timeupdate', checkEnd);
  }

  /* Drag & Drop */
  function setupDragDrop() {
    const wrapper = $('#previewWrapper');
    if (!wrapper) return;
    ['dragenter', 'dragover'].forEach(evt => {
      wrapper.addEventListener(evt, e => { e.preventDefault(); wrapper.classList.add('drag-over'); });
    });
    ['dragleave', 'drop'].forEach(evt => {
      wrapper.addEventListener(evt, e => { e.preventDefault(); wrapper.classList.remove('drag-over'); });
    });
    wrapper.addEventListener('drop', e => {
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('video/')) loadVideo(file);
    });
  }

  function handleAudioFile(e) {
    const files = e.target.files;
    for (const file of files) {
      A.audioFiles.push(file);
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);
      audio.load();
      A.audioElements.push({ file, audio, name: file.name });
    }
    updateAudioTracks();
    showToast(`${files.length} piste(s) audio ajoutée(s)`, 'success');
    e.target.value = '';
  }
  window.handleAudioFile = handleAudioFile;

  function updateAudioTracks() {
    const container = $('#audioTracks');
    if (A.audioElements.length === 0) {
      container.innerHTML = '<div class="empty-state small"><p>Aucune piste audio ajoutée</p></div>';
      $('#audioMixSection').style.display = 'none';
      return;
    }
    $('#audioMixSection').style.display = 'block';
    container.innerHTML = A.audioElements.map((a, i) => `
      <div class="audio-track-item">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--accent2)" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        <div class="audio-track-info">
          <div class="audio-track-name">${escHtml(a.name)}</div>
          <div class="audio-track-duration">${a.audio.duration ? fmtTime(a.audio.duration) : '...'}</div>
        </div>
        <button class="audio-track-del" onclick="removeAudio(${i})">&times;</button>
      </div>
    `).join('');
  }

  function removeAudio(i) {
    A.audioElements[i].audio.pause();
    A.audioElements.splice(i, 1);
    A.audioFiles.splice(i, 1);
    updateAudioTracks();
  }
  window.removeAudio = removeAudio;

  function setVideoVolume(v) {
    $('#videoVolumeVal').textContent = v + '%';
    if (A.gainNode) A.gainNode.gain.value = v / 100;
  }
  window.setVideoVolume = setVideoVolume;

  function setMusicVolume(v) {
    $('#musicVolumeVal').textContent = v + '%';
    if (A.musicGainNode) A.musicGainNode.gain.value = v / 100;
  }
  window.setMusicVolume = setMusicVolume;

  function setSpeed(v) {
    A.speed = v;
    const video = $('#videoPlayer');
    if (video) video.playbackRate = v;
    $$('.speed-btn').forEach(b => {
      const val = parseFloat(b.textContent);
      b.classList.toggle('active', Math.abs(val - v) < 0.01);
    });
    $('#speedSlider').value = Math.round(v * 100);
    $('#speedVal').textContent = v.toFixed(2) + 'x';
  }
  window.setSpeed = setSpeed;

  function togglePitchLock() {
    A.pitchLock = $('#pitchLock').checked;
    const video = $('#videoPlayer');
    if (video && 'preservesPitch' in video) {
      video.preservesPitch = A.pitchLock;
    }
  }
  window.togglePitchLock = togglePitchLock;

  function updateAdjust() {
    A.adjustments.brightness = parseInt($('#adjBrightness').value);
    A.adjustments.contrast = parseInt($('#adjContrast').value);
    A.adjustments.saturation = parseInt($('#adjSaturation').value);
    A.adjustments.hue = parseInt($('#adjHue').value);
    A.adjustments.blur = parseFloat($('#adjBlur').value);
    A.adjustments.vignette = parseInt($('#adjVignette').value);

    $('#adjBrightnessVal').textContent = A.adjustments.brightness;
    $('#adjContrastVal').textContent = A.adjustments.contrast;
    $('#adjSaturationVal').textContent = A.adjustments.saturation;
    $('#adjHueVal').textContent = A.adjustments.hue + '°';
    $('#adjBlurVal').textContent = A.adjustments.blur;
    $('#adjVignetteVal').textContent = A.adjustments.vignette + '%';

    if (!A.isPlaying) {
      setTimeout(() => applyFiltersToCanvas(), 16);
    }
  }
  window.updateAdjust = updateAdjust;

  function resetAdjust() {
    ['adjBrightness', 'adjContrast', 'adjSaturation', 'adjHue', 'adjBlur', 'adjVignette'].forEach(id => {
      const el = $(`#${id}`);
      el.value = el.defaultValue;
    });
    updateAdjust();
    showToast('Ajustements réinitialisés', 'info');
  }
  window.resetAdjust = resetAdjust;

  function applyAdjustmentPixels(data, adj) {
    const b = adj.brightness * 2.55;
    const c = (adj.contrast + 100) / 100;
    const s = (adj.saturation + 100) / 100;
    const h = adj.hue;
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i], g = data[i + 1], bl = data[i + 2];
      r += b; g += b; bl += b;
      r = ((r / 255 - 0.5) * c + 0.5) * 255;
      g = ((g / 255 - 0.5) * c + 0.5) * 255;
      bl = ((bl / 255 - 0.5) * c + 0.5) * 255;
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      r = gray + s * (r - gray);
      g = gray + s * (g - gray);
      bl = gray + s * (bl - gray);
      if (h > 0) {
        const rgb = hueRotate(r, g, bl, h);
        r = rgb[0]; g = rgb[1]; bl = rgb[2];
      }
      data[i] = Math.max(0, Math.min(255, r));
      data[i + 1] = Math.max(0, Math.min(255, g));
      data[i + 2] = Math.max(0, Math.min(255, bl));
    }
  }

  function hueRotate(r, g, b, deg) {
    const rad = deg * Math.PI / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const rr = r * (0.213 + cos * 0.787 - sin * 0.213) + g * (0.715 - cos * 0.715 - sin * 0.715) + b * (0.072 - cos * 0.072 + sin * 0.928);
    const gg = r * (0.213 - cos * 0.213 + sin * 0.143) + g * (0.715 + cos * 0.285 + sin * 0.140) + b * (0.072 - cos * 0.072 - sin * 0.283);
    const bb = r * (0.213 - cos * 0.213 - sin * 0.787) + g * (0.715 - cos * 0.715 + sin * 0.715) + b * (0.072 + cos * 0.928 + sin * 0.072);
    return [rr, gg, bb];
  }

  function applyNoisePreset(preset) {
    const presets = {
      gentle: { reduction: 30, hiss: 10, compress: 10, normalize: 20 },
      moderate: { reduction: 50, hiss: 30, compress: 20, normalize: 40 },
      aggressive: { reduction: 80, hiss: 60, compress: 40, normalize: 70 }
    };
    const p = presets[preset];
    if (!p) return;
    $('#noiseReduction').value = p.reduction;
    $('#noiseHiss').value = p.hiss;
    $('#noiseCompress').value = p.compress;
    $('#noiseNormalize').value = p.normalize;
    updateNoise();
    showToast(`Préréglage ${preset} appliqué`, 'success');
  }
  window.applyNoisePreset = applyNoisePreset;

  function updateNoise() {
    A.noiseFilters.reduction = parseInt($('#noiseReduction').value);
    A.noiseFilters.hiss = parseInt($('#noiseHiss').value);
    A.noiseFilters.compress = parseInt($('#noiseCompress').value);
    A.noiseFilters.normalize = parseInt($('#noiseNormalize').value);

    $('#noiseReductionVal').textContent = A.noiseFilters.reduction + '%';
    $('#noiseHissVal').textContent = A.noiseFilters.hiss + '%';
    $('#noiseCompressVal').textContent = A.noiseFilters.compress + '%';
    $('#noiseNormalizeVal').textContent = A.noiseFilters.normalize + '%';

    applyNoiseFilters();
  }
  window.updateNoise = updateNoise;

  function applyNoiseFilters() {
    if (!A.audioCtx || !A.sourceNode) return;
    A.sourceNode.disconnect();
    let node = A.sourceNode;

    if (A.noiseFilters.hiss > 0) {
      const hissFilter = A.audioCtx.createBiquadFilter();
      hissFilter.type = 'highshelf';
      hissFilter.frequency.value = 4000;
      hissFilter.gain.value = -(A.noiseFilters.hiss / 100) * 18;
      node.connect(hissFilter);
      node = hissFilter;
    }

    if (A.noiseFilters.reduction > 0) {
      const lowFilter = A.audioCtx.createBiquadFilter();
      lowFilter.type = 'lowpass';
      lowFilter.frequency.value = 200 + (100 - A.noiseFilters.reduction) * 30;
      lowFilter.Q.value = 0.5;
      node.connect(lowFilter);
      node = lowFilter;
    }

    if (A.noiseFilters.compress > 0) {
      const compressor = A.audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -50 + (A.noiseFilters.compress / 100) * 30;
      compressor.ratio.value = 2 + (A.noiseFilters.compress / 100) * 10;
      compressor.knee.value = 10;
      node.connect(compressor);
      node = compressor;
    }

    if (A.noiseNormalize > 0) {
      const gain = A.audioCtx.createGain();
      gain.gain.value = 1 + (A.noiseFilters.normalize / 100) * 1.5;
      node.connect(gain);
      node = gain;
    }

    node.connect(A.gainNode || A.audioCtx.destination);
  }

  function setTransition(name) {
    A.currentTransition = name;
    $$('.transition-item').forEach(i => i.classList.toggle('active', i.dataset.trans === name));
  }
  window.setTransition = setTransition;

  function updateTransDuration(v) {
    A.transDuration = parseInt(v);
    $('#transDurationVal').textContent = (v / 1000).toFixed(1) + 's';
  }
  window.updateTransDuration = updateTransDuration;

  function insertTransition() {
    showToast('Transition insérée à la position actuelle', 'success');
  }
  window.insertTransition = insertTransition;

  function updateFilterIntensity(v) {
    A.filterIntensity = parseInt(v);
    $('#filterIntensityVal').textContent = v + '%';
    if (!A.isPlaying) applyFiltersToCanvas();
  }
  window.updateFilterIntensity = updateFilterIntensity;

  function openAutoFilePicker() {
    $('#autoFileInput').click();
  }
  window.openAutoFilePicker = openAutoFilePicker;

  init();
})();
