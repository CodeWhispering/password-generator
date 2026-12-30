import { describe, it, expect } from 'vitest';
import { createRandom } from '../src/random.js';

/** Fonte falsa que devolve uma sequência fixa de inteiros de 32 bits. */
function sequenceSource(values) {
  let i = 0;
  return (count) => Uint32Array.from({ length: count }, () => values[i++ % values.length]);
}

describe('createRandom().int', () => {
  it('fica sempre no intervalo [0, max)', () => {
    const random = createRandom();
    for (let i = 0; i < 5000; i += 1) {
      const value = random.int(7);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
    }
  });

  it('descarta valores da faixa que causaria viés', () => {
    // 2^32 % 3 === 1, então o limite é 2^32 − 1 e o valor 4294967295 precisa ser rejeitado.
    const random = createRandom(sequenceSource([4294967295, 5]));
    expect(random.int(3)).toBe(2);
  });

  it('aceita max = 1 e max = 2^32', () => {
    const random = createRandom(sequenceSource([123]));
    expect(random.int(1)).toBe(0);
    expect(random.int(2 ** 32)).toBe(123);
  });

  it('valida max', () => {
    const random = createRandom();
    for (const bad of [0, -1, 1.5, 2 ** 32 + 1, NaN]) {
      expect(() => random.int(bad)).toThrow(RangeError);
    }
  });

  it('distribui de forma aproximadamente uniforme (teste qui-quadrado)', () => {
    const random = createRandom();
    const buckets = 10;
    const draws = 100_000;
    const counts = new Array(buckets).fill(0);
    for (let i = 0; i < draws; i += 1) counts[random.int(buckets)] += 1;

    const expected = draws / buckets;
    const chiSquare = counts.reduce((sum, observed) => sum + (observed - expected) ** 2 / expected, 0);
    // 9 graus de liberdade: valor crítico para p = 0,0001 é 33,72 (falso alarme em ~1 a cada 10 mil execuções).
    expect(chiSquare).toBeLessThan(33.72);
  });
});

describe('createRandom().shuffle', () => {
  it('mantém os mesmos elementos', () => {
    const random = createRandom();
    const shuffled = random.shuffle([1, 2, 3, 4, 5, 6]);
    expect([...shuffled].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('gera todas as permutações de 3 elementos', () => {
    const random = createRandom();
    const seen = new Set();
    for (let i = 0; i < 600; i += 1) seen.add(random.shuffle(['a', 'b', 'c']).join(''));
    expect(seen.size).toBe(6);
  });
});
