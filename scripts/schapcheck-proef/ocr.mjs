// Download and verify adjacent OCR assets with ocr-prepare.sh before serving.
const asset = path => new URL('./ocr-assets/' + path, import.meta.url).href;
let engine;
let worker;
let active = Promise.resolve();
let status;

function loadEngine() {
  if (engine) return engine;
  engine = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = asset('tesseract.min.js');
    script.onload = () => resolve(window.Tesseract);
    script.onerror = () => {
      engine = null;
      script.remove();
      reject(new Error('De tekstlezer is niet beschikbaar.'));
    };
    document.head.append(script);
  });
  return engine;
}

async function startWorker() {
  const tess = await loadEngine();
  worker = await tess.createWorker('nld', 1, {
    workerPath: asset('worker.min.js'),
    corePath: asset(''),
    langPath: asset(''),
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: m => {
      if (m.status === 'recognizing text') status?.('Kaartje lezen…');
    },
  });
  await worker.setParameters({ tessedit_pageseg_mode: tess.PSM.SPARSE_TEXT });
}

async function pictureCanvas(image) {
  if (!(image instanceof Blob || image instanceof HTMLCanvasElement)) {
    throw new TypeError('Kies een foto of een camera-opname.');
  }
  if (image instanceof HTMLCanvasElement) return image;
  let bitmap;
  try {
    bitmap = await createImageBitmap(image);
    const scale = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap?.close();
  }
}

export function readTag(image, { onStatus } = {}) {
  const task = active.then(async () => {
    status = onStatus;
    try {
      const canvas = await pictureCanvas(image);
      if (!worker) {
        status?.('Tekstlezer laden…');
        await startWorker();
      }
      status?.('Kaartje lezen…');
      const { data } = await worker.recognize(canvas);
      return { text: data.text.trim(), confidence: data.confidence };
    } finally {
      status = undefined;
    }
  });
  active = task.catch(() => {});
  return task;
}

export function closeTagReader() {
  const task = active.then(async () => {
    const previous = worker;
    worker = undefined;
    await previous?.terminate();
  });
  active = task.catch(() => {});
  return task;
}
