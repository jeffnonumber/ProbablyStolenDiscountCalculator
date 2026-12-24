import { translations } from './translations.js';
import { offers, compareOffers, parseCredits } from './calculator.js';

const get = id => document.getElementById(id);
const fields = [get('goods'), get('budget')];
const table = get('offers');
const details = get('details');
const breakdown = get('breakdown');
const narrow = matchMedia('(max-width: 895px)');
const formatter = new Intl.NumberFormat('en-GB');
const credits = n => formatter.format(n);
const signed = n => n > 0n ? '+' + credits(n) : credits(n).replace('-', '−');
const amount = n => credits(n) + ' CR';

const languageButton = get('language');
const preferenceKey = 'probably-stolen.discount.language';
let text;
let results = [];
let selected = null;

function label({ kind, rate }) {
  return kind === 'base' ? text.base : text[kind](rate);
}

// Create stable buttons once so comparisons never steal keyboard focus.
const rows = offers.map((offer, index) => {
  const row = table.insertRow();
  row.className = offer.kind;
  const title = document.createElement('th');
  title.scope = 'row';
  const button = document.createElement('button');
  button.setAttribute('aria-controls', 'breakdown');
  const conditional = offer.kind === 'markup' ? '<small data-i18n="conditional"></small>' : '';
  button.innerHTML = '<span class="symbol" aria-hidden="true"></span><span>' +
    '<span class="offer-label"></span>' + conditional + '<span class="award"></span></span>';
  title.append(button);
  row.append(title);
  const cells = Array.from({ length: 4 }, () => row.insertCell());
  row.addEventListener('click', () => {
    if (!results.length) return;
    selected = selected === index ? null : index;
    renderSelection();
  });
  button.addEventListener('keydown', event => {
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: offers.length - 1 }[event.key];
    if (Number.isInteger(next)) {
      event.preventDefault();
      rows[next]?.button.focus();
    }
  });
  return { row, button, cells, award: button.querySelector('.award') };
});

function initialLanguage() {
  try {
    const saved = localStorage.getItem(preferenceKey);
    if (Object.hasOwn(translations, saved)) return saved;
  } catch {
    // Storage may be blocked. The switch still works for this visit.
  }
  const locale = new Intl.Locale(navigator.language).maximize();
  return locale.language === 'zh' && locale.script === 'Hans' ? 'zh-Hans' : 'en-GB';
}

function setLanguage(language) {
  text = translations[language];
  document.documentElement.lang = language;
  document.title = text.title + ' · ' + text.brand;
  document.querySelector('meta[name="description"]').content = text.description;
  languageButton.lang = language === 'en-GB' ? 'zh-Hans' : 'en-GB';
  languageButton.querySelector('span').textContent = translations[languageButton.lang].language;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    // Only static, bundled translations include markup, never field values.
    element.innerHTML = text[element.dataset.i18n];
  }
  get('goods').placeholder = text.goodsExample;
  get('budget').placeholder = text.budgetExample;
  document.querySelector('dialog button').setAttribute('aria-label', text.close);
  const columns = ['price', 'limit', 'payout', 'change'].map(key =>
    text[key].replace('<br>', language === 'en-GB' ? ' ' : ''));
  rows.forEach(({ button, cells }, i) => {
    button.querySelector('.offer-label').textContent = label(offers[i]);
    cells.forEach((cell, j) => { cell.dataset.title = columns[j]; });
  });
  render();
}

languageButton.addEventListener('click', () => {
  const language = languageButton.lang;
  setLanguage(language);
  try {
    localStorage.setItem(preferenceKey, language);
  } catch {
    // The selected language remains active even when storage is unavailable.
  }
});

const inset = document.createElement('tr');
inset.className = 'inset';
inset.insertCell().colSpan = 5;

function renderSelection() {
  rows.forEach(({ button, row }, i) => {
    button.setAttribute('aria-pressed', String(i === selected));
    row.classList.toggle('selected', i === selected);
  });

  // On phones, keep the explanation beside the offer the player just tapped.
  if (selected !== null && narrow.matches) {
    rows[selected].row.after(inset);
    inset.cells[0].append(breakdown);
  } else if (inset.isConnected) {
    document.querySelector('main').append(breakdown);
    inset.remove();
  }

  const result = results[selected];
  if (!result) {
    details.textContent = text.select;
    return;
  }

  const { price, limit, balance } = result;
  const name = document.createElement('p');
  name.textContent = text.selected(label(offers[selected]), offers[selected].kind === 'markup');
  const status = document.createElement('strong');
  status.className = balance < 0n ? 'loss' : 'gain';
  status.textContent = balance < 0n ? text.over(amount(-balance))
    : balance > 0n ? text.left(amount(balance)) : text.exact;
  const info = document.createElement('p');
  info.textContent = text.summary(amount(price), amount(limit));
  if (balance < 0n) info.textContent += text.warning;
  details.replaceChildren(name, status, info);
}

function render() {
  const values = fields.map(field => {
    const n = parseCredits(field.value);
    const invalid = n === null && field.value.trim() !== '';
    field.setAttribute('aria-invalid', String(invalid));
    get(field.id + '-error').textContent = invalid ? text.error : '';
    return n;
  });

  results = values.includes(null) ? [] : compareOffers(...values);
  if (!results.length) selected = null;
  table.classList.toggle('preview', !results.length);
  rows.forEach(({ cells, award, button, row }, i) => {
    const result = results[i];
    const { rate, kind, budgetPercent } = offers[i];
    const [price, budget, cash, change] = cells;
    button.disabled = !result;
    award.textContent = result?.bestGuaranteed ? text.guaranteed
      : result?.bestIfAccepted ? text.bestConditional : '';
    row.classList.toggle('winner', !!award.textContent);
    if (result) {
      price.textContent = credits(result.price);
      budget.textContent = credits(result.limit);
      cash.textContent = credits(result.cash);
      change.textContent = i ? signed(result.change) : '—';
    } else {
      // Only the fixed game modifiers are visible until both values are valid.
      price.textContent = rate ? (kind === 'markup' ? '+' : '−') + rate + '%' : '—';
      budget.textContent = rate ? signed(budgetPercent) + '%' : '—';
      cash.textContent = change.textContent = '—';
    }
    change.className = result?.change > 0n ? 'gain' : result?.change < 0n ? 'loss' : '';
  });

  get('tip').textContent = results.length ? text.tip : text.preview;
  renderSelection();
}

function clear() {
  fields.forEach(field => { field.value = ''; });
  render();
}

fields.forEach(field => field.addEventListener('input', render));
get('clear').addEventListener('click', () => { clear(); fields[0].focus(); });
get('example').addEventListener('click', () => {
  fields[0].value = '1,000';
  fields[1].value = '500';
  selected = null;
  render();
});
get('help').addEventListener('click', () => get('guide-title').closest('dialog').showModal());
narrow.addEventListener('change', renderSelection);
window.addEventListener('pageshow', clear);
setLanguage(initialLanguage());
