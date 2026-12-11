/**
 * Measures recognition accuracy on the TurkishFoods-25 test split (Apache-2.0, 1,147 photos).
 * Usage: vite-node scripts/eval-food-recognition.ts <image-dir> [q8|q4|fp32]
 * File names look like "<label>__<n>.jpg".
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { MODEL_ID } from './clip-common';

const dir = process.argv[2];
const dtype = (process.argv[3] ?? 'q8') as 'q8' | 'q4' | 'fp32';

/** Dataset label → acceptable Caltag food ids */
const MAP: Record<string, string[]> = {
  asure: ['b-asure'], baklava: ['b-baklava'], biber_dolmasi: ['b-dolma-biber-etli'], borek: ['b-borek-su-boregi', 'b-pogaca-peynirli'],
  cig_kofte: ['b-cig-kofte'], enginar: ['b-enginar-zeytinyagli'], et_sote: ['b-et-sote', 'b-tavuk-sote'], gozleme: ['b-gozleme-peynirli'],
  hamsi: ['b-hamsi-tava'], hunkar_begendi: ['b-hunkar-begendi'], icli_kofte: ['b-icli-kofte'], ispanak: ['b-ispanak-pismis'],
  izmir_kofte: ['b-izmir-kofte'], karniyarik: ['b-karniyarik'], kebap: ['b-adana-kebap', 'b-tavuk-sis', 'b-doner-et', 'b-doner-tavuk', 'b-iskender-kebap', 'b-kofte-izgara'],
  kisir: ['b-kisir'], kuru_fasulye: ['b-kuru-fasulye-yemegi'], lahmacun: ['b-lahmacun'], lokum: ['b-lokum'], manti: ['b-manti'],
  mucver: ['b-mucver'], pirinc_pilavi: ['b-pirinc-pilavi'], simit: ['b-simit'], taze_fasulye: ['b-taze-fasulye-zeytinyagli'],
  yaprak_sarma: ['b-yaprak-sarma-zeytinyagli'],
};

const emb = JSON.parse(readFileSync('public/models/food-embeddings.json', 'utf8')) as { rows: { id: string; v: string }[] };
const ids = emb.rows.map((r) => r.id);
for (const allowed of Object.values(MAP)) for (const id of allowed) if (!ids.includes(id)) throw new Error('unknown id ' + id);
const vecs = emb.rows.map((r) => { const b = Buffer.from(r.v, 'base64'); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); });

const processor = await AutoProcessor.from_pretrained(MODEL_ID);
const model = await CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype });

const per: Record<string, { n: number; top1: number; top3: number; top5: number; nonfood: number }> = {};
const files = readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f));
const t0 = Date.now();
for (const f of files) {
  const label = f.split('__')[0];
  const image = await RawImage.read(join(dir, f));
  const { image_embeds } = await model(await processor(image));
  const v = image_embeds.data as Float32Array;
  const n = Math.hypot(...v);
  const scores = vecs.map((t, i) => { let s = 0; for (let j = 0; j < t.length; j++) s += t[j] * v[j]; return [s / n, i] as const; });
  scores.sort((a, b) => b[0] - a[0]);
  const ranked = scores.map(([, i]) => ids[i]);
  const foodsOnly = ranked.filter((id) => !id.startsWith('nonfood'));
  const ok = MAP[label];
  const s = (per[label] ??= { n: 0, top1: 0, top3: 0, top5: 0, nonfood: 0 });
  s.n++;
  if (ranked[0].startsWith('nonfood')) s.nonfood++;
  if (ok.includes(foodsOnly[0])) s.top1++;
  if (foodsOnly.slice(0, 3).some((id) => ok.includes(id))) s.top3++;
  if (foodsOnly.slice(0, 5).some((id) => ok.includes(id))) s.top5++;
}
const tot = Object.values(per).reduce((a, s) => ({ n: a.n + s.n, top1: a.top1 + s.top1, top3: a.top3 + s.top3, top5: a.top5 + s.top5, nonfood: a.nonfood + s.nonfood }), { n: 0, top1: 0, top3: 0, top5: 0, nonfood: 0 });
const pct = (x: number, n: number) => ((x / n) * 100).toFixed(1).padStart(5) + '%';
console.log(`model ${MODEL_ID} dtype=${dtype}  images=${tot.n}  ${((Date.now() - t0) / tot.n).toFixed(0)} ms/image`);
console.log('label'.padEnd(16), ' n  ', 'top1  ', 'top3  ', 'top5  ', 'nonfood');
for (const [k, s] of Object.entries(per).sort((a, b) => a[1].top3 / a[1].n - b[1].top3 / b[1].n)) {
  console.log(k.padEnd(16), String(s.n).padStart(3), pct(s.top1, s.n), pct(s.top3, s.n), pct(s.top5, s.n), String(s.nonfood).padStart(4));
}
console.log('TOTAL'.padEnd(16), String(tot.n).padStart(3), pct(tot.top1, tot.n), pct(tot.top3, tot.n), pct(tot.top5, tot.n), String(tot.nonfood).padStart(4));
