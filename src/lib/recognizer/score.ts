/**
 * Pure scoring for photo food recognition (no model / DOM code, so it is unit-testable).
 *
 * score(food) = 100 · cos(image, text_food)                                   ← CLIP zero-shot
 *             + beta · max(0, mean(top-k cos(image, dish photos)) − tau)       ← only for dishes with example photos
 * The second term is gated by `tau`, so it only fires when the photo really looks like
 * one of the example dishes; tuned so that other foods are not pulled towards them.
 */

export interface TextEmbeddings {
  ids: string[];          // food ids; "nonfood-*" entries mean "this is not a meal"
  vectors: Float32Array[]; // L2-normalized, 512-d
  logitScale: number;
}

export interface Prototypes {
  k: number;
  tau: number;
  beta: number;
  foodIds: string[];       // food id per dish class
  labels: Int32Array;      // dish class per vector
  vectors: Float32Array[]; // de-quantized, ~unit length
}

export interface Suggestion {
  id: string;
  /** Softmax probability among food candidates, 0..1 */
  prob: number;
}

export interface RecognitionResult {
  /** The best overall match is a "not food" class (person, room, document…) */
  nonFood: boolean;
  suggestions: Suggestion[];
}

function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function normalize(v: Float32Array): Float32Array {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i] / n;
  return out;
}

export function decodeTextEmbeddings(json: { logitScale: number; rows: { id: string; v: string }[] }): TextEmbeddings {
  return {
    ids: json.rows.map((r) => r.id),
    vectors: json.rows.map((r) => {
      const bytes = base64ToBytes(r.v);
      return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
    }),
    logitScale: json.logitScale,
  };
}

export function decodePrototypes(json: { k: number; tau: number; beta: number; foodIds: string[]; labels: number[]; scales: number[]; vectors: string }): Prototypes {
  const raw = base64ToBytes(json.vectors);
  const q = new Int8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const dim = q.length / json.labels.length;
  const vectors: Float32Array[] = [];
  for (let i = 0; i < json.labels.length; i++) {
    const v = new Float32Array(dim);
    for (let j = 0; j < dim; j++) v[j] = q[i * dim + j] * json.scales[i];
    vectors.push(v);
  }
  return { k: json.k, tau: json.tau, beta: json.beta, foodIds: json.foodIds, labels: Int32Array.from(json.labels), vectors };
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    // copy into an aligned buffer for Float32Array views
    return new Uint8Array(out.buffer.slice(0));
  }
  // Node (tests)
  const buf = (globalThis as unknown as { Buffer: { from(s: string, e: string): Uint8Array } }).Buffer.from(b64, 'base64');
  return new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

/** Ranks foods for one image embedding. Returns the top `limit` food suggestions. */
export function scoreImage(imageEmbedding: Float32Array, text: TextEmbeddings, protos: Prototypes | null, limit = 5): RecognitionResult {
  const img = normalize(imageEmbedding);
  const scores = text.vectors.map((t) => text.logitScale * dot(img, t));

  if (protos) {
    const byClass = new Map<number, number[]>();
    protos.vectors.forEach((p, i) => {
      const c = protos.labels[i];
      const list = byClass.get(c) ?? [];
      list.push(dot(img, p));
      byClass.set(c, list);
    });
    protos.foodIds.forEach((foodId, c) => {
      const idx = text.ids.indexOf(foodId);
      const sims = byClass.get(c);
      if (idx < 0 || !sims || !sims.length) return;
      sims.sort((a, b) => b - a);
      const top = sims.slice(0, protos.k);
      const mean = top.reduce((a, b) => a + b, 0) / top.length;
      scores[idx] += protos.beta * Math.max(0, mean - protos.tau);
    });
  }

  let bestAll = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[bestAll]) bestAll = i;
  const nonFood = text.ids[bestAll].startsWith('nonfood');

  const food = text.ids.map((id, i) => ({ id, s: scores[i] })).filter((x) => !x.id.startsWith('nonfood'));
  const max = Math.max(...food.map((x) => x.s));
  const exps = food.map((x) => Math.exp(x.s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  const ranked = food.map((x, i) => ({ id: x.id, prob: exps[i] / sum })).sort((a, b) => b.prob - a.prob);
  return { nonFood, suggestions: ranked.slice(0, limit) };
}
