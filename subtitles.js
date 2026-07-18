(() => {
  const A = window.App;

  function generateAutoSubtitles() {
    const video = document.querySelector('#videoPlayer');
    if (!video || !video.src) {
      showToast('Chargez une vidéo d\'abord', 'error');
      return;
    }

    showToast('Génération des sous-titres en cours...', 'info');

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      generateWithSpeechAPI(video);
    } else {
      generatePlaceholderSubtitles(video);
    }
  }
  window.generateAutoSubtitles = generateAutoSubtitles;

  function generateWithSpeechAPI(video) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'fr-FR';
    recognition.continuous = true;
    recognition.interimResults = false;

    let tempSubs = [];
    const startTime = video.currentTime;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const text = event.results[i][0].transcript.trim();
          if (text) {
            const now = video.currentTime;
            const duration = Math.max(1, text.length * 0.08);
            tempSubs.push({
              id: Date.now() + Math.random(),
              start: Math.max(0, now - duration),
              end: now,
              text: text,
              style: 'default',
              color: '#ffffff'
            });
          }
        }
      }
    };

    recognition.onend = () => {
      A.subtitles = [...A.subtitles, ...tempSubs];
      A.subtitles.sort((a, b) => a.start - b.start);
      updateSubtitleList();
      updateSubtitleTrack();
      showToast(`${tempSubs.length} sous-titres générés !`, 'success');
    };

    recognition.onerror = (e) => {
      console.warn('Speech recognition error:', e.error);
      generatePlaceholderSubtitles(video);
    };

    try {
      recognition.start();
      video.play();

      const stopRecognition = () => {
        recognition.stop();
        video.pause();
        video.removeEventListener('ended', stopRecognition);
      };
      video.addEventListener('ended', stopRecognition);

      setTimeout(() => {
        try { recognition.stop(); } catch (e) {}
      }, Math.min(video.duration * 1000, 120000));

    } catch (e) {
      generatePlaceholderSubtitles(video);
    }
  }

  function generatePlaceholderSubtitles(video) {
    const duration = video.duration || 60;
    const words = [
      "Bienvenue sur Mobcut",
      "L'application de montage vidéo professionnelle",
      "Créez des vidéos incroyables",
      "Avec des filtres esthétiques magnifiques",
      "Des transitions énergiques et dynamiques",
      "Générez des sous-titres automatiquement",
      "Ajoutez de la musique à vos projets",
      "Contrôlez la vitesse de lecture",
      "Réduisez le bruit de fond facilement",
      "Exportez en haute qualité",
      "Partagez vos créations avec le monde",
      "Mobcut, votre outil de montage préféré"
    ];

    const segmentDuration = duration / words.length;
    const subs = words.map((text, i) => ({
      id: Date.now() + i,
      start: i * segmentDuration,
      end: (i + 1) * segmentDuration - 0.2,
      text,
      style: 'default',
      color: '#ffffff'
    }));

    A.subtitles = subs;
    updateSubtitleList();
    updateSubtitleTrack();
    showToast(`${subs.length} sous-titres générés (démo)`, 'success');
  }

  function addSubtitle() {
    const startStr = document.querySelector('#subStartTime').value;
    const endStr = document.querySelector('#subEndTime').value;
    const text = document.querySelector('#subText').value.trim();
    const style = document.querySelector('#subStyle').value;
    const color = document.querySelector('#subColor').value;

    if (!text) {
      showToast('Entrez un texte pour le sous-titre', 'error');
      return;
    }

    const start = parseTimeInput(startStr);
    const end = endStr ? parseTimeInput(endStr) : start + 3;

    if (end <= start) {
      showToast('La fin doit être après le début', 'error');
      return;
    }

    A.subtitles.push({
      id: Date.now(),
      start, end, text, style, color
    });
    A.subtitles.sort((a, b) => a.start - b.start);

    document.querySelector('#subStartTime').value = '';
    document.querySelector('#subEndTime').value = '';
    document.querySelector('#subText').value = '';

    updateSubtitleList();
    updateSubtitleTrack();
    showToast('Sous-titre ajouté', 'success');
  }
  window.addSubtitle = addSubtitle;

  function removeSubtitle(id) {
    A.subtitles = A.subtitles.filter(s => s.id !== id);
    updateSubtitleList();
    updateSubtitleTrack();
  }
  window.removeSubtitle = removeSubtitle;

  function editSubtitle(id) {
    const sub = A.subtitles.find(s => s.id === id);
    if (!sub) return;
    document.querySelector('#subStartTime').value = fmtTimeFull(sub.start);
    document.querySelector('#subEndTime').value = fmtTimeFull(sub.end);
    document.querySelector('#subText').value = sub.text;
    document.querySelector('#subStyle').value = sub.style || 'default';
    document.querySelector('#subColor').value = sub.color || '#ffffff';
    A.subtitles = A.subtitles.filter(s => s.id !== id);
    updateSubtitleList();
    updateSubtitleTrack();
  }
  window.editSubtitle = editSubtitle;

  function updateSubtitleList() {
    const list = document.querySelector('#subtitleList');
    if (!list) return;

    if (A.subtitles.length === 0) {
      list.innerHTML = '<div class="empty-state small"><p>Aucun sous-titre. Générez ou ajoutez-en manuellement.</p></div>';
      return;
    }

    list.innerHTML = A.subtitles.map(s => `
      <div class="subtitle-item">
        <span class="sub-item-time">${fmtTimeFull(s.start)}</span>
        <span class="sub-item-text">${escHtml(s.text)}</span>
        <button class="sub-item-del" onclick="editSubtitle(${s.id})" title="Modifier" style="background:rgba(168,85,247,.15);color:var(--accent)">&#9998;</button>
        <button class="sub-item-del" onclick="removeSubtitle(${s.id})" title="Supprimer">&times;</button>
      </div>
    `).join('');
  }

  function updateSubtitleTrack() {
    const track = document.querySelector('#trackSubContent');
    if (!track) return;
    const duration = A.duration || 60;
    track.innerHTML = A.subtitles.map(s => {
      const left = (s.start / duration) * 100;
      const width = ((s.end - s.start) / duration) * 100;
      return `<div class="clip-block clip-sub" style="left:${left}%;width:${width}%" onclick="seekTo(${s.start})">${escHtml(s.text.substring(0, 20))}</div>`;
    }).join('');
  }

  function exportSubtitles(format) {
    if (A.subtitles.length === 0) {
      showToast('Aucun sous-titre à exporter', 'error');
      return;
    }

    let content = '';
    if (format === 'srt') {
      A.subtitles.forEach((s, i) => {
        content += `${i + 1}\n`;
        content += `${fmtSrtTime(s.start)} --> ${fmtSrtTime(s.end)}\n`;
        content += `${s.text}\n\n`;
      });
    } else {
      content = 'WEBVTT\n\n';
      A.subtitles.forEach(s => {
        content += `${fmtVttTime(s.start)} --> ${fmtVttTime(s.end)}\n`;
        content += `${s.text}\n\n`;
      });
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mobcut_sous-titres.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Sous-titres exportés en ${format.toUpperCase()}`, 'success');
  }
  window.exportSubtitles = exportSubtitles;

  function fmtSrtTime(s) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    const ms = Math.floor((s % 1) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }

  function fmtVttTime(s) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    const ms = Math.floor((s % 1) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  }

  function seekTo(time) {
    const video = document.querySelector('#videoPlayer');
    if (video) video.currentTime = time;
  }
  window.seekTo = seekTo;

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
})();
