// Full screen on every device: the Fullscreen API with the webkit fallback (Safari, older Android),
// and a landscape lock on phones once the page is full screen.
const doc = document, root = doc.documentElement;
export const fsElement = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;
export const fsSupported = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
export function enterFullscreen() {
  if (fsElement() || !fsSupported()) return Promise.resolve();
  const p = root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : (root.webkitRequestFullscreen(), Promise.resolve());
  return Promise.resolve(p).then(() => { if (matchMedia('(pointer: coarse)').matches) screen.orientation?.lock?.('landscape').catch(() => {}); }).catch(() => {});
}
export function exitFullscreen() {
  if (!fsElement()) return Promise.resolve();
  return Promise.resolve(doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.()).catch(() => {});
}
export const toggleFullscreen = () => (fsElement() ? exitFullscreen() : enterFullscreen());
// keep any button labelled data-fs in step with the state
const sync = () => { const on = !!fsElement(); doc.querySelectorAll('[data-fs]').forEach((b) => { b.classList.toggle('lit', on); if (b.dataset.fs === 'text') b.textContent = on ? 'Exit full screen' : 'Full screen'; }); };
doc.addEventListener('fullscreenchange', sync); doc.addEventListener('webkitfullscreenchange', sync);
export { sync as syncFullscreenButtons };
