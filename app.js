// The skill groups are wired like a circuit board; the traces follow however the chips wrap.
const groups = [...document.querySelectorAll('.group')];

function wire() {
  groups.forEach((group, g) => {
    const x = group.offsetWidth - 12;
    const head = group.querySelector('h3');
    const headY = head.offsetTop + head.offsetHeight / 2;
    const rows = new Map();
    group.querySelectorAll('li').forEach((li, i) => {
      li.style.setProperty('--i', i);
      const y = li.offsetTop + li.offsetHeight / 2;
      rows.set(y, Math.min(rows.get(y) ?? Infinity, li.offsetLeft + 10));
    });
    const lines = [...rows].map(([y, end]) => `M${x} ${headY}V${y - 14}l-14 14H${end}`);
    const trunk = g < groups.length - 1 ? `<path class="trace" pathLength="1" d="M${x} ${headY}V${group.offsetHeight + headY}"/>` : '';
    group.querySelector('.traces')?.remove();
    group.insertAdjacentHTML('afterbegin',
      `<svg class="traces" aria-hidden="true">${trunk}${lines.map((d, i) =>
        `<path class="trace" pathLength="1" d="${d}"/><path class="run" pathLength="1" style="--i:${i}" d="${d}"/>`).join('')
      }<circle cx="${x}" cy="${headY}" r="6"/></svg>`);
  });
}
wire();
document.fonts.ready.then(wire);
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth !== width) { width = innerWidth; wire(); }
});

