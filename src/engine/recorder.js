import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

/**
 * Browser-native vertical/square/landscape video exporter.
 *
 * Uses WebCodecs (VideoEncoder) + mp4-muxer (`fastStart: 'in-memory'`) as primary path
 * to produce spec-compliant, non-fragmented H.264 MP4 files with exact `moov`/`mvhd`
 * duration headers (fixes the 1-second share-sheet truncation bug on Instagram/WhatsApp/iOS).
 *
 * Automatically falls back to a safe single-chunk MediaRecorder path when WebCodecs
 * is unavailable or when the user selects WebM.
 */

export const ASPECT_PRESETS = {
  '9:16': { id: '9:16', label: '9:16', width: 1080, height: 1920, name: 'Instagram Reel / Shorts' },
  '1:1': { id: '1:1', label: '1:1', width: 1080, height: 1080, name: 'Square Feed Post' },
  '16:9': { id: '16:9', label: '16:9', width: 1920, height: 1080, name: 'YouTube Landscape' },
};

export function hasWebCodecsMp4() {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

export function detectSupportedFormats() {
  const found = [];
  const seen = new Set();

  if (hasWebCodecsMp4()) {
    seen.add('mp4');
    found.push({
      mime: 'video/mp4',
      ext: 'mp4',
      label: 'MP4 (H.264 · Reels Ready)',
      engine: 'webcodecs',
    });
  }

  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264)' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4', label: 'MP4 (H.264)' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9)' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm', label: 'WebM (VP9)' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm', label: 'WebM (VP8)' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM' },
  ];

  if (typeof MediaRecorder !== 'undefined') {
    for (const c of candidates) {
      if (seen.has(c.ext)) continue;
      try {
        if (MediaRecorder.isTypeSupported(c.mime)) {
          seen.add(c.ext);
          found.push({ ...c, engine: 'mediarecorder' });
        }
      } catch {
        // Ignore unsupported probe
      }
    }
  }
  return found;
}

export function pickBestFormat(preferredExt = 'auto') {
  const supported = detectSupportedFormats();
  if (!supported.length) {
    return { mime: 'video/webm', ext: 'webm', label: 'WebM', engine: 'mediarecorder' };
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
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Find the best supported H.264 VideoEncoder config for the requested resolution.
 */
async function pickH264Config(width, height, fps, bitrate) {
  const codecs = [
    'avc1.640028', // High@L4.0 (best quality for 1080p)
    'avc1.4d002a', // Main@L4.2 (1080p60)
    'avc1.4d0028', // Main@L4.0 (broad hardware compat)
    'avc1.420028', // Baseline@L4.0 (widest compatibility for IG/WhatsApp)
    'avc1.42E01F', // Baseline@L3.1
  ];

  for (const codec of codecs) {
    const cfg = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      avc: { format: 'avc' },
    };
    try {
      const res = await VideoEncoder.isConfigSupported(cfg);
      if (res.supported) return res.config || cfg;
    } catch {
      // Try next profile
    }
  }
  return null;
}

/**
 * Try decoding & encoding user-uploaded background audio track into AAC for MP4 muxing.
 * Returns null gracefully if user didn't load a track or browser lacks AAC AudioEncoder.
 */
async function prepareAacAudio(audioEngine, durationSec) {
  if (!audioEngine?.trackUrl || !audioEngine?.audioEl) return null;
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;

  try {
    const resp = await fetch(audioEngine.trackUrl);
    const arrayBuf = await resp.arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const decodeCtx = new AC();
    const audioBuffer = await decodeCtx.decodeAudioData(arrayBuf);
    await decodeCtx.close().catch(() => {});

    const sampleRate = audioBuffer.sampleRate;
    const channels = Math.min(2, audioBuffer.numberOfChannels);
    const cfg = {
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: channels,
      bitrate: 128_000,
    };
    const sup = await AudioEncoder.isConfigSupported(cfg);
    if (!sup.supported) return null;

    return { audioBuffer, sampleRate, channels, config: sup.config || cfg, durationSec, volume: audioEngine.volume };
  } catch {
    return null;
  }
}

async function encodeAudioIntoMuxer(prep, muxer) {
  const { audioBuffer, sampleRate, channels, config, durationSec, volume } = prep;
  const totalSamples = Math.floor(durationSec * sampleRate);
  const srcLen = audioBuffer.length;
  const chunkSize = 4096;

  let encoderErr = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encoderErr = err;
    },
  });
  encoder.configure(config);

  // Extract channel arrays once
  const chData = [];
  for (let c = 0; c < channels; c++) {
    chData.push(audioBuffer.getChannelData(Math.min(c, audioBuffer.numberOfChannels - 1)));
  }

  for (let offset = 0; offset < totalSamples; offset += chunkSize) {
    if (encoderErr) throw encoderErr;
    const frames = Math.min(chunkSize, totalSamples - offset);
    // Planar float32 buffer: [ch0 samples...][ch1 samples...]
    const planar = new Float32Array(frames * channels);
    for (let c = 0; c < channels; c++) {
      const src = chData[c];
      const dstOff = c * frames;
      for (let i = 0; i < frames; i++) {
        let s = src[(offset + i) % srcLen] * volume;
        // Soft fade-out over the last 0.6s so audio never pops at video end
        const remaining = totalSamples - (offset + i);
        const fadeLen = Math.floor(sampleRate * 0.6);
        if (remaining < fadeLen) s *= Math.max(0, remaining / fadeLen);
        planar[dstOff + i] = s;
      }
    }

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frames,
      numberOfChannels: channels,
      timestamp: Math.round((offset * 1_000_000) / sampleRate),
      data: planar,
    });
    encoder.encode(audioData);
    audioData.close();

    if (encoder.encodeQueueSize > 12) {
      await new Promise((r) => setTimeout(r, 4));
    }
  }

  await encoder.flush();
  encoder.close();
}

