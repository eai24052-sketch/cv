// Touching the card behaves like touching an NFC tag: power runs in, the chip answers.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const tag = document.querySelector('.tag');
  const plate = document.querySelector('.plate');
  const chip = document.querySelector('.chip');
  const waves = document.querySelectorAll('.waves circle');
  const pulses = [...document.querySelectorAll('.pulse')];
  let busy = false;

  function answer() {
    chip.animate(
      [{ fill: '#DB9A6C' }, { fill: '#FFF1E4', offset: .2 }, { fill: '#DB9A6C' }],
      { duration: 900, easing: 'ease-out' });
    waves.forEach((c, i) => c.animate(
      [{ transform: 'scale(1)', opacity: .7 }, { transform: 'scale(34)', opacity: 0 }],
      { duration: 2200, delay: i * 320, easing: 'cubic-bezier(.15, .6, .4, 1)' }));
  }

  tag.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    const runs = pulses.map(p => p.animate(
      [{ strokeDashoffset: 9 }, { strokeDashoffset: -100 }],
      { duration: 1300, easing: 'cubic-bezier(.5, 0, .7, .6)' }));
    runs[0].onfinish = () => { busy = false; answer(); };
  });
  setTimeout(answer, 2500);

  // With a mouse, the card leans slightly toward it
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    plate.style.transition = 'transform .5s ease-out';
    tag.addEventListener('pointermove', e => {
      const r = tag.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 400));
      const y = (e.clientY - r.top) / r.height * 2 - 1;
      plate.style.transform = `rotateY(${x * 7}deg) rotateX(${-y * 5}deg)`;
    });
    tag.addEventListener('pointerleave', () => { plate.style.transform = ''; });
  }
})();
