import { createRandom } from './random.js';

export const CHARSETS = {
  lower: { label: 'Minúsculas', sample: 'a-z', chars: 'abcdefghijklmnopqrstuvwxyz' },
  upper: { label: 'Maiúsculas', sample: 'A-Z', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  digits: { label: 'Números', sample: '0-9', chars: '0123456789' },
  // Sem aspas, crase, barra invertida e espaço: evitam problemas em shells, CSV e JSON.
  symbols: { label: 'Símbolos', sample: '!@#$…', chars: '!@#$%^&*()-_=+[]{};:,.<>?/~' },
};

/** Caracteres fáceis de confundir visualmente. */
export const AMBIGUOUS = 'Il1|O0o';

export const LIMITS = { minLength: 4, maxLength: 128, maxCount: 20 };

export const DEFAULT_OPTIONS = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: false,
  exclude: '',
  requireEach: true,
};

export class OptionsError extends Error {
  constructor(message) {
    super(message);
    this.name = 'OptionsError';
  }
}

/**
 * Monta os grupos de caracteres efetivos (já sem os excluídos).
 * @returns {{ key: string, chars: string }[]}
 */
export function buildGroups(options) {
  const excluded = new Set([...(options.excludeAmbiguous ? AMBIGUOUS : ''), ...(options.exclude ?? '')]);
  return Object.entries(CHARSETS)
    .filter(([key]) => options[key])
    .map(([key, set]) => ({ key, chars: [...set.chars].filter((char) => !excluded.has(char)).join('') }));
}

/** Valida as opções e devolve os grupos prontos para uso. */
export function validateOptions(options) {
  const { length } = options;
  if (!Number.isInteger(length) || length < LIMITS.minLength || length > LIMITS.maxLength) {
    throw new OptionsError(`O tamanho deve ser um inteiro entre ${LIMITS.minLength} e ${LIMITS.maxLength}`);
  }

  const groups = buildGroups(options);
  if (groups.length === 0) throw new OptionsError('Selecione ao menos um tipo de caractere');

  const empty = groups.find((group) => group.chars.length === 0);
  if (empty) {
    throw new OptionsError(`Todos os caracteres de "${CHARSETS[empty.key].label}" foram excluídos`);
  }

  if (options.requireEach && groups.length > length) {
    throw new OptionsError(`São necessários ao menos ${groups.length} caracteres para incluir todos os tipos`);
  }

  return groups;
}

const MAX_ATTEMPTS = 10_000;

/**
 * Gera uma senha uniformemente distribuída.
 *
 * Com `requireEach`, sorteia senhas do conjunto completo e rejeita as que não
 * contêm todos os tipos. Diferente de "um de cada + resto aleatório + embaralhar",
 * isso mantém a distribuição uniforme sobre as senhas válidas, e a entropia
 * calculada em entropy.js continua exata.
 */
export function generatePassword(options, random = createRandom()) {
  const groups = validateOptions(options);
  const pool = groups.map((group) => group.chars).join('');

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let password = '';
    for (let i = 0; i < options.length; i += 1) password += random.pick(pool);
    if (!options.requireEach || groups.every((group) => [...group.chars].some((c) => password.includes(c)))) {
      return password;
    }
  }

  // Só acontece com restrições extremas (ex.: 4 caracteres e grupos reduzidos a 1 símbolo).
  throw new OptionsError('Não foi possível gerar uma senha com essas restrições');
}

export function generateMany(options, count, random = createRandom()) {
  if (!Number.isInteger(count) || count < 1 || count > LIMITS.maxCount) {
    throw new OptionsError(`A quantidade deve ser entre 1 e ${LIMITS.maxCount}`);
  }
  return Array.from({ length: count }, () => generatePassword(options, random));
}

/** Classifica cada caractere, para colorir a senha na interface. */
export function classifyChar(char) {
  if (/[a-z]/.test(char)) return 'lower';
  if (/[A-Z]/.test(char)) return 'upper';
  if (/[0-9]/.test(char)) return 'digit';
  return 'symbol';
}
