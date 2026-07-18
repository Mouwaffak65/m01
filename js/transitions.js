(() => {
  const transitionEffects = {
    glitch: (ctx, w, h, progress) => {
      const sliceCount = 12;
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      for (let i = 0; i < sliceCount; i++) {
        const y = Math.floor((h / sliceCount) * i);
        const sliceH = Math.floor(h / sliceCount);
        const offset = Math.sin(progress * Math.PI * 4 + i) * 40 * (1 - Math.abs(progress - 0.5) * 2);
        for (let row = 0; row < sliceH; row++) {
          for (let col = 0; col < w; col++) {
            const srcX = Math.max(0, Math.min(w - 1, col + offset));
            const srcIdx = ((y + row) * w + Math.floor(srcX)) * 4;
            const dstIdx = ((y + row) * w + col) * 4;
            data[dstIdx] = data[srcIdx];
            data[dstIdx + 1] = data[srcIdx + 1];
            data[dstIdx + 2] = data[srcIdx + 2];
          }
        }
      }
      ctx.putImageData(imageData, 0, 0);
      if (Math.random() > 0.5) {
        ctx.fillStyle = `rgba(168,85,247,${Math.random() * 0.15})`;
        ctx.fillRect(0, Math.random() * h, w, Math.random() * 30 + 5);
      }
    },
    zoom: (ctx, w, h, progress) => {
      const scale = 1 + progress * 0.8;
      const alpha = progress < 0.5 ? 1 : 2 - progress * 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(w / 2, h / 2);
      ctx.scale(scale, scale);
      ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.restore();
    },
    spin: (ctx, w, h, progress) => {
      const angle = progress * Math.PI * 2;
      const alpha = progress < 0.1 ? progress * 10 : progress > 0.9 ? (1 - progress) * 10 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angle);
      ctx.translate(-w / 2, -h / 2);
      const scale = 1 + Math.sin(progress * Math.PI) * 0.1;
      ctx.scale(scale, scale);
      ctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.restore();
    },
    'slide-left': (ctx, w, h, progress) => {
      const offset = progress * w;
      ctx.save();
      ctx.translate(-offset, 0);
      ctx.globalAlpha = 1;
      ctx.restore();
      ctx.fillStyle = `rgba(168,85,247,${Math.abs(Math.sin(progress * Math.PI)) * 0.3})`;
      ctx.fillRect(w - offset - 4, 0, 8, h);
    },
    flash: (ctx, w, h, progress) => {
      const flash = Math.abs(Math.sin(progress * Math.PI * 3));
      ctx.fillStyle = `rgba(255,255,255,${flash * 0.9})`;
      ctx.fillRect(0, 0, w, h);
    },
    shake: (ctx, w, h, progress) => {
      const intensity = Math.sin(progress * Math.PI) * 15;
      const ox = (Math.random() - 0.5) * intensity * 2;
      const oy = (Math.random() - 0.5) * intensity * 2;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.drawImage(ctx.canvas, 0, 0, w, h);
      ctx.restore();
    },
    pixelate: (ctx, w, h, progress) => {
      const pixelSize = Math.floor(2 + Math.sin(progress * Math.PI) * 30);
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      const sw = Math.max(1, Math.floor(w / pixelSize));
      const sh = Math.max(1, Math.floor(h / pixelSize));
      tempCanvas.width = sw;
      tempCanvas.height = sh;
      tempCtx.drawImage(ctx.canvas, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tempCanvas, 0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
    },
    wipe: (ctx, w, h, progress) => {
      const wipePos = progress * w;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, wipePos, h);
      ctx.clip();
      ctx.fillStyle = `rgba(168,85,247,0.8)`;
      ctx.fillRect(wipePos - 20, 0, 20, h);
      ctx.restore();
    },
    dissolve: (ctx, w, h, progress) => {
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      const threshold = progress * 255;
      for (let i = 0; i < data.length; i += 4) {
        const noise = Math.random() * 255;
        if (noise < threshold) {
          data[i] = Math.min(255, data[i] * 0.5 + 128);
          data[i + 1] = Math.min(255, data[i + 1] * 0.5 + 128);
          data[i + 2] = Math.min(255, data[i + 2] * 0.5 + 128);
        }
      }
      ctx.putImageData(imageData, 0, 0);
    }
  };

  function playTransition(ctx, w, h, type, duration, callback) {
    if (type === 'none') { callback && callback(); return; }
    const effect = transitionEffects[type];
    if (!effect) { callback && callback(); return; }

    const startTime = performance.now();
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);

      ctx.clearRect(0, 0, w, h);
      effect(ctx, w, h, progress);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        callback && callback();
      }
    };
    requestAnimationFrame(animate);
  }

  window.playTransition = playTransition;
  window.transitionEffects = transitionEffects;
})();
