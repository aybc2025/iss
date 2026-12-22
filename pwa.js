// Install and offline support. The app itself does not depend on this file.
if ('serviceWorker' in navigator) {
  addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('sw.js');
      const reg = await navigator.serviceWorker.ready;
      // Once the station is on screen, keep the large files it used for offline visits
      const started = setInterval(() => {
        if (document.body.classList.contains('loading')) return;
        clearInterval(started);
        const used = performance.getEntriesByType('resource').map(r => r.name).filter(n => /\/(station-[^/]+\.json|earth-[^/]+\.jpg)$/.test(n));
        reg.active.postMessage({ type: 'save', urls: [...new Set([...used, 'earth-day-4k.jpg'])] });   // the 4k picture is the orbit map
      }, 1000);
    } catch (e) { console.warn('Offline support is off:', e.message); }
  });
}
