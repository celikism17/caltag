/**
 * On-device food recognition (runs fully in the browser / app WebView; photos never leave the device).
 * Model: OpenAI CLIP ViT-B/32 (MIT), 4-bit ONNX export (Xenova/clip-vit-base-patch32, ~64 MB, downloaded once and cached).
 * Food labels: precomputed text embeddings (public/models/food-embeddings.json).
 * Turkish dishes: example-photo prototypes from TurkishFoods-25 (Apache-2.0) (public/models/food-prototypes.json).
 */
import { decodePrototypes, decodeTextEmbeddings, scoreImage, type Prototypes, type RecognitionResult, type TextEmbeddings } from './score';

import { MODEL_DTYPE, MODEL_ID } from './model-id';
// ONNX Runtime WebAssembly files, bundled by Vite with the app (no third-party CDN; works offline in the mobile app).
// Must be the onnxruntime-web build that @huggingface/transformers depends on (checked by scripts/check-ort.mjs).
import ortWasmUrl from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url';
import ortMjsUrl from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.mjs?url';

export { MODEL_DTYPE, MODEL_ID };
/** Approximate one-time download (model + runtime), shown to the user */
export const DOWNLOAD_MB = 85;

type Progress = (p: { loadedMB: number; totalMB: number; ratio: number }) => void;

interface Recognizer {
  recognize(image: Blob): Promise<RecognitionResult>;
}

let loading: Promise<Recognizer> | null = null;

function assetUrl(path: string): string {
  return new URL(path, document.baseURI).href;
}

export function loadRecognizer(onProgress?: Progress): Promise<Recognizer> {
  if (!loading) {
    loading = create(onProgress).catch((e) => {
      loading = null; // allow a retry (e.g. after reconnecting)
      throw e;
    });
  }
  return loading;
}

async function create(onProgress?: Progress): Promise<Recognizer> {
  // Loaded lazily: the ML runtime is only downloaded when the photo feature is used.
  const tf = await import('@huggingface/transformers');
  tf.env.allowLocalModels = false;
  const host = (import.meta.env.VITE_MODEL_HOST as string | undefined)?.trim();
  if (host) tf.env.remoteHost = host.endsWith('/') ? host : host + '/';
  const onnxEnv = tf.env.backends.onnx as { wasm?: { wasmPaths?: string | { wasm: string; mjs: string }; numThreads?: number } };
  if (onnxEnv.wasm) {
    onnxEnv.wasm.wasmPaths = { wasm: assetUrl(ortWasmUrl), mjs: assetUrl(ortMjsUrl) };
    // Multi-threading needs cross-origin isolation, which app WebViews often lack; 1 thread is fast enough (~0.2 s).
    onnxEnv.wasm.numThreads = 1;
  }

  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (e: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (!onProgress || !e.file || e.status !== 'progress') return;
    files.set(e.file, { loaded: e.loaded ?? 0, total: e.total ?? 0 });
    let loaded = 0;
    let total = 0;
    files.forEach((f) => { loaded += f.loaded; total += f.total; });
    onProgress({ loadedMB: loaded / 1e6, totalMB: total / 1e6, ratio: total ? loaded / total : 0 });
  };

  const [processor, model, textJson, protoJson] = await Promise.all([
    tf.AutoProcessor.from_pretrained(MODEL_ID, { progress_callback }),
    tf.CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype: MODEL_DTYPE, device: 'wasm', progress_callback }),
    fetch(assetUrl('./models/food-embeddings.json')).then((r) => r.json()),
    fetch(assetUrl('./models/food-prototypes.json')).then((r) => r.json()),
  ]);
  const text: TextEmbeddings = decodeTextEmbeddings(textJson);
  const protos: Prototypes = decodePrototypes(protoJson);

  return {
    async recognize(image: Blob) {
      const raw = await tf.RawImage.fromBlob(image);
      const inputs = await processor(raw);
      const { image_embeds } = await model(inputs);
      return scoreImage(new Float32Array(image_embeds.data as Float32Array), text, protos, 5);
    },
  };
}
