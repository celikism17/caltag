/**
 * Precomputes CLIP text embeddings for every built-in food (+ "not food" classes)
 * and writes public/models/food-embeddings.json. Run: npm run build:food-embeddings
 * Only the image half of CLIP then needs to run on the phone.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MODEL_ID, NON_FOOD, embedTexts, foodPrompts } from './clip-common';

const rows: { id: string; v: string }[] = [];
const toB64 = (a: Float32Array) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');

for (const f of foodPrompts()) rows.push({ id: f.id, v: toB64(await embedTexts(f.prompts)) });
for (let i = 0; i < NON_FOOD.length; i++) rows.push({ id: `nonfood-${i}`, v: toB64(await embedTexts([NON_FOOD[i]])) });

mkdirSync('public/models', { recursive: true });
writeFileSync('public/models/food-embeddings.json', JSON.stringify({ model: MODEL_ID, dim: 512, logitScale: 100, rows }));
console.log(`wrote ${rows.length} embeddings`);
