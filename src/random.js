/**
 * Aleatoriedade criptograficamente segura e sem viés.
 *
 * `Math.random()` não é adequado para senhas: não é criptograficamente seguro.
 * E mesmo com `crypto.getRandomValues`, fazer `valor % n` introduz viés quando
 * 2³² não é múltiplo de n. Aqui usamos amostragem por rejeição para que todo
 * índice tenha exatamente a mesma probabilidade.
 */

const UINT32_RANGE = 2 ** 32;

/** Fonte padrão: Web Crypto (navegador e Node 19+). */
export function cryptoSource(count) {
  const buffer = new Uint32Array(count);
  globalThis.crypto.getRandomValues(buffer);
  return buffer;
}

/**
 * Cria um gerador de inteiros uniformes em [0, max).
 * @param {(count: number) => Uint32Array} source função que devolve inteiros de 32 bits
 */
export function createRandom(source = cryptoSource) {
  let pool = new Uint32Array(0);
  let index = 0;

  function nextUint32() {
    if (index >= pool.length) {
      pool = source(64);
      index = 0;
    }
    return pool[index++];
  }

  function int(max) {
    if (!Number.isInteger(max) || max <= 0 || max > UINT32_RANGE) {
      throw new RangeError(`max deve ser um inteiro entre 1 e 2^32 (recebido: ${max})`);
    }
    // Maior múltiplo de max que cabe em 32 bits; valores acima dele são descartados.
    const limit = UINT32_RANGE - (UINT32_RANGE % max);
    let value;
    do {
      value = nextUint32();
    } while (value >= limit);
    return value % max;
  }

  /** Embaralhamento Fisher–Yates (in place). */
  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = int(i + 1);
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function pick(text) {
    return text[int(text.length)];
  }

  return { int, shuffle, pick };
}
