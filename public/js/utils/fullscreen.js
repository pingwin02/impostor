export function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export function toggleFullscreen() {
  if (isFullscreen()) {
    const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
    if (typeof exitFn === "function") {
      Promise.resolve(exitFn.call(document)).catch(() => {});
    }
    return;
  }
  const el = document.documentElement;
  const requestFn = el.requestFullscreen || el.webkitRequestFullscreen;
  if (typeof requestFn === "function") {
    Promise.resolve(requestFn.call(el)).catch(() => {});
  }
}
