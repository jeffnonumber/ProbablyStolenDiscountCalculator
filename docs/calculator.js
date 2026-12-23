// Every offer is made against the original basket and remaining budget.
const tiers = [
  { rate: 10, increase: 20, cut: 10 },
  { rate: 25, increase: 50, cut: 15 },
  { rate: 50, increase: 100, cut: 20 },
  { rate: 75, increase: 150, cut: 25 },
];

export const offers = [
  { kind: 'base', rate: 0, budgetPercent: 0 },
  ...tiers.map(t => ({ kind: 'discount', rate: t.rate, budgetPercent: t.increase })),
  ...tiers.map(t => ({ kind: 'markup', rate: t.rate, budgetPercent: -t.cut })),
];

export function parseCredits(input) {
  const value = input.trim();
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(value)) return null;
  return BigInt(value.replaceAll(',', ''));
}

// Non-negative operands. Keep exact half credits until rounding to even.
function percent(value, rate) {
  const scaled = value * BigInt(rate);
  const whole = scaled / 100n;
  const remainder = scaled % 100n;
  return remainder > 50n || (remainder === 50n && whole % 2n === 1n)
    ? whole + 1n : whole;
}

const min = (a, b) => a < b ? a : b;

export function compareOffers(goods, budget) {
  const baseline = min(goods, budget);
  let guaranteed = baseline;
  let conditional = 0n;
  const rows = offers.map(({ kind, rate, budgetPercent }) => {
    const markup = kind === 'markup';
    const price = percent(goods, markup ? 100 + rate : 100 - rate);
    // The game rounds the change before applying it to the original budget.
    const delta = percent(budget, Math.abs(budgetPercent));
    const limit = markup ? budget - delta : budget + delta;
    const cash = min(price, limit);
    if (markup && cash > conditional) conditional = cash;
    if (!markup && cash > guaranteed) guaranteed = cash;
    return { price, limit, cash, change: cash - baseline, balance: limit - price };
  });

  return rows.map((row, i) => ({
    ...row,
    bestGuaranteed: offers[i].kind !== 'markup' && row.cash > 0n && row.cash === guaranteed,
    bestIfAccepted: offers[i].kind === 'markup' && conditional > guaranteed && row.cash === conditional,
  }));
}
