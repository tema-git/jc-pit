(() => {
  'use strict';

  const intro = document.querySelector('.choice-intro');
  if ((!intro && !document.querySelector('.page-hero')) || !('ResizeObserver' in window)) return;

  // Hang the lamps on the same parabolas as the wire, in CSS pixels.
  function addLights(parent) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('winter-lights');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    parent.append(svg);
    const resize = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (!width) return;
      const compact = width <= 700 || matchMedia('(max-height: 500px)').matches;
      const spans = Math.max(2, Math.round(width / 430));
      const spacing = compact ? 29 : 43;
      const count = Math.round(width / spacing);
      const length = width / spans;
      const point = i => [length * i, [6, 12, 5, 9][i % 4]];
      let wire = 'M0 6';
      let lamps = '';
      let lamp = 0;
      for (let i = 0; i < spans; i++) {
        const [x, y] = point(i);
        const [endX, endY] = point(i + 1);
        const sag = (compact ? 19 : 32) * [1, .79, .94, .86][i % 4];
        wire += ` Q${x + length / 2} ${(y + endY) / 2 + 2 * sag} ${endX} ${endY}`;
        const total = Math.round((i + 1) * count / spans) - lamp;
        for (let j = 0; j < total; j++, lamp++) {
          const t = (j + .5) / total;
          const top = y + (endY - y) * t + 4 * sag * t * (1 - t);
          const drop = [5, 9, 4, 6, 11, 5, 8][lamp % 7];
          const tilt = [9, -6, 2, -12, 5][lamp % 5];
          const phase = (-(lamp * 2.37 % 7)).toFixed(2);
          const glow = lamp % 3 === 0 ? 'pearl' : 'silver';
          lamps += `<g transform="translate(${(x + t * length).toFixed(1)} ${top.toFixed(1)}) rotate(${tilt})">
            <path d="M0 0v${drop}" stroke="#83898d" stroke-width=".8"/>
            <g transform="translate(0 ${drop})">
              <rect x="-1.75" y="-2.5" width="3.5" height="3.5" rx=".8" fill="#a7adb2"/>
              <g class="bulb" style="animation-delay:${phase}s;animation-duration:${4.8 + lamp % 4}s">
                <ellipse cy="5" rx="${compact ? 27 : 34}" ry="20" opacity=".21" fill="url(#winter-${glow})"/>
                <circle cy="4" r="16" fill="url(#winter-${glow})"/>
                <path d="M-1.4 0H1.4Q3.8 6 0 8Q-3.8 6-1.4 0" fill="${glow === 'silver' ? '#eff7ff' : '#ffefd9'}"/>
                <ellipse cy="3.5" rx=".9" ry="2.7" fill="white"/>
              </g>
            </g>
          </g>`;
        }
      }
      svg.innerHTML = `<defs>${['silver', 'pearl'].map((name, i) =>
        `<radialGradient id="winter-${name}" color="${i ? '#ffe6bf' : '#d3e5ff'}">
          <stop stop-color="currentColor" stop-opacity=".95"/><stop offset=".25" stop-color="currentColor" stop-opacity=".32"/>
          <stop offset=".56" stop-color="currentColor" stop-opacity=".105"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
        </radialGradient>`).join('')}</defs>
        <path d="${wire}" fill="none" stroke="#a3adb7" stroke-opacity=".58" stroke-width=".85"/>${lamps}`;
    });
    resize.observe(svg);
  }

  addLights(intro || document.querySelector('.footer'));

  const reduced = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce), (forced-colors: active)');
  if (navigator.connection?.saveData) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'winter-snow';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  if (!context) return;
  // CSS reserves the header and paints this fixed layer behind the page content.
  document.body.append(canvas);

  function flakeSprite() {
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const brush = dot.getContext('2d');
    const light = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    // Smooth the centre and rim so subpixel motion doesn't pulse on dark backgrounds.
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = 1 - t ** 3 * (10 - 15 * t + 6 * t * t);
      light.addColorStop(t, `rgba(246,250,255,${a})`);
    }
    brush.fillStyle = light;
    brush.fillRect(0, 0, 32, 32);
    return dot;
  }

  const sprite = flakeSprite();
  let flakes = [];
  let width = 0, height = 0, time = 0, previous = 0, frame = 0;

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - previous < 1000 / 60 - 1) return;
    const dt = Math.min((now - previous) / 1000, .06);
    previous = now;
    time += dt;
    const wind = Math.sin(time * .44) * 6 + Math.sin(time * .82) * 3;
    context.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      flake.y += dt * flake.speed;
      flake.x += dt * (wind + 4 + Math.sin(time * flake.sway + flake.phase) * 9) * flake.depth;
      const radius = flake.radius;
      if (flake.y > height + radius) flake.y -= height + 2 * radius;
      if (flake.x > width + radius) flake.x -= width + 2 * radius;
      if (flake.x < -radius) flake.x += width + 2 * radius;
      context.globalAlpha = flake.alpha;
      context.drawImage(sprite, flake.x - radius, flake.y - radius, radius * 2, radius * 2);
    }
  }

  function update() {
    const run = width && height && !reduced.matches && !document.hidden;
    if (run && !frame) {
      previous = 0;
      frame = requestAnimationFrame(draw);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  new ResizeObserver(([entry]) => {
    const oldWidth = width, oldHeight = height;
    ({ width, height } = entry.contentRect);
    if (!width || !height) return update();
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1600000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.max(14, Math.min(155, Math.round(width * height / (intro ? 8700 : 8000))));
    flakes = Array.from({ length: count }, (_, i) => {
      const flake = flakes[i];
      if (flake && oldWidth && oldHeight) {
        flake.x *= width / oldWidth;
        flake.y *= height / oldHeight;
        return flake;
      }
      const depth = Math.random();
      const close = i % 11 === 3;
      return {
        x: (i + Math.random()) / count * width, y: Math.random() * height,
        depth: .43 + depth, phase: Math.random() * Math.PI * 2, sway: .7 + Math.random(),
        speed: (close ? 42 : 12) + depth * 29,
        size: (close ? 4.4 : 1.95) + depth ** 2 * 1.75,
        opacity: (close ? .32 : .34 + depth * .54) * (intro ? .76 : 1),
      };
    });
    // Keep the smallest flakes spread across several backing pixels, even on large screens.
    for (const flake of flakes) {
      flake.radius = Math.max(3 / scale, flake.size);
      flake.alpha = flake.opacity * (flake.size / flake.radius) ** 1.6;
    }
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
})();