/**
 * Primary deterministic WebCodecs + mp4-muxer export path.
 * Produces a 100% standards-compliant fastStart MP4 with exact duration metadata.
 */
async function exportWithWebCodecsMp4({
  width,
  height,
  fps,
  bitrate,
  duration,
  renderFrame,
  audioEngine,
  onProgress,
  signal,
}) {
  // H.264 requires even pixel dimensions
  const encW = width & ~1;
  const encH = height & ~1;
  const videoConfig = await pickH264Config(encW, encH, fps, bitrate);
  if (!videoConfig) {
    throw new Error('H.264 WebCodecs profile unsupported');
  }

  const audioPrep = await prepareAacAudio(audioEngine, duration);

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: encW, height: encH },
    ...(audioPrep
      ? {
          audio: {
            codec: 'aac',
            numberOfChannels: audioPrep.channels,
            sampleRate: audioPrep.sampleRate,
          },
        }
      : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = encW;
  exportCanvas.height = encH;
  const ctx = exportCanvas.getContext('2d', { alpha: false });

  let encoderErr = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderErr = err;
    },
  });
  videoEncoder.configure(videoConfig);

  const totalFrames = Math.max(1, Math.round(duration * fps));
  const frameDurationUs = Math.round(1_000_000 / fps);
  const keyInterval = Math.max(1, fps * 2);

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new DOMException('Export canceled', 'AbortError');
      }
      if (encoderErr) throw encoderErr;

      const t = Math.min(duration, i / fps);
      renderFrame(ctx, encW, encH, t);

      const frame = new VideoFrame(exportCanvas, {
        timestamp: Math.round((i * 1_000_000) / fps),
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: i % keyInterval === 0 });
      frame.close();

      // Backpressure so memory stays low even on long 90s exports
      while (videoEncoder.encodeQueueSize > 6) {
        await new Promise((r) => setTimeout(r, 4));
      }

      onProgress?.((i + 1) / totalFrames, t, duration);

      // Yield briefly to keep progress bar & Cancel button responsive
      if (i % 2 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await videoEncoder.flush();
    videoEncoder.close();

    if (audioPrep) {
      await encodeAudioIntoMuxer(audioPrep, muxer);
    }

    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }
}

/**
 * Fixed fallback MediaRecorder path:
 * - No 150ms fragmented slicing (writes a single contiguous file!)
 * - Only attaches audio if the user actually loaded an audio file (never empty silent track!)
 * - Awaits onstop (`donePromise`) BEFORE stopping canvas tracks so final frames flush!
 */
async function exportWithMediaRecorder({
  width,
  height,
  fps,
  bitrate,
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

  renderFrame(ctx, width, height, 0);

  const stream = exportCanvas.captureStream(fps);
  const hasUserAudio = Boolean(audioEngine?.audioEl);
  let audioTrack = null;
  if (hasUserAudio) {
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
    recorder.onstop = () => {
      const outType = recorder.mimeType || format.mime || 'video/webm';
      resolve(new Blob(chunks, { type: outType }));
    };
  });

  if (hasUserAudio) {
    audioEngine.syncStart(0);
  }

  // Start WITHOUT small timeslice so browsers write a single complete container with proper headers!
  recorder.start();
  const startWall = performance.now();

  let aborted = false;
  try {
    await new Promise((resolve, reject) => {
      function tick() {
        if (signal?.aborted) {
          aborted = true;
          reject(new DOMException('Export canceled', 'AbortError'));
          return;
        }
        const elapsed = (performance.now() - startWall) / 1000;
        const t = Math.min(duration, elapsed);
        renderFrame(ctx, width, height, t);
        onProgress?.(Math.min(1, t / duration), t, duration);
        if (t >= duration) {
          // Hold final frame slightly so encoder finishes flushing
          setTimeout(resolve, 260);
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  } finally {
    if (hasUserAudio) {
      audioEngine.syncPause();
      audioEngine.disconnectExport();
    }
    if (recorder.state !== 'inactive') {
      try {
        if (typeof recorder.requestData === 'function') recorder.requestData();
      } catch {
        // Ignore if unsupported
      }
      recorder.stop();
    }
  }

  // CRITICAL: Wait for MediaRecorder.onstop to flush ALL chunks BEFORE stopping stream tracks!
  const blob = await donePromise;
  stream.getTracks().forEach((tr) => tr.stop());
  if (aborted) throw new DOMException('Export canceled', 'AbortError');
  return blob;
}

/**
 * Render an animation from t = 0 to duration into a downloadable video Blob.
 */
export async function exportCanvasVideo(opts) {
  const { format } = opts;
  if (format.ext === 'mp4' && hasWebCodecsMp4()) {
    try {
      return await exportWithWebCodecsMp4(opts);
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      // Graceful fallback to fixed single-chunk MediaRecorder if device encoder fails
      console.warn('WebCodecs MP4 export fell back to MediaRecorder:', err);
    }
  }
  return exportWithMediaRecorder(opts);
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
