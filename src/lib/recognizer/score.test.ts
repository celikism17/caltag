import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePrototypes, decodeTextEmbeddings, normalize, scoreImage, type Prototypes, type TextEmbeddings } from './score';
import { BUILTIN_IDS } from '../../data/foods';

const unit = (i: number, dim = 4) => { const v = new Float32Array(dim); v[i] = 1; return v; };

const text: TextEmbeddings = {
  ids: ['b-pizza', 'b-lahmacun', 'b-salad', 'nonfood-0'],
  vectors: [unit(0), unit(1), unit(2), unit(3)],
  logitScale: 100,
};

describe('scoreImage', () => {
  it('ranks by cosine similarity and returns probabilities that sum to ~1', () => {
    const r = scoreImage(normalize(new Float32Array([0.9, 0.3, 0.1, 0])), text, null, 3);
    expect(r.suggestions.map((s) => s.id)).toEqual(['b-pizza', 'b-lahmacun', 'b-salad']);
    expect(r.suggestions.reduce((a, s) => a + s.prob, 0)).toBeCloseTo(1, 5);
    expect(r.nonFood).toBe(false);
  });

  it('flags non-food photos but still returns food suggestions', () => {
    const r = scoreImage(new Float32Array([0.1, 0, 0, 1]), text, null, 2);
    expect(r.nonFood).toBe(true);
    expect(r.suggestions).toHaveLength(2);
    expect(r.suggestions.every((s) => !s.id.startsWith('nonfood'))).toBe(true);
  });

  it('prototype boost only fires above the similarity threshold (tau)', () => {
    const protos: Prototypes = { k: 1, tau: 0.9, beta: 300, foodIds: ['b-lahmacun'], labels: Int32Array.from([0]), vectors: [normalize(new Float32Array([0.6, 0.8, 0, 0]))] };
    // Looks like pizza and only loosely like the lahmacun example (cos 0.6 < tau) → pizza stays first
    const pizzaLike = normalize(new Float32Array([1, 0.05, 0, 0]));
    expect(scoreImage(pizzaLike, text, protos).suggestions[0].id).toBe('b-pizza');
    // Nearly identical to the lahmacun example photo (cos ≈ 0.99 > tau) → lahmacun wins
    const lahmacunLike = normalize(new Float32Array([0.62, 0.79, 0, 0]));
    expect(scoreImage(lahmacunLike, text, protos).suggestions[0].id).toBe('b-lahmacun');
  });
});

describe('shipped model data', () => {
  const textJson = JSON.parse(readFileSync('public/models/food-embeddings.json', 'utf8'));
  const protoJson = JSON.parse(readFileSync('public/models/food-prototypes.json', 'utf8'));

  it('has one unit-length 512-d embedding for every built-in food', () => {
    const t = decodeTextEmbeddings(textJson);
    const foodIds = t.ids.filter((id) => !id.startsWith('nonfood'));
    expect(new Set(foodIds)).toEqual(BUILTIN_IDS);
    for (const v of t.vectors) {
      expect(v.length).toBe(512);
      expect(Math.hypot(...v)).toBeCloseTo(1, 3);
    }
  });

  it('prototypes decode to ~unit vectors and point at existing foods', () => {
    const p = decodePrototypes(protoJson);
    expect(p.vectors.length).toBe(p.labels.length);
    for (const v of p.vectors) expect(Math.hypot(...v)).toBeGreaterThan(0.95);
    for (const id of p.foodIds) expect(BUILTIN_IDS.has(id)).toBe(true);
    expect(p.foodIds).toHaveLength(25);
  });
});
