'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { reportUrl, parseReport, mergeReports, pairSet, pairKey } = require('../src/core/successors');

test('Kein Nachfolger: Meldung aus der App landet genau einmal in der Liste', () => {
  const url = new URL(reportUrl('a/b', { vendor: 'Acme', older: 'Comp 2', newer: 'Comp 3' }));
  const body = url.searchParams.get('body');
  assert.deepStrictEqual(parseReport(body), { vendor: 'Acme', a: 'Comp 2', b: 'Comp 3' });
  const r = mergeReports({ format: 1, pairs: [] }, [{ number: 1, body }, { number: 2, body: body.replace('Comp 2', 'comp-2') }, { number: 3, body: '- Hersteller: X\n- Plugin: Y\n- Neueste Version: 1.0' }]);
  assert.strictEqual(r.list.pairs.length, 1);
  assert.deepStrictEqual(r.done, [1, 2]);
  assert.ok(pairSet(r.list.pairs).has(pairKey('acme', 'Comp 3', 'Comp 2')));
  assert.strictEqual(mergeReports(r.list, [{ number: 1, body }]).changed, false);
});

test('Kein Nachfolger: unbrauchbare Meldungen werden übergangen', () => {
  for (const b of ['', '- Hersteller: A\n- Plugin: X\n- Kein Nachfolger: x', '- Hersteller: <b>\n- Plugin: X\n- Kein Nachfolger: Y']) assert.strictEqual(parseReport(b), null);
});
