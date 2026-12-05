(() => {
 const canvas = document.getElementById('sand-background');
 const context = canvas?.getContext('2d');
 if (!context) return;

 const root = document.documentElement;
 const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
 let grains = [];
 let width = 0;
 let height = 0;
 let frame = 0;
 let previousFrame = 0;
 let elapsed = 0;

 function draw() {
  context.clearRect(0, 0, width, height);
  const distance = width + 32;
  for (const grain of grains) {
   const drift = (grain.offset * distance + elapsed * grain.speed) % distance;
   const x = width + 16 - drift;
   const y = height * (0.65 + grain.height * 0.31)
    + Math.sin(elapsed * 0.6 + grain.phase) * grain.lift;
   context.globalAlpha = grain.opacity;
   context.beginPath();
   context.ellipse(x, y, grain.radius * grain.stretch, grain.radius, -0.16, 0, 2 * Math.PI);
   context.fill();
  }
 }

 function animate(now) {
  if (!previousFrame || now - previousFrame >= 32) {
   elapsed += previousFrame ? Math.min((now - previousFrame) / 1000, 0.06) : 0;
   previousFrame = now;
   draw();
  }
  frame = requestAnimationFrame(animate);
 }

 function update() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  previousFrame = 0;
  if (document.hidden) return;
  context.fillStyle = getComputedStyle(root).getPropertyValue('--study-dust-color').trim();
  draw();
  if (!reducedMotion.matches) frame = requestAnimationFrame(animate);
 }

 function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  grains = Array.from({ length: width < 600 ? 46 : 82 }, () => ({
   offset: Math.random(),
   height: Math.random(),
   speed: 5 + Math.random() * 14,
   radius: 0.45 + Math.random() * 0.75,
   opacity: 0.14 + Math.random() * 0.33,
   phase: Math.random() * 2 * Math.PI,
   lift: 1 + Math.random() * 5,
   stretch: Math.random() < 0.2 ? 2.4 : 1
  }));
  update();
 }

 new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
 window.addEventListener('resize', resize, { passive: true });
 document.addEventListener('visibilitychange', update);
 reducedMotion.addEventListener?.('change', update);
 resize();
})();
