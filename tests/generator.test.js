import { describe, it, expect } from 'vitest';
import {
  generatePassword,
  generateMany,
  buildGroups,
  validateOptions,
  classifyChar,
  CHARSETS,
  AMBIGUOUS,
  DEFAULT_OPTIONS,
  OptionsError,
} from '../src/generator.js';

const only = (patch) => ({
  ...DEFAULT_OPTIONS,
  lower: false,
  upper: false,
  digits: false,
  symbols: false,
  requireEach: false,
  ...patch,
});

describe('generatePassword', () => {
  it('respeita o tamanho', () => {
    for (const length of [4, 20, 128]) {
      expect(generatePassword({ ...DEFAULT_OPTIONS, length })).toHaveLength(length);
    }
  });

  it('usa apenas os grupos selecionados', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generatePassword(only({ digits: true, length: 30 }))).toMatch(/^[0-9]{30}$/);
      expect(generatePassword(only({ lower: true, upper: true, length: 30 }))).toMatch(/^[a-zA-Z]{30}$/);
    }
  });

  it('inclui todos os tipos quando exigido, mesmo em senhas curtas', () => {
    for (let i = 0; i < 300; i += 1) {
      const password = generatePassword({ ...DEFAULT_OPTIONS, length: 4, requireEach: true });
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[0-9]/);
      expect([...password].some((c) => CHARSETS.symbols.chars.includes(c))).toBe(true);
    }
  });

  it('evita caracteres ambíguos', () => {
    const options = { ...DEFAULT_OPTIONS, length: 128, excludeAmbiguous: true };
    for (let i = 0; i < 30; i += 1) {
      const password = generatePassword(options);
      for (const char of AMBIGUOUS) expect(password).not.toContain(char);
    }
  });

  it('respeita a lista de exclusão personalizada', () => {
    const options = { ...DEFAULT_OPTIONS, length: 128, exclude: 'aeiou{}' };
    for (let i = 0; i < 30; i += 1) expect(generatePassword(options)).not.toMatch(/[aeiou{}]/);
  });

  it('usa todo o alfabeto disponível ao longo de muitas senhas', () => {
    const seen = new Set();
    for (let i = 0; i < 200; i += 1) for (const char of generatePassword(only({ digits: true, length: 20 }))) seen.add(char);
    expect(seen.size).toBe(10);
  });
});

describe('validação', () => {
  it('rejeita tamanhos fora do limite', () => {
    for (const length of [3, 129, 10.5, NaN]) {
      expect(() => validateOptions({ ...DEFAULT_OPTIONS, length })).toThrow(/tamanho deve ser/);
    }
  });

  it('exige ao menos um grupo', () => {
    expect(() => generatePassword(only({}))).toThrow('Selecione ao menos um tipo de caractere');
  });

  it('acusa quando a exclusão esvazia um grupo', () => {
    expect(() => generatePassword(only({ digits: true, exclude: '0123456789' }))).toThrow(/Números/);
  });

  it('exige tamanho suficiente para incluir todos os tipos', () => {
    expect(() =>
      validateOptions({ ...DEFAULT_OPTIONS, length: 3, requireEach: true }),
    ).toThrow(OptionsError);
  });
});

describe('generateMany', () => {
  it('gera a quantidade pedida, sem repetições', () => {
    const passwords = generateMany(DEFAULT_OPTIONS, 20);
    expect(passwords).toHaveLength(20);
    expect(new Set(passwords).size).toBe(20);
  });

  it('valida a quantidade', () => {
    expect(() => generateMany(DEFAULT_OPTIONS, 0)).toThrow(OptionsError);
    expect(() => generateMany(DEFAULT_OPTIONS, 21)).toThrow(OptionsError);
  });
});

describe('buildGroups', () => {
  it('aplica exclusões a cada grupo', () => {
    const groups = buildGroups(only({ digits: true, excludeAmbiguous: true }));
    expect(groups).toEqual([{ key: 'digits', chars: '23456789' }]);
  });

  it('os grupos são disjuntos (condição para o cálculo de entropia)', () => {
    const all = Object.values(CHARSETS).flatMap((set) => [...set.chars]);
    expect(new Set(all).size).toBe(all.length);
  });

  it('o conjunto de símbolos não tem caracteres problemáticos em shell/CSV/JSON', () => {
    expect(CHARSETS.symbols.chars).not.toMatch(/["'`\\\s]/);
  });
});

describe('classifyChar', () => {
  it('classifica cada tipo', () => {
    expect(['a', 'Z', '7', '#'].map(classifyChar)).toEqual(['lower', 'upper', 'digit', 'symbol']);
  });
});
