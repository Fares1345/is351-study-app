const app = document.getElementById('app');
const loader = document.getElementById('entry-loader');
const themeToggle = document.getElementById('toggle-theme');
const replay = document.getElementById('replay-intro');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let themeOverride;
let timer;

function setTheme(theme) {
 document.documentElement.dataset.theme = theme;
 themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
}

function closeIntro(focusReplay) {
 clearTimeout(timer);
 loader.hidden = true;
 app.inert = false;
 if (focusReplay) replay.focus({ preventScroll: true });
}

function playIntro(focusReplay = false) {
 clearTimeout(timer);
 loader.classList.remove('is-leaving');
 loader.hidden = false;
 app.inert = true;
 if (motion.matches) {
  timer = setTimeout(() => closeIntro(focusReplay), 800);
  return;
 }
 timer = setTimeout(() => {
  loader.classList.add('is-leaving');
  timer = setTimeout(() => closeIntro(focusReplay), 200);
 }, 1500);
}

setTheme(systemTheme.matches ? 'dark' : 'light');
systemTheme.addEventListener('change', event => {
 if (!themeOverride) setTheme(event.matches ? 'dark' : 'light');
});
themeToggle.addEventListener('click', () => {
 themeOverride = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
 setTheme(themeOverride);
});
replay.addEventListener('click', () => playIntro(true));
document.addEventListener('keydown', event => {
 if (event.key === 'Escape' && !loader.hidden) closeIntro(true);
});
if (!motion.matches) playIntro();
