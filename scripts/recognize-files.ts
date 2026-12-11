/** Runs the full recognizer pipeline (same model + scorer as the app) on image files and prints the top-3 ids. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { decodePrototypes, decodeTextEmbeddings, scoreImage } from '../src/lib/recognizer/score';
import { MODEL_DTYPE, MODEL_ID } from '../src/lib/recognizer/model-id';

const dir = process.argv[2];
const text = decodeTextEmbeddings(JSON.parse(readFileSync('public/models/food-embeddings.json', 'utf8')));
const protos = decodePrototypes(JSON.parse(readFileSync('public/models/food-prototypes.json', 'utf8')));
const processor = await AutoProcessor.from_pretrained(MODEL_ID);
const model = await CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype: MODEL_DTYPE });
const out: Record<string, string[]> = {};
for (const f of readdirSync(dir).sort()) {
  const { image_embeds } = await model(await processor(await RawImage.read(join(dir, f))));
  out[f] = scoreImage(new Float32Array(image_embeds.data as Float32Array), text, protos, 3).suggestions.map((s) => s.id);
}
console.log(JSON.stringify(out));
