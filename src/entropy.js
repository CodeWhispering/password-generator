/**
 * Entropia e estimativa de resistência a força bruta.
 *
 * Sem a exigência de "um de cada tipo", o número de senhas possíveis é N^L.
 * Com a exigência, contamos apenas as senhas que contêm ao menos um caractere
 * de cada grupo, por inclusão-exclusão:
 *
 *   válidas = Σ_{S ⊆ grupos} (−1)^|S| · (N − |∪S|)^L
 *
 * Os números passam facilmente de 2^700, por isso usamos BigInt.
 */

/** log₂ de um BigInt positivo, com precisão de ~15 dígitos. */
export function log2BigInt(value) {
  if (typeof value !== 'bigint' || value <= 0n) throw new RangeError('Valor deve ser um BigInt positivo');
  const bits = value.toString(2).length;
  if (bits <= 53) return Math.log2(Number(value));
  const shift = BigInt(bits - 53);
  return Math.log2(Number(value >> shift)) + Number(shift);
}

/** Quantidade de senhas possíveis. `groupSizes` são os tamanhos (disjuntos) de cada grupo. */
export function countPasswords(groupSizes, length, requireEach) {
  const total = groupSizes.reduce((sum, size) => sum + size, 0);
  if (!requireEach) return BigInt(total) ** BigInt(length);

  let count = 0n;
  const subsets = 1 << groupSizes.length;
  for (let mask = 0; mask < subsets; mask += 1) {
    let removed = 0;
    let members = 0;
    groupSizes.forEach((size, index) => {
      if (mask & (1 << index)) {
        removed += size;
        members += 1;
      }
    });
    const term = BigInt(total - removed) ** BigInt(length);
    count += members % 2 === 0 ? term : -term;
  }
  return count;
}

export function entropyBits(groupSizes, length, requireEach = false) {
  const count = countPasswords(groupSizes, length, requireEach);
  return count > 0n ? log2BigInt(count) : 0;
}

export const STRENGTH_LEVELS = [
  { min: 0, key: 'very-weak', label: 'Muito fraca' },
  { min: 36, key: 'weak', label: 'Fraca' },
  { min: 60, key: 'fair', label: 'Razoável' },
  { min: 80, key: 'strong', label: 'Forte' },
  { min: 100, key: 'very-strong', label: 'Muito forte' },
];

export function strength(bits) {
  return STRENGTH_LEVELS.findLast((level) => bits >= level.min);
}

/**
 * Tempo médio para encontrar a senha testando `guessesPerSecond` combinações por segundo
 * (em média, metade do espaço precisa ser testada).
 */
export function crackSeconds(bits, guessesPerSecond = 1e10) {
  return 2 ** (bits - 1) / guessesPerSecond;
}

const UNITS = [
  { seconds: 1, one: 'segundo', many: 'segundos' },
  { seconds: 60, one: 'minuto', many: 'minutos' },
  { seconds: 3600, one: 'hora', many: 'horas' },
  { seconds: 86400, one: 'dia', many: 'dias' },
  { seconds: 31557600, one: 'ano', many: 'anos' },
];

const UNIVERSE_AGE_YEARS = 1.38e10;

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds / 31557600 > UNIVERSE_AGE_YEARS) {
    return 'mais que a idade do universo';
  }
  if (seconds < 1) return 'menos de 1 segundo';

  const unit = UNITS.findLast((candidate) => seconds >= candidate.seconds);
  const amount = seconds / unit.seconds;

  if (unit.one === 'ano' && amount >= 1000) {
    const scales = [
      [1e9, 'bilhões de anos'],
      [1e6, 'milhões de anos'],
      [1e3, 'mil anos'],
    ];
    const [divisor, label] = scales.find(([value]) => amount >= value);
    return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(amount / divisor)} ${label}`;
  }

  const rounded = Math.floor(amount);
  return `${rounded} ${rounded === 1 ? unit.one : unit.many}`;
}
