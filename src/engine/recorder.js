/**
 * Browser-native vertical/square/landscape video exporter using MediaRecorder.
 * Zero backend, zero watermarks, 100% private.
 */

export const ASPECT_PRESETS = {
  '9:16': { id: '9:16', label: '9:16', width: 1080, height: 1920, name: 'Instagram Reel / Shorts' },
  '1:1': { id: '1:1', label: '1:1', width: 1080, height: 1080, name: 'Square Feed Post' },
  '16:9': { id: '16:9', label: '16:9', width: 1920, height: 1080, name: 'YouTube Landscape' },
};

export function detectSupportedFormats() {
  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264)' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4', label: 'MP4 (H.264)' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9)' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm', label: 'WebM (VP9)' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm', label: 'WebM (VP8)' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM' },
  ];
  if (typeof MediaRecorder === 'undefined') return [];
  const found = [];
  const seen = new Set();
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime) && !seen.has(c.ext)) {
        seen.add(c.ext);
        found.push(c);
      }
    } catch {
      // Ignore unsupported probe
    }
  }
  return found;
}

export function pickBestFormat(preferredExt = 'auto') {
  const supported = detectSupportedFormats();
  if (!supported.length) {
    return { mime: 'video/webm', ext: 'webm', label: 'WebM' };
  }
  if (preferredExt !== 'auto') {
    const match = supported.find((f) => f.ext === preferredExt);
    if (match) return match;
  }
  return supported[0];
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Render an animation from t = 0 to duration on a dedicated offscreen canvas
 * and record it via MediaRecorder into a downloadable video Blob.
 */
export async function exportCanvasVideo({
  width,
  height,
  fps = 30,
  bitrate = 8_000_000,
  duration,
  format,
  renderFrame,
  audioEngine,
  onProgress,
  signal,
}) {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;
  const ctx = exportCanvas.getContext('2d', { alpha: false });

  // Render initial frame before starting capture
  renderFrame(ctx, width, height, 0);

  const stream = exportCanvas.captureStream(fps);
  let audioTrack = null;
  if (audioEngine) {
    audioTrack = audioEngine.connectForExport();
    if (audioTrack) stream.addTrack(audioTrack);
  }

  let recorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: format.mime,
      videoBitsPerSecond: bitrate,
    });
  } catch {
    recorder = new MediaRecorder(stream);
  }

  const chunks = [];
  const donePromise = new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = (e) => reject(e.error || new Error('Recording failed'));
    recorder.onstop = () => resolve(new Blob(chunks, { type: format.mime || 'video/webm' }));
  });

  if (audioEngine) {
    audioEngine.syncStart(0);
  }

  recorder.start(150);
  const startWall = performance.now();
  let lastLegSignal = -2;

  try {
    await new Promise((resolve, reject) => {
      function tick() {
        if (signal?.aborted) {
          reject(new DOMException('Export canceled', 'AbortError'));
          return;
        }
        const elapsed = (performance.now() - startWall) / 1000;
        const t = Math.min(duration, elapsed);
        const legInfo = renderFrame(ctx, width, height, t);
        if (audioEngine && typeof legInfo?.cueKey === 'number' && legInfo.cueKey !== lastLegSignal) {
          if (legInfo.cueType) audioEngine.playLegCue(legInfo.cueType);
          lastLegSignal = legInfo.cueKey;
        }
        onProgress?.(Math.min(1, t / duration), t, duration);
        if (t >= duration) {
          // Hold final frame slightly so encoder flushes cleanly
          setTimeout(resolve, 140);
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  } finally {
    if (audioEngine) {
      audioEngine.syncPause();
      audioEngine.disconnectExport();
    }
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    stream.getTracks().forEach((tr) => tr.stop());
  }

  return donePromise;
}

/**
 * Export a single crisp PNG snapshot (great for Instagram Stories / carousel end card!).
 */
export function exportPngSnapshot({ width, height, renderFrame, t, filename }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  renderFrame(ctx, width, height, t);
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, 'image/png');
}
