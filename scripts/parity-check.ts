/** Checks that the app's TypeScript scorer reproduces the tuned accuracy on dumped test embeddings. */
import { readFileSync } from 'node:fs';
import { decodePrototypes, decodeTextEmbeddings, scoreImage } from '../src/lib/recognizer/score';

const [dir, split] = process.argv.slice(2);
const MAP: Record<string, string[]> = JSON.parse(readFileSync(new URL('./eval-map.json', import.meta.url), 'utf8'));
const text = decodeTextEmbeddings(JSON.parse(readFileSync('public/models/food-embeddings.json', 'utf8')));
const protos = decodePrototypes(JSON.parse(readFileSync('public/models/food-prototypes.json', 'utf8')));
const X = new Float32Array(readFileSync(`${dir}/emb/${split}-q4.f32`).buffer.slice(0));
const y: string[] = JSON.parse(readFileSync(`${dir}/emb/${split}-q4.json`, 'utf8'));
const hit = { 1: 0, 3: 0, 5: 0 } as Record<number, number>;
let nonFood = 0;
for (let r = 0; r < y.length; r++) {
  const res = scoreImage(X.subarray(r * 512, (r + 1) * 512), text, protos, 5);
  if (res.nonFood) nonFood++;
  for (const k of [1, 3, 5]) if (res.suggestions.slice(0, k).some((s) => MAP[y[r]].includes(s.id))) hit[k]++;
}
const p = (k: number) => ((hit[k] / y.length) * 100).toFixed(1) + '%';
console.log(`${split}: n=${y.length} top1=${p(1)} top3=${p(3)} top5=${p(5)} flagged-as-not-food=${nonFood}`);
