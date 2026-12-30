![pwgen — Gerador de Senhas](.github/banner.png)

# pwgen — Gerador de Senhas

[![Testes](https://github.com/CodeWhispering/password-generator/actions/workflows/testes.yml/badge.svg)](https://github.com/CodeWhispering/password-generator/actions/workflows/testes.yml)

Gerador de senhas que roda 100% no navegador, com **aleatoriedade criptográfica**, **sorteio sem viés** e **cálculo exato de entropia**, inclusive quando a senha precisa ter ao menos um caractere de cada tipo.

![Gerador de senhas — desktop](screenshots/desktop.png)

## O problema

Muitos geradores de senha em JavaScript têm falhas sutis:

1. Usam `Math.random()`, que **não é criptograficamente seguro**.
2. Mesmo com `crypto.getRandomValues`, fazem `valor % n`, o que gera **viés de módulo** (alguns caracteres saem mais que outros).
3. Para garantir "um de cada tipo", sorteiam um caractere de cada grupo e embaralham, o que **distorce a distribuição**. Depois mostram uma entropia calculada como `L · log₂(N)`, que **superestima** a força real.

Este projeto resolve os três pontos e mostra a força da senha com números que podem ser verificados.

## Funcionalidades

- Senhas de **4 a 128 caracteres** com minúsculas, maiúsculas, números e símbolos
- Regra "ao menos um de cada tipo" **sem distorcer a distribuição**
- Opção para evitar caracteres ambíguos (`I l 1 | O 0 o`) e lista de exclusão personalizada
- Conjunto de símbolos sem aspas, crase, barra invertida e espaço, que costumam quebrar shells, CSV e JSON
- **Medidor de força**: entropia em bits, classificação e tempo médio de força bruta offline
- Realce de sintaxe na senha (maiúsculas, números e símbolos em cores diferentes) para facilitar a leitura
- **Geração em lote** (5, 10 ou 20 senhas), com cópia individual ou de todas
- Atalhos: **R** gera outra, **C** copia
- Mensagens de erro claras (nenhum tipo selecionado, grupo esvaziado pela exclusão, tamanho insuficiente)
- **Privacidade**: nenhuma senha é enviada ou salva; só as opções ficam no `localStorage`

## Tecnologias

- **JavaScript (ES Modules)**, sem framework
- **Web Crypto API** (`crypto.getRandomValues`)
- **BigInt**, para a contagem exata de combinações
- **Vite** e **Vitest**
- Clipboard API, HTML5 e CSS3

## Como funciona

### 1. Sorteio sem viés (`src/random.js`)

Para sortear um índice em `[0, n)` a partir de um inteiro de 32 bits, valores acima do maior múltiplo de `n` que cabe em 2³² são **descartados** (amostragem por rejeição). Assim todo índice tem exatamente a mesma probabilidade:

```js
const limit = 2 ** 32 - (2 ** 32 % max);
do { value = nextUint32(); } while (value >= limit);
return value % max;
```

### 2. "Um de cada tipo" sem distorção (`src/generator.js`)

A senha é sorteada do conjunto completo e **rejeitada** se não tiver todos os tipos. O resultado é uniforme sobre o conjunto de senhas válidas. Mesmo no pior caso permitido (4 caracteres e 4 tipos), o número médio de tentativas é baixo.

### 3. Entropia exata (`src/entropy.js`)

Com a regra ativa, o número de senhas possíveis é calculado por **inclusão-exclusão**:

```
válidas = Σ_{S ⊆ grupos} (−1)^|S| · (N − |∪S|)^L
```

O valor passa facilmente de 2⁷⁰⁰, por isso o cálculo usa `BigInt`, e o log₂ é extraído dos bits mais significativos. Os testes conferem a fórmula com uma **contagem por força bruta** em casos pequenos.

### Classificação

| Entropia | Classificação |
|---|---|
| < 36 bits | Muito fraca |
| 36–59 bits | Fraca |
| 60–79 bits | Razoável |
| 80–99 bits | Forte |
| ≥ 100 bits | Muito forte |

O tempo de força bruta considera 10 bilhões de tentativas por segundo (GPU contra um hash rápido) e a média de metade do espaço testado.

## Estrutura

```
password-generator/
├── index.html
├── public/favicon.svg
├── src/
│   ├── random.js      # Inteiros uniformes e embaralhamento seguros
│   ├── generator.js   # Grupos, validação e geração
│   ├── entropy.js     # Contagem exata, entropia, força e tempo estimado
│   ├── main.js        # Interface
│   └── style.css
├── tests/
└── screenshots/
```

## Instalação

> **No Windows:** dois cliques em `iniciar.bat` instalam as dependências (só na primeira vez) e abrem o projeto.

Requisitos: **Node.js 20+** e npm.

```bash
git clone https://github.com/CodeWhispering/password-generator.git
cd password-generator
npm install
```

## Execução

```bash
npm run dev       # http://localhost:5173
npm run build
npm run preview
```

> A Web Crypto API exige contexto seguro: funciona em `localhost` e em sites HTTPS.

## Testes

```bash
npm test
```

Destaques da suíte:

- **Viés**: uma fonte de números falsa prova que o valor que causaria viés é descartado
- **Uniformidade**: teste qui-quadrado com 100 mil sorteios
- **Entropia**: inclusão-exclusão comparada com contagem por força bruta
- **Geração**: tamanho, grupos, regra "um de cada", ambíguos, exclusões, lote sem repetição
- **Validação**: limites de tamanho, nenhum grupo, grupo esvaziado, tamanho menor que o número de tipos

## Exemplos de uso

| Configuração | Entropia | Classificação |
|---|---|---|
| 8 números | 26,6 bits | Muito fraca |
| 12 caracteres, todos os tipos | ~77 bits | Razoável |
| 20 caracteres, todos os tipos | ~129 bits | Muito forte |

## Capturas de tela

| Mobile | Validação |
|---|---|
| ![Mobile](screenshots/mobile.png) | ![Erro](screenshots/error-state.png) |

## Licença

MIT
