const studyReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let studyRevealObserver;

export function playStudyEntrance(target, { distance = 8, duration = 220 } = {}) {
 if (!target || studyReducedMotion.matches) return;
 target.animate?.(
  [{ opacity: 0.8, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'translateY(0)' }],
  { duration, easing: 'cubic-bezier(.2, 0, 0, 1)' }
 );
}

export function updateStudyPageMotion(root, pageChanged) {
 studyRevealObserver?.disconnect();
 studyRevealObserver = null;
 if (!root || !pageChanged || studyReducedMotion.matches) return;
 playStudyEntrance(root.querySelector('h1'), { distance: 5, duration: 150 });

 const rows = root.querySelectorAll('.study-index-row');
 if (!rows.length || !('IntersectionObserver' in window)) return;
 studyRevealObserver = new IntersectionObserver((entries, observer) => {
  for (const entry of entries) {
   if (!entry.isIntersecting) continue;
   observer.unobserve(entry.target);
   if (entry.target.isConnected) playStudyEntrance(entry.target);
  }
 }, { threshold: 0.15 });
 rows.forEach(row => studyRevealObserver.observe(row));
}

export function scrollStudyTarget(target, { align = 'nearest', focus = target, reveal = false } = {}) {
 if (!target) return;
 focus?.focus({ preventScroll: true });

 const bounds = target.getBoundingClientRect();
 const sidebar = target.closest('.layout')?.querySelector('.sidebar');
 const sidebarBounds = sidebar?.getBoundingClientRect();
 const stickyHeader = sidebarBounds && getComputedStyle(sidebar).position === 'sticky'
  && sidebarBounds.left < bounds.right && sidebarBounds.right > bounds.left;
 const top = stickyHeader ? sidebarBounds.height + 14 : 18;
 const controls = target.closest('.study-workbench')?.querySelector('.study-practice-nav');
 const stickyControls = controls && getComputedStyle(controls).position === 'sticky';
 const bottom = window.innerHeight - (stickyControls ? controls.getBoundingClientRect().height + 16 : 14);
 const readingSpace = bottom - top;
 const distance = align === 'start' || bounds.top < top || bounds.height > readingSpace
  ? bounds.top - top
  : Math.max(0, bounds.bottom - bottom);
 if (Math.abs(distance) > 1) {
  window.scrollTo({ top: window.scrollY + distance, behavior: studyReducedMotion.matches ? 'instant' : 'smooth' });
 }
 if (reveal) playStudyEntrance(target, { distance: 5, duration: 180 });
}
