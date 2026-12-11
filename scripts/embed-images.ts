/**
 * Dumps CLIP image embeddings for every photo in a folder (for evaluation / prototype building).
 * Usage: vite-node scripts/embed-images.ts <image-dir> <out-prefix> [q8|q4]
 * Writes <out-prefix>.f32 (rows × 512, L2-normalized) and <out-prefix>.json (labels).
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { MODEL_ID } from './clip-common';

const [dir, out, dtype = 'q8'] = process.argv.slice(2);
const processor = await AutoProcessor.from_pretrained(MODEL_ID);
const model = await CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype: dtype as 'q8' | 'q4' });
const files = readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
const mat = new Float32Array(files.length * 512);
const labels: string[] = [];
for (let k = 0; k < files.length; k++) {
  const { image_embeds } = await model(await processor(await RawImage.read(join(dir, files[k]))));
  const v = image_embeds.data as Float32Array;
  const n = Math.hypot(...v);
  for (let j = 0; j < 512; j++) mat[k * 512 + j] = v[j] / n;
  labels.push(files[k].split('__')[0]);
}
writeFileSync(out + '.f32', Buffer.from(mat.buffer));
writeFileSync(out + '.json', JSON.stringify(labels));
console.log(out, files.length);
