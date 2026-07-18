(() => {
  const A = window.App;

  const filterDefs = {
    none: (d, i) => {},
    cinematic: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = d[p] * 0.9 + 15;
        d[p + 1] = d[p + 1] * 0.85;
        d[p + 2] = d[p + 2] * 0.7 + 10;
        const luma = d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114;
        if (luma < 60) { d[p] *= 0.95; d[p + 1] *= 0.95; d[p + 2] *= 1.05; }
      }
    },
    vintage: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = d[p] * 1.1 + 20;
        d[p + 1] = d[p + 1] * 0.95 + 10;
        d[p + 2] = d[p + 2] * 0.7;
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = d[p] * 0.7 + avg * 0.3;
        d[p + 1] = d[p + 1] * 0.65 + avg * 0.35;
        d[p + 2] = d[p + 2] * 0.5 + avg * 0.5;
      }
    },
    moody: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = d[p] * 0.75 + 5;
        d[p + 1] = d[p + 1] * 0.8 + 10;
        d[p + 2] = d[p + 2] * 1.1 + 15;
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = d[p] * 0.8 + avg * 0.2;
        d[p + 1] = d[p + 1] * 0.8 + avg * 0.2;
        d[p + 2] = d[p + 2] * 0.8 + avg * 0.2;
      }
    },
    vibrant: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = Math.min(255, avg + (d[p] - avg) * 1.6 + 5);
        d[p + 1] = Math.min(255, avg + (d[p + 1] - avg) * 1.6 + 5);
        d[p + 2] = Math.min(255, avg + (d[p + 2] - avg) * 1.6 + 5);
        d[p] = Math.min(255, d[p] * 1.05);
        d[p + 1] = Math.min(255, d[p + 1] * 1.05);
        d[p + 2] = Math.min(255, d[p + 2] * 1.05);
      }
    },
    noir: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const luma = d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114;
        const v = luma * 1.1;
        d[p] = d[p + 1] = d[p + 2] = Math.min(255, v);
      }
    },
    warm: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = Math.min(255, d[p] * 1.15 + 15);
        d[p + 1] = Math.min(255, d[p + 1] * 1.05 + 5);
        d[p + 2] = d[p + 2] * 0.8;
      }
    },
    cool: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = d[p] * 0.85;
        d[p + 1] = Math.min(255, d[p + 1] * 1.0 + 8);
        d[p + 2] = Math.min(255, d[p + 2] * 1.2 + 15);
      }
    },
    dreamy: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = Math.min(255, d[p] * 0.7 + avg * 0.3 + 20);
        d[p + 1] = Math.min(255, d[p + 1] * 0.7 + avg * 0.3 + 15);
        d[p + 2] = Math.min(255, d[p + 2] * 0.7 + avg * 0.3 + 25);
        const brightness = (d[p] + d[p + 1] + d[p + 2]) / 3;
        if (brightness > 180) {
          d[p] = Math.min(255, d[p] + 15);
          d[p + 1] = Math.min(255, d[p + 1] + 10);
          d[p + 2] = Math.min(255, d[p + 2] + 20);
        }
      }
    },
    neon: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        const sat = 1.8;
        d[p] = Math.min(255, avg + (d[p] - avg) * sat + 10);
        d[p + 1] = Math.min(255, avg + (d[p + 1] - avg) * sat);
        d[p + 2] = Math.min(255, avg + (d[p + 2] - avg) * sat + 15);
        if (avg > 200) {
          d[p] = Math.min(255, d[p] + 30);
          d[p + 2] = Math.min(255, d[p + 2] + 40);
        }
        if (avg < 50) {
          d[p + 1] = Math.min(255, d[p + 1] + 15);
          d[p + 2] = Math.min(255, d[p + 2] + 30);
        }
      }
    },
    pastel: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = Math.min(255, d[p] * 0.5 + avg * 0.5 + 40);
        d[p + 1] = Math.min(255, d[p + 1] * 0.5 + avg * 0.5 + 35);
        d[p + 2] = Math.min(255, d[p + 2] * 0.5 + avg * 0.5 + 45);
      }
    },
    retro: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = Math.min(255, d[p] * 1.1 + 10);
        d[p + 1] = d[p + 1] * 0.9;
        d[p + 2] = d[p + 2] * 0.75;
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = d[p] * 0.6 + avg * 0.4;
        d[p + 1] = d[p + 1] * 0.6 + avg * 0.4;
        d[p + 2] = d[p + 2] * 0.6 + avg * 0.4;
      }
    },
    golden: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        d[p] = Math.min(255, d[p] * 1.2 + 20);
        d[p + 1] = Math.min(255, d[p + 1] * 1.05 + 10);
        d[p + 2] = d[p + 2] * 0.75;
        const brightness = (d[p] + d[p + 1] + d[p + 2]) / 3;
        if (brightness > 150) {
          d[p] = Math.min(255, d[p] + 15);
          d[p + 1] = Math.min(255, d[p + 1] + 8);
        }
      }
    },
    teal: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const luma = d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114;
        if (luma > 128) {
          d[p] = Math.min(255, d[p] * 1.1 + 15);
          d[p + 1] = Math.min(255, d[p + 1] * 0.95 + 5);
          d[p + 2] = d[p + 2] * 0.8;
        } else {
          d[p] = d[p] * 0.85;
          d[p + 1] = Math.min(255, d[p + 1] * 1.1 + 10);
          d[p + 2] = Math.min(255, d[p + 2] * 1.15 + 15);
        }
      }
    },
    faded: (d, i) => {
      for (let p = 0; p < d.length; p += 4) {
        const avg = (d[p] + d[p + 1] + d[p + 2]) / 3;
        d[p] = d[p] * 0.4 + avg * 0.3 + 50;
        d[p + 1] = d[p + 1] * 0.4 + avg * 0.3 + 50;
        d[p + 2] = d[p + 2] * 0.4 + avg * 0.3 + 50;
      }
    }
  };

  function applyFilter(name) {
    A.currentFilter = name;
    $$('.filter-item').forEach(f => f.classList.toggle('active', f.dataset.filter === name));
    if (!A.isPlaying && A.ctx) {
      setTimeout(() => window.App && applyFiltersToCanvas(), 16);
    }
  }
  window.applyFilter = applyFilter;

  function applyFilterPixels(data, name, intensity) {
    if (name === 'none' || intensity === 0) return;
    const fn = filterDefs[name];
    if (!fn) return;

    if (intensity < 1) {
      const copy = new Uint8ClampedArray(data);
      fn(data, 0);
      for (let i = 0; i < data.length; i += 4) {
        data[i] = copy[i] + (data[i] - copy[i]) * intensity;
        data[i + 1] = copy[i + 1] + (data[i + 1] - copy[i + 1]) * intensity;
        data[i + 2] = copy[i + 2] + (data[i + 2] - copy[i + 2]) * intensity;
      }
    } else {
      fn(data, 0);
    }
  }

  function applyFiltersToCanvas() {
    const video = document.querySelector('#videoPlayer');
    const canvas = document.querySelector('#previewCanvas');
    const ctx = A.ctx;
    if (!ctx || !video || !video.videoWidth) return;

    canvas.style.display = 'block';
    video.style.display = 'none';

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyFilterPixels(imageData.data, A.currentFilter, A.filterIntensity / 100);
    applyAdjustmentPixels(imageData.data, A.adjustments);
    ctx.putImageData(imageData, 0, 0);

    if (A.adjustments.vignette > 0) {
      const gradient = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.width * 0.3,
        canvas.width / 2, canvas.height / 2, canvas.width * 0.8
      );
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, `rgba(0,0,0,${A.adjustments.vignette / 100 * 0.8})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (A.adjustments.blur > 0) {
      canvas.style.filter = `blur(${A.adjustments.blur}px)`;
    } else {
      canvas.style.filter = '';
    }
  }

  function applyAdjustmentPixels(data, adj) {
    const b = adj.brightness * 2.55;
    const c = (adj.contrast + 100) / 100;
    const s = (adj.saturation + 100) / 100;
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
      data[i] = Math.max(0, Math.min(255, r));
      data[i + 1] = Math.max(0, Math.min(255, g));
      data[i + 2] = Math.max(0, Math.min(255, bl));
    }
  }

  window.applyFilterPixels = applyFilterPixels;
  window.applyAdjustmentPixels = applyAdjustmentPixels;
})();
