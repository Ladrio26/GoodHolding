/**
 * Particules dorées qui montent lentement – ambiance succès.
 * Canvas plein écran en absolute. Désactivé sur mobile (< 900px).
 */
export function initHeroParticles(canvas) {
  if (!canvas || (typeof window !== 'undefined' && window.innerWidth < 900)) return () => {};

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let animationId = null;
  const particles = [];
  const particleCount = 40;
  const goldenColor = 'rgba(255, 215, 0, 0.6)';

  function resize() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    if (particles.length === 0) {
      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          radius: Math.random() * 2 + 1,
          speed: Math.random() * 0.5 + 0.2,
        });
      }
    }
  }

  function tick() {
    if (!ctx || !canvas.width) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = goldenColor;
      ctx.fill();

      p.y -= p.speed;
      if (p.y < 0) p.y = canvas.height;
    });
    animationId = requestAnimationFrame(tick);
  }

  resize();
  window.addEventListener('resize', resize);
  tick();

  return () => {
    window.removeEventListener('resize', resize);
    if (animationId) cancelAnimationFrame(animationId);
  };
}