(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // ---- Scrolling: each part plays once, when it comes into view ----
  function count(b) {
    const end = +b.textContent;
    const start = performance.now();
    b.style.cssText = 'display:inline-block;text-align:center;min-width:' + b.offsetWidth + 'px';
    (function step(now) {
      const p = Math.min(1, Math.max(0, (now - start) / 1500));
      b.textContent = Math.round(end * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add('on');
    e.target.querySelectorAll('.done b').forEach(count);
  }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('section, .group').forEach(el => seen.observe(el));
  // Contact sits at the fold, so it arrives with the card instead of waiting for a scroll
  setTimeout(() => document.querySelector('.contact').classList.add('on'), 1900);
  // Current keeps running only in the groups on screen
  const live = new IntersectionObserver(entries =>
    entries.forEach(e => e.target.classList.toggle('live', e.isIntersecting)));
  groups.forEach(el => live.observe(el));

  // ---- The card: sparks leave the antenna and form the name ----
  const tag = document.querySelector('.tag');
  const plate = document.querySelector('.plate');
  const name = document.querySelector('h1');
  const antenna = document.querySelector('.wire');
  const chip = document.querySelector('.chip');
  const canvas = document.querySelector('.sparks');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const waves = document.querySelectorAll('.waves circle');
  const pulses = [...document.querySelectorAll('.pulse')];
  let sparks = [];
  let core;
  let size;
  let busy = true;

  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;

  // Lay the canvas over the whole card and read the letters' pixels from it
  function prepare() {
    const left = (tag.clientWidth - plate.offsetWidth) / 2;
    const top = plate.offsetTop - tag.offsetTop;
    const w = tag.clientWidth, h = tag.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.cssText = `left:${-left}px;top:${-top}px;width:${w}px;height:${h}px`;
    size = { w, h };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const style = getComputedStyle(name);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';
    ctx.fillStyle = '#fff';
    name.querySelectorAll('span').forEach(word => {
      const m = ctx.measureText(word.textContent);
      const y = word.offsetTop + top + (word.offsetHeight + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
      ctx.fillText(word.textContent, word.offsetLeft + left + word.offsetWidth / 2, y);
    });
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    ctx.clearRect(0, 0, w, h);

    const scale = plate.offsetWidth / 360;
    const coilTop = top + (plate.offsetHeight - 470 * scale) / 2;
    const length = antenna.getTotalLength();
    const points = Array.from({ length: 300 }, (_, i) => antenna.getPointAtLength(length * i / 300));
    core = { x: left + 180 * scale, y: coilTop + 424 * scale };

    sparks = [];
    const step = 1.7;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(Math.floor(y * dpr) * canvas.width + Math.floor(x * dpr)) * 4 + 3] < 128) continue;
        const from = points[Math.floor(Math.random() * points.length)];
        const angle = Math.atan2(y - core.y, x - core.x) + (Math.random() - .5) * 1.1;
        const reach = 60 + Math.random() * 190;
        sparks.push({
          x, y,
          sx: left + from.x * scale, sy: coilTop + from.y * scale,
          bend: (Math.random() - .5) * 260,
          wait: (1 - (x - left) / plate.offsetWidth) * 450 + Math.random() * 300,
          far: Math.hypot(x - core.x, y - core.y),
          bx: Math.cos(angle) * reach, by: Math.sin(angle) * reach,
        });
      }
    }
  }

  function dot(x, y, heat) {
    ctx.fillStyle = heat > .55 ? '#DB9A6C' : heat > .12 ? '#FFF1E4' : '#E3EBEA';
    const s = 1.7 + heat * .9;
    ctx.fillRect(x, y, s, s);
  }

  // Runs one canvas animation, then hands over to the real text
  function play(total, draw) {
    return new Promise(done => {
      const start = performance.now();
      requestAnimationFrame(function frame(now) {
        const t = Math.max(0, now - start);
        ctx.clearRect(0, 0, size.w, size.h);
        sparks.forEach(s => draw(s, t));
        if (t < total) return requestAnimationFrame(frame);
        name.style.opacity = 1;
        canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250 }).onfinish = () => {
          ctx.clearRect(0, 0, size.w, size.h);
          done();
        };
      });
    });
  }

  const form = () => play(2050, (s, t) => {
    const p = ease(clamp((t - s.wait) / 1300));
    const curve = Math.sin(p * Math.PI) * s.bend;
    const dx = s.x - s.sx, dy = s.y - s.sy, d = Math.hypot(dx, dy) || 1;
    ctx.globalAlpha = clamp(t / 400);
    dot(s.sx + dx * p - dy / d * curve, s.sy + dy * p + dx / d * curve, 1 - p);
    ctx.globalAlpha = 1;
  });

  // The wave leaves the chip, scatters the letters it meets, and they come back
  const burst = () => play(2300, (s, t) => {
    const p = clamp((t - s.far * .9) / 1750);
    const out = Math.sin(Math.PI * Math.sqrt(p)) ** 1.6;
    dot(s.x + s.bx * out, s.y + s.by * out, out);
  });

  function answer() {
    chip.animate(
      [{ fill: '#DB9A6C', transform: 'scale(1)' }, { fill: '#FFF1E4', transform: 'scale(1.7)', offset: .2 }, { fill: '#DB9A6C', transform: 'scale(1)' }],
      { duration: 900, easing: 'ease-out' });
    waves.forEach((c, i) => c.animate(
      [{ transform: 'scale(1)', opacity: .8 }, { transform: 'scale(44)', opacity: 0 }],
      { duration: 2200, delay: i * 260, easing: 'cubic-bezier(.15, .6, .4, 1)' }));
  }

  tag.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    const runs = pulses.map(p => p.animate(
      [{ strokeDashoffset: 9 }, { strokeDashoffset: -100 }],
      { duration: 900, easing: 'cubic-bezier(.5, 0, .7, .6)' }));
    runs[0].onfinish = () => {
      prepare();
      answer();
      name.style.opacity = 0;
      burst().then(() => { busy = false; });
    };
  });

  name.style.animation = 'none';
  name.style.opacity = 0;
  const font = document.fonts.load('700 56px "Aref Ruqaa"', name.textContent).catch(() => {});
  const wait = ms => new Promise(r => setTimeout(r, ms));
  Promise.all([Promise.race([font, wait(2000)]), wait(500)])
    .then(() => { prepare(); return form(); })
    .then(() => { answer(); busy = false; })
    .catch(() => { name.style.opacity = 1; });

  // With a mouse, the card leans toward it
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    plate.style.transition = 'transform .5s ease-out';
    tag.addEventListener('pointermove', e => {
      const r = tag.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 400));
      const y = (e.clientY - r.top) / r.height * 2 - 1;
      plate.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 9}deg)`;
    });
    tag.addEventListener('pointerleave', () => { plate.style.transform = ''; });
  }
})();
