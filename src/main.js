import './style.css';
import {
  CHARSETS,
  DEFAULT_OPTIONS,
  LIMITS,
  buildGroups,
  generatePassword,
  generateMany,
  classifyChar,
  validateOptions,
  OptionsError,
} from './generator.js';
import { entropyBits, strength, crackSeconds, formatDuration } from './entropy.js';

const STORAGE_KEY = 'password-generator:options:v1';
const $ = (selector) => document.querySelector(selector);

const el = {
  password: $('#password'),
  copy: $('#copy'),
  regenerate: $('#regenerate'),
  error: $('#error'),
  meter: $('#meter'),
  strength: $('#strength'),
  entropy: $('#entropy'),
  crack: $('#crack'),
  lengthRange: $('#length-range'),
  lengthNumber: $('#length-number'),
  sets: $('#sets'),
  requireEach: $('#requireEach'),
  excludeAmbiguous: $('#excludeAmbiguous'),
  exclude: $('#exclude'),
  count: $('#count'),
  batchGenerate: $('#batch-generate'),
  batchCopy: $('#batch-copy'),
  batchList: $('#batch-list'),
  batchEmpty: $('#batch-empty'),
  toast: $('#toast'),
};

let options = loadOptions();
let current = '';
let batch = [];
let toastTimer;

/* ---------- Opções ---------- */

function loadOptions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const merged = { ...DEFAULT_OPTIONS };
    for (const key of Object.keys(DEFAULT_OPTIONS)) {
      if (typeof saved[key] === typeof DEFAULT_OPTIONS[key]) merged[key] = saved[key];
    }
    merged.length = Math.min(LIMITS.maxLength, Math.max(LIMITS.minLength, Math.round(merged.length)));
    return merged;
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

function saveOptions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Sem persistência: as opções valem só para esta sessão.
  }
}

function buildSetToggles() {
  const toggles = Object.entries(CHARSETS).map(([key, set]) => {
    const label = document.createElement('label');
    label.className = 'check';
    label.innerHTML = `
      <input type="checkbox" data-set="${key}" />
      <span class="check__box" aria-hidden="true"></span>
      <span>${set.label.toLowerCase()} <code></code></span>`;
    label.querySelector('code').textContent = set.sample;
    return label;
  });
  el.sets.append(...toggles);
}

function syncControls() {
  el.lengthRange.value = options.length;
  el.lengthNumber.value = options.length;
  el.lengthRange.style.setProperty('--fill', `${((options.length - LIMITS.minLength) / (LIMITS.maxLength - LIMITS.minLength)) * 100}%`);
  for (const input of el.sets.querySelectorAll('[data-set]')) input.checked = options[input.dataset.set];
  el.requireEach.checked = options.requireEach;
  el.excludeAmbiguous.checked = options.excludeAmbiguous;
  el.exclude.value = options.exclude;
}

/* ---------- Renderização ---------- */

function renderPassword(password) {
  const fragment = document.createDocumentFragment();
  for (const char of password) {
    const span = document.createElement('span');
    span.className = `ch ch--${classifyChar(char)}`;
    span.textContent = char;
    fragment.append(span);
  }
  el.password.replaceChildren(fragment);
  el.password.classList.remove('password--flash');
  void el.password.offsetWidth;
  el.password.classList.add('password--flash');
}

function renderMeter() {
  const groups = buildGroups(options);
  const bits = entropyBits(
    groups.map((group) => group.chars.length),
    options.length,
    options.requireEach,
  );
  const level = strength(bits);
  el.meter.dataset.level = level.key;
  el.strength.textContent = level.label.toLowerCase();
  el.entropy.textContent = `${bits.toFixed(1).replace('.', ',')} bits`;
  el.crack.textContent = formatDuration(crackSeconds(bits));
}

function setDisabled(disabled) {
  el.copy.disabled = disabled;
  el.regenerate.disabled = disabled;
  el.batchGenerate.disabled = disabled;
  el.password.classList.toggle('password--disabled', disabled);
}

function regenerate() {
  try {
    validateOptions(options);
    current = generatePassword(options);
    el.error.textContent = '';
    setDisabled(false);
    renderPassword(current);
    renderMeter();
  } catch (error) {
    if (!(error instanceof OptionsError)) throw error;
    current = '';
    el.error.textContent = error.message;
    el.password.textContent = '—';
    el.meter.dataset.level = 'none';
    el.strength.textContent = '—';
    el.entropy.textContent = '—';
    el.crack.textContent = '—';
    setDisabled(true);
  }
}

function renderBatch() {
  el.batchList.replaceChildren(
    ...batch.map((password, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'batch__item';
      button.dataset.index = index;
      button.setAttribute('aria-label', `Copiar senha ${index + 1}`);
      button.textContent = password;
      item.append(button);
      return item;
    }),
  );
  el.batchEmpty.hidden = batch.length > 0;
  el.batchCopy.disabled = batch.length === 0;
}

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.add('toast--visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('toast--visible'), 1800);
}

async function copyText(text, message) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showToast('Não foi possível copiar; selecione o texto manualmente.');
  }
}

/* ---------- Eventos ---------- */

function updateOptions(patch) {
  options = { ...options, ...patch };
  saveOptions();
  syncControls();
  regenerate();
  if (batch.length) batch = [];
  renderBatch();
}

el.lengthRange.addEventListener('input', () => updateOptions({ length: Number(el.lengthRange.value) }));

el.lengthNumber.addEventListener('change', () => {
  const value = Math.round(Number(el.lengthNumber.value));
  const clamped = Number.isFinite(value) ? Math.min(LIMITS.maxLength, Math.max(LIMITS.minLength, value)) : options.length;
  updateOptions({ length: clamped });
});

el.sets.addEventListener('change', (event) => {
  const key = event.target.dataset.set;
  if (key) updateOptions({ [key]: event.target.checked });
});

el.requireEach.addEventListener('change', () => updateOptions({ requireEach: el.requireEach.checked }));
el.excludeAmbiguous.addEventListener('change', () => updateOptions({ excludeAmbiguous: el.excludeAmbiguous.checked }));

let excludeTimer;
el.exclude.addEventListener('input', () => {
  clearTimeout(excludeTimer);
  excludeTimer = setTimeout(() => updateOptions({ exclude: el.exclude.value }), 250);
});

el.copy.addEventListener('click', () => copyText(current, 'Senha copiada'));
el.regenerate.addEventListener('click', regenerate);
el.password.addEventListener('click', () => copyText(current, 'Senha copiada'));

el.batchGenerate.addEventListener('click', () => {
  try {
    batch = generateMany(options, Number(el.count.value));
    renderBatch();
  } catch (error) {
    if (!(error instanceof OptionsError)) throw error;
    el.error.textContent = error.message;
  }
});

el.batchCopy.addEventListener('click', () => copyText(batch.join('\n'), `${batch.length} senhas copiadas`));

el.batchList.addEventListener('click', (event) => {
  const item = event.target.closest('[data-index]');
  if (item) copyText(batch[Number(item.dataset.index)], `Senha ${Number(item.dataset.index) + 1} copiada`);
});

// Atalhos: R gera outra, C copia (ignorados enquanto se digita em um campo).
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest('input, select, textarea')) return;
  const key = event.key.toLowerCase();
  if (key === 'r' && !el.regenerate.disabled) {
    event.preventDefault();
    regenerate();
  } else if (key === 'c' && current) {
    event.preventDefault();
    copyText(current, 'Senha copiada');
  }
});

/* ---------- Início ---------- */

buildSetToggles();
syncControls();
regenerate();
renderBatch();
