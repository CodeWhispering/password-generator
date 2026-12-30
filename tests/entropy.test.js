import { describe, it, expect } from 'vitest';
import {
  countPasswords,
  entropyBits,
  log2BigInt,
  strength,
  crackSeconds,
  formatDuration,
} from '../src/entropy.js';

/** Conta por força bruta as senhas que contêm ao menos um caractere de cada grupo. */
function bruteForceCount(groupSizes, length) {
  const alphabet = groupSizes.flatMap((size, group) => Array.from({ length: size }, () => group));
  let count = 0;
  const total = alphabet.length ** length;
  for (let n = 0; n < total; n += 1) {
    const present = new Set();
    let rest = n;
    for (let i = 0; i < length; i += 1) {
      present.add(alphabet[rest % alphabet.length]);
      rest = Math.floor(rest / alphabet.length);
    }
    if (present.size === groupSizes.length) count += 1;
  }
  return count;
}

describe('countPasswords', () => {
  it('sem exigência, é N^L', () => {
    expect(countPasswords([26, 26, 10], 8, false)).toBe(62n ** 8n);
  });

  it.each([
    [[2, 1], 3],
    [[3, 2, 1], 4],
    [[2, 2, 2, 1], 5],
    [[4, 1], 2],
  ])('inclusão-exclusão confere com força bruta para grupos %j e tamanho %i', (sizes, length) => {
    expect(countPasswords(sizes, length, true)).toBe(BigInt(bruteForceCount(sizes, length)));
  });

  it('é zero quando o tamanho é menor que o número de grupos', () => {
    expect(countPasswords([5, 5, 5], 2, true)).toBe(0n);
  });
});

describe('entropyBits', () => {
  it('confere com L · log2(N) sem exigência', () => {
    expect(entropyBits([10], 10)).toBeCloseTo(10 * Math.log2(10), 10);
    expect(entropyBits([26, 26, 10, 27], 20)).toBeCloseTo(20 * Math.log2(89), 10);
  });

  it('com exigência, é um pouco menor que sem', () => {
    const free = entropyBits([26, 26, 10, 27], 8, false);
    const required = entropyBits([26, 26, 10, 27], 8, true);
    expect(required).toBeLessThan(free);
    expect(required).toBeGreaterThan(free - 2);
  });

  it('suporta números enormes (128 caracteres)', () => {
    expect(entropyBits([26, 26, 10, 27], 128, true)).toBeCloseTo(128 * Math.log2(89), 3);
  });
});

describe('log2BigInt', () => {
  it('é exato para potências de 2', () => {
    expect(log2BigInt(1n)).toBe(0);
    expect(log2BigInt(2n ** 500n)).toBeCloseTo(500, 9);
  });

  it('rejeita zero e negativos', () => {
    expect(() => log2BigInt(0n)).toThrow(RangeError);
    expect(() => log2BigInt(-5n)).toThrow(RangeError);
  });
});

describe('strength', () => {
  it.each([
    [20, 'very-weak'],
    [36, 'weak'],
    [59.9, 'weak'],
    [60, 'fair'],
    [80, 'strong'],
    [130, 'very-strong'],
  ])('%s bits → %s', (bits, key) => {
    expect(strength(bits).key).toBe(key);
  });
});

describe('crackSeconds e formatDuration', () => {
  it('estima o tempo médio', () => {
    expect(crackSeconds(11, 1024)).toBe(1);
  });

  it.each([
    [0.2, 'menos de 1 segundo'],
    [1, '1 segundo'],
    [59, '59 segundos'],
    [3600 * 5, '5 horas'],
    [86400 * 1.5, '1 dia'],
    [31557600 * 42, '42 anos'],
    [31557600 * 2.5e6, '3 milhões de anos'],
    [31557600 * 1e9 * 5, '5 bilhões de anos'],
    [31557600 * 1e11, 'mais que a idade do universo'],
    [Infinity, 'mais que a idade do universo'],
  ])('%s s → %s', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});
