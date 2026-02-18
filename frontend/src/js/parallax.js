/**
 * Parallaxe souris sur l'écran d'accueil auth.
 * Désactivé sur mobile (< 900px).
 */
const PARALLAX_MAX = 20;
const CARD_FACTOR = -0.6;

export function initParallax(authLeftEl, authCardEl) {
  if (typeof window === 'undefined' || window.innerWidth < 900) return () => {};

  function onMove(e) {
    const moveX = (e.clientX / window.innerWidth - 0.5) * PARALLAX_MAX;
    const moveY = (e.clientY / window.innerHeight - 0.5) * PARALLAX_MAX;
    if (authLeftEl) {
      authLeftEl.style.transform = `translate(${moveX}px, ${moveY}px)`;
    }
    if (authCardEl) {
      authCardEl.style.transform = `translate(${moveX * CARD_FACTOR}px, ${moveY * CARD_FACTOR}px)`;
    }
  }

  window.addEventListener('mousemove', onMove);
  return () => {
    window.removeEventListener('mousemove', onMove);
    if (authLeftEl) authLeftEl.style.transform = '';
    if (authCardEl) authCardEl.style.transform = '';
  };
}
