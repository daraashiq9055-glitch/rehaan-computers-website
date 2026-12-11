const root = document.documentElement;
const updateVisibility = () => {
  root.classList.toggle('rc-motion-hidden', document.hidden);
};
updateVisibility();
document.addEventListener('visibilitychange', updateVisibility);

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('rc-motion-offscreen', !entry.isIntersecting);
    }
  });
  document.querySelectorAll('.skills-line, .studio-scene').forEach(node => observer.observe(node));
}
