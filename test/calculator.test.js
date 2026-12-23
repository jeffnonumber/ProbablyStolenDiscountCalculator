import test from 'node:test';
import assert from 'node:assert/strict';
import { compareOffers, parseCredits } from '../docs/calculator.js';

test('credit inputs distinguish blank, invalid, grouped and zero values', () => {
  for (const s of ['', ' ', '-1', '1.50', '12,00', '1e2', '0x10', '+3', '2 3']) {
    assert.equal(parseCredits(s), null);
  }
  assert.equal(parseCredits('0'), 0n);
  assert.equal(parseCredits(' 1,000 '), 1000n);
  assert.equal(parseCredits('9007199254740993'), 9007199254740993n);
});

test('the complete 1,000 / 500 comparison, in display order', () => {
  const rows = compareOffers(1000n, 500n);
  assert.deepEqual(rows.map(r => [r.price, r.limit, r.cash, r.change]), [
    [1000n, 500n, 500n, 0n],
    [900n, 600n, 600n, 100n],
    [750n, 750n, 750n, 250n],
    [500n, 1000n, 500n, 0n],
    [250n, 1250n, 250n, -250n],
    [1100n, 450n, 450n, -50n],
    [1250n, 425n, 425n, -75n],
    [1500n, 400n, 400n, -100n],
    [1750n, 375n, 375n, -125n],
  ]);
  assert.deepEqual(rows.slice(1, 4).map(r => r.balance), [-300n, 0n, 500n]);
  assert.deepEqual(rows.filter(r => r.bestGuaranteed), [rows[2]]);
  assert.ok(!rows.some(r => r.bestIfAccepted));
});

test('markup can beat a guaranteed sale and still leave budget', () => {
  const rows = compareOffers(400n, 1000n);
  const {price, limit, cash, change, balance} = rows[6];
  assert.deepEqual([price, limit, cash, change, balance], [500n, 850n, 500n, 100n, 350n]);
  assert.ok(rows[0].bestGuaranteed && rows[8].bestIfAccepted);
});

test('round halves to even, applying budget cuts and increases separately', () => {
  assert.equal(compareOffers(10n, 101n)[2].limit, 151n);
  assert.equal(compareOffers(10n, 15n)[5].limit, 13n);
  assert.equal(compareOffers(10n, 101n)[2].price, 8n);
  assert.equal(compareOffers(6n, 101n)[2].price, 4n);
  assert.equal(compareOffers(20n, 101n)[2].price, 15n);
});

test('selecting a second scenario never compounds the first', () => {
  const rows = compareOffers(800n, 300n);
  assert.equal(rows[2].price, 600n);
  assert.deepEqual([rows[3].price, rows[3].limit], [400n, 600n]);
});

test('show all winning ties, suppress equal markups and zero payouts', () => {
  const rows = compareOffers(5n, 10n);
  assert.deepEqual(rows.filter(r => r.bestIfAccepted), [rows[7], rows[8]]);
  const tied = compareOffers(1n, 1n);
  assert.deepEqual(tied.filter(r => r.bestGuaranteed), tied.slice(0, 3));
  assert.ok(!tied.some(r => r.bestIfAccepted));
  for (const pair of [[0n, 0n], [10n, 0n], [0n, 100n]]) {
    assert.ok(compareOffers(...pair).every(r => !r.bestGuaranteed && !r.bestIfAccepted && r.cash === 0n));
  }
});
