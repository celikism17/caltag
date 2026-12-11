/**
 * Shared helpers for the on-device food recognizer (build-time only; runs in Node via vite-node).
 * Model: OpenAI CLIP ViT-B/32 (MIT license), ONNX export by Xenova on Hugging Face.
 */
import { AutoTokenizer, CLIPTextModelWithProjection, env } from '@huggingface/transformers';
import { builtinFoods } from '../src/data/foods';
import { setLang } from '../src/i18n';

export const MODEL_ID = 'Xenova/clip-vit-base-patch32';
env.allowLocalModels = false;

/** Turns "Menemen (eggs with tomato & pepper)" into "menemen, eggs with tomato & pepper" */
export function promptName(name: string): string {
  return name.replace(/\s*\(([^)]*)\)\s*/g, ', $1').replace(/,\s*$/, '').trim();
}

export const TEMPLATES = [
  'a photo of {}, a type of food.',
  'a close-up photo of {}.',
  'a photo of {} served on a plate.',
];

/** Things that are clearly not a meal; if one of these wins, the photo is treated as "no food found". */
export const NON_FOOD = [
  'a photo of a person', 'a selfie', 'a photo of a dog or a cat', 'a photo of a room', 'a photo of a car',
  'a screenshot of text', 'a photo of a landscape', 'a photo of an empty plate', 'a blurry photo', 'a photo of a document',
];

export function foodPrompts(): { id: string; prompts: string[] }[] {
  setLang('en');
  const en = builtinFoods();
  setLang('tr');
  const tr = new Map(builtinFoods().map((f) => [f.id, f.name]));
  setLang('en');
  return en.map((f) => {
    const names = [promptName(f.name)];
    const trName = promptName(tr.get(f.id) ?? '');
    // Turkish dish names (e.g. "lahmacun") help CLIP; skip when identical to English
    if (trName && trName.toLowerCase() !== names[0].toLowerCase()) names.push(`${trName}, a Turkish dish`);
    return { id: f.id, prompts: names.flatMap((n) => TEMPLATES.map((tpl) => tpl.replace('{}', n))) };
  });
}

let tok: Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>> | null = null;
let textModel: Awaited<ReturnType<typeof CLIPTextModelWithProjection.from_pretrained>> | null = null;

/** Mean of the normalized embeddings of all prompts, re-normalized (prompt ensembling). */
export async function embedTexts(prompts: string[]): Promise<Float32Array> {
  tok ??= await AutoTokenizer.from_pretrained(MODEL_ID);
  textModel ??= await CLIPTextModelWithProjection.from_pretrained(MODEL_ID, { dtype: 'fp32' });
  const inputs = tok(prompts, { padding: true, truncation: true });
  const { text_embeds } = await textModel(inputs);
  const dim = text_embeds.dims[1];
  const data = text_embeds.data as Float32Array;
  const out = new Float32Array(dim);
  for (let i = 0; i < prompts.length; i++) {
    const row = data.subarray(i * dim, (i + 1) * dim);
    const n = Math.hypot(...row);
    for (let j = 0; j < dim; j++) out[j] += row[j] / n;
  }
  const n = Math.hypot(...out);
  for (let j = 0; j < dim; j++) out[j] /= n;
  return out;
}
