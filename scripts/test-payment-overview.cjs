// Run with Node 24: node --test scripts/test-payment-overview.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { overview, stillAwaiting } = require('../src/utils/payment-overview.ts');

const match = { id: 'match', payerId: 'host' };
const paid = { id: 'a', userId: 'member', user: { id: 'member' }, sessionId: match.id,
  session: match, status: 'PAID', amount: 70000 };
const pending = { ...paid, id: 'b', status: 'PENDING' };
const dashboard = (items, roleScope = 'PAYER') => ({
  my: { payments: items }, canManage: true, roleScope,
  manage: { sessions: [{ ...match, payments: items }] },
});
const data = dashboard([paid, pending, { ...paid, status: 'CONFIRMED' }]);

test('guest sees no payments', () => {
  assert.deepEqual(overview(data, '', false), { mine: [], sessions: [] });
});
test('member sees own pending and reported amounts only', () => {
  assert.deepEqual(overview(data, 'member', false), { mine: [paid, pending], sessions: [] });
  assert.deepEqual(overview(data, 'other', false).mine, []);
});
test('ignore settled, invalid or unrelated records', () => {
  for (const change of [{ status: 'CONFIRMED' }, { amount: 0 }, { amount: -1 },
    { amount: 1.2 }, { sessionId: 'other' }]) {
    const d = dashboard([{ ...paid, ...change }]);
    assert.equal(overview(d, 'member', false).mine.length, 0);
    assert.equal(overview(d, 'host', false).sessions.length, 0);
  }
});
test('payer manages only assigned matches', () => {
  assert.deepEqual(overview(data, 'host', false).sessions[0].payments, [paid, pending]);
  assert.equal(stillAwaiting(data, 'other', false, paid), false);
  assert.equal(stillAwaiting(data, 'host', false, paid), true);
});
test('admin requires role and server management rights', () => {
  const d = dashboard([paid], 'ADMIN');
  assert.equal(stillAwaiting(d, 'admin', true, paid), true);
  assert.equal(stillAwaiting(d, 'admin', false, paid), false);
  assert.equal(stillAwaiting({ ...d, canManage: false }, 'admin', true, paid), false);
});
test('reject stale confirmations and pending requests', () => {
  assert.equal(stillAwaiting(data, 'host', false, pending), false);
  for (const change of [{ status: 'PENDING' }, { status: 'CONFIRMED' }, { id: 'other' },
    { amount: 40000 }, { userId: 'other', user: { id: 'other' } }, { user: { id: 'other' } },
    { sessionId: 'other' }]) {
    assert.equal(stillAwaiting(dashboard([{ ...paid, ...change }]), 'host', false, paid), false);
  }
});
