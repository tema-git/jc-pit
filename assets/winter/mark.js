(() => {
  'use strict';

  const mark = document.querySelector('.choice-mark');
  if (!mark || !mark.dataset.snowcaps) return;
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce), (forced-colors: active)');
  const duration = 30000;
  const caps = new Image();
  caps.onload = prepare;
  caps.src = mark.dataset.snowcaps;

  function prepare() {
    // One scan of the same artwork as the static logo. A column can intersect
    // several strokes, each with its own bottom edge for the snow to rest on.
    const sheet = document.createElement('canvas');
    const width = sheet.width = 1120;
    const height = sheet.height = Math.round(width * caps.naturalHeight / caps.naturalWidth);
    const ctx = sheet.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(caps, 0, 0, width, height);
    const image = ctx.getImageData(0, 0, width, height);
    const source = image.data.slice();
    const index = (x, y) => (y * width + x) * 4 + 3;
    const columns = [];
    for (let x = 0; x < width; x++) {
      let y = 0;
      while (y < height) {
        while (y < height && !source[index(x, y)]) y++;
        const top = y;
        while (y < height && source[index(x, y)]) y++;
        if (y > top) columns.push({ x, top, bottom: y, variation: .32 * Math.sin(x / 23) + .16 * Math.sin(x / 7) });
      }
    }
    if (!columns.length) return;

    const button = document.createElement('button');
    button.className = 'snow-trigger';
    button.type = 'button';
    button.setAttribute('aria-label', 'Стряхнуть снег с логотипа Jerusalem Chinaski');
    sheet.setAttribute('aria-hidden', 'true');
    mark.append(button);

    let start = -duration;
    let timer = 0;
    let stopSpray;
    const progress = () => Math.min(1, (performance.now() - start) / duration);

    function grow() {
      clearTimeout(timer);
      const p = progress();
      if (p >= 1) {
        sheet.remove();
        mark.classList.remove('is-gathering');
        return;
      }
      if (document.hidden) return;
      for (const { x, top, bottom, variation } of columns) {
        const level = .08 + .92 * (p + variation * p * (1 - p));
        const surface = bottom - (bottom - top) * level;
        for (let y = top; y < bottom; y++) {
          const i = index(x, y);
          image.data[i] = source[i] * Math.min(1, Math.max(0, y + 1 - surface));
        }
      }
      ctx.putImageData(image, 0, 0);
      timer = setTimeout(grow, Math.min(quiet.matches ? 1000 : 150, duration * (1 - p)));
    }

    button.addEventListener('click', event => {
      const available = progress();
      start = performance.now();
      stopSpray?.();
      if (!quiet.matches && !navigator.connection?.saveData) {
        const box = button.getBoundingClientRect();
        const origin = event.detail ? event.clientX - box.left : box.width / 2;
        stopSpray = scatter(box, origin, available);
      }
      grow();
      button.append(sheet);
      mark.classList.add('is-gathering');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopSpray?.();
      if (sheet.isConnected) grow();
    });
    quiet.addEventListener('change', () => { if (quiet.matches) stopSpray?.(); });

    function scatter(box, origin, available) {
      const spray = document.createElement('canvas');
      const brush = spray.getContext('2d');
      if (!brush) return;
      const scale = Math.min(devicePixelRatio || 1, 2);
      const pad = 120;
      const above = Math.max(0, Math.min(30, box.top - document.querySelector('.header').getBoundingClientRect().bottom));
      const w = box.width + 2 * pad;
      const h = box.height + above + 165;
      spray.className = 'snow-spray';
      spray.setAttribute('aria-hidden', 'true');
      spray.width = Math.ceil(w * scale);
      spray.height = Math.ceil(h * scale);
      spray.style.cssText = `left:${-pad}px;top:${button.offsetTop - above}px;width:${w}px;height:${h}px`;
      brush.scale(scale, scale);
      mark.append(spray);

      const count = 10 + Math.round(box.width * .28 * Math.sqrt(available));
      const grains = Array.from({ length: count }, (_, i) => {
        const ridge = columns[Math.floor((i + Math.random()) * columns.length / count)];
        const x = ridge.x / width * box.width;
        const y = (ridge.bottom - Math.random() * available * (ridge.bottom - ridge.top)) / height * box.height;
        const size = Math.random();
        return {
          x: pad + x, y: above + y,
          vx: (x - origin) / box.width * 98 + (Math.random() - .5) * 136,
          vy: -22 - Math.random() * 122, gravity: 235 + 140 * size,
          radius: .9 + size ** 3 * 2.5 * available, spin: Math.random() * 10 - 5,
          alpha: .55 + Math.random() * .43,
        };
      });
      let frame;
      function stop() {
        cancelAnimationFrame(frame);
        spray.remove();
        window.removeEventListener('scroll', stop);
        window.removeEventListener('resize', stop);
        stopSpray = null;
      }
      function draw(now) {
        const t = Math.max(0, (now - start) / 1000);
        brush.clearRect(0, 0, w, h);
        brush.fillStyle = '#edf5ff';
        let airborne = false;
        for (const g of grains) {
          const y = g.y + t * (g.vy + g.gravity * t);
          if (y > h + g.radius) continue;
          airborne = true;
          const x = g.x + g.vx * t / (1 + t * .85);
          brush.globalAlpha = g.alpha;
          brush.beginPath();
          brush.ellipse(x, y, g.radius, g.radius * .76, t * g.spin, 0, Math.PI * 2);
          brush.fill();
        }
        if (airborne) frame = requestAnimationFrame(draw);
        else stop();
      }
      window.addEventListener('scroll', stop, { passive: true });
      window.addEventListener('resize', stop);
      draw(start);
      return stop;
    }
  }
})();
