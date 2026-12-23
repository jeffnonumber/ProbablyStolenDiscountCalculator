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

let results = [];
let selected = null;

function label({ kind, rate }) {
  if (kind === 'base') return 'No bargain';
  return rate + '% ' + kind;
}

// Create stable buttons once so comparisons never steal keyboard focus.
const rows = offers.map((offer, index) => {
  const row = table.insertRow();
  row.className = offer.kind;
  const title = document.createElement('th');
  title.scope = 'row';
  const button = document.createElement('button');
  button.setAttribute('aria-controls', 'breakdown');
  const conditional = offer.kind === 'markup' ? '<small>if accepted</small>' : '';
  button.innerHTML = '<span class="symbol" aria-hidden="true"></span><span>' +
    label(offer) + conditional + '<span class="award"></span></span>';
  title.append(button);
  row.append(title);
  const cells = ['Adjusted goods value', 'Adjusted customer budget', 'Max payout', 'Change in max payout']
    .map(name => {
      const cell = row.insertCell();
      cell.dataset.title = name;
      return cell;
    });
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
    details.textContent = 'Select an offer to check how much budget is left or how far the sale goes over.';
    return;
  }

  const { price, limit, balance } = result;
  const name = document.createElement('p');
  name.textContent = 'Selected · ' + label(offers[selected]) +
    (offers[selected].kind === 'markup' ? ' if accepted' : '');
  const status = document.createElement('strong');
  status.className = balance < 0n ? 'loss' : 'gain';
  status.textContent = balance < 0n ? amount(-balance) + ' over budget'
    : balance > 0n ? amount(balance) + ' left to spend' : 'Exact fit';
  const info = document.createElement('p');
  info.textContent = 'Goods cost ' + amount(price) + ' against a budget of ' + amount(limit) + '.';
  if (balance < 0n) info.textContent += ' Confirming can transfer goods without full payment.';
  details.replaceChildren(name, status, info);
}

function render() {
  const values = fields.map(field => {
    const n = parseCredits(field.value);
    const invalid = n === null && field.value.trim() !== '';
    field.setAttribute('aria-invalid', String(invalid));
    get(field.id + '-error').textContent = invalid ? 'Use whole credits, zero or above.' : '';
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
    award.textContent = result?.bestGuaranteed ? 'Best guaranteed cash'
      : result?.bestIfAccepted ? 'Best if accepted' : '';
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

  get('tip').textContent = !results.length
    ? 'Showing percentage adjustments. Enter both amounts to see credits.'
    : 'Actual payout may be lower if the items sold cannot exactly match the customer’s budget. ' +
      'Changes are relative to no bargain. Markups can be refused.';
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
clear();
