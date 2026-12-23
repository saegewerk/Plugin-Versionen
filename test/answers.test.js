'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { answerOf, question, pairFromComment } = require('../src/core/answers');
const { reportUrl } = require('../src/core/successors');
const { handle } = require('../tools/answer-report');

const OWNER = 'besitzer'; const BOT = 'github-actions[bot]';
const pair = { vendor: 'Waves', a: 'CLA-2A', b: 'CLA-3A' };
const body = new URL(reportUrl('a/b', { vendor: pair.vendor, older: pair.a, newer: pair.b })).searchParams.get('body');

test('Antwort: nur die erste eigene Zeile zählt, nicht das Zitat', () => {
  const quote = '\n\nAm 23.12.2026 um 21:00 schrieb github-actions[bot] <notifications@github.com>:\n> - **Ja**: Der falsche Hinweis\n> - **Nein**: Es ist doch';
  for (const s of ['Ja', 'ja.', 'JA!', '**Ja**', 'Yes', '\r\n  Ja\r\n\r\nVon meinem iPhone gesendet', 'Ja' + quote, quote.trim() + '\n\nJa']) assert.strictEqual(answerOf(s), 'ja', s);
  for (const s of ['Nein', 'nein.', 'No', 'Nein' + quote]) assert.strictEqual(answerOf(s), 'nein', s);
  for (const s of ['Ja, das ist ein Nachfolger', 'Nein, zwei Plugins', 'Ja oder Nein?']) assert.strictEqual(answerOf(s), 'unklar', s);
  for (const s of ['', quote, 'Schaue ich mir an.', 'Jazz', 'Nordic', 'Hallo\nJa']) assert.strictEqual(answerOf(s), null, s);
});

test('Frage: enthält das Paar und macht @Namen wirkungslos', () => {
  assert.deepStrictEqual(pairFromComment(question(OWNER, pair)), pair);
  const q = question(OWNER, { vendor: 'x', a: '`@jemand` A', b: 'B' });
  assert.ok(q.includes("`'@jemand' A`"));
});

function run({ comment, login = OWNER, history = [{ user: { login: BOT }, body: question(OWNER, pair) }], issueBody = body, state = 'open', failing = false }) {
  const log = [];
  const event = { issue: { number: 7, body: issueBody, state }, ...(comment === undefined ? {} : { comment: { body: comment, user: { login } } }) };
  const api = { owner: OWNER, comments: () => history, comment: (n, b) => log.push(['frage', b]), close: (n, b, r) => log.push(['zu', r]),
    publish: (p) => { if (failing) throw new Error('push'); log.push(['eintragen', p]); } };
  let result; try { result = handle(event, api); } catch { result = 'fehler'; }
  return { result, log };
}

test('Ablauf: fragen, bestätigen, ablehnen', () => {
  const asked = run({});
  assert.strictEqual(asked.result, 'gefragt');
  assert.ok(asked.log[0][1].startsWith('@' + OWNER));
  assert.deepStrictEqual(run({ comment: 'Ja' }).log, [['eintragen', pair], ['zu', 'completed']]);
  assert.deepStrictEqual(run({ comment: 'Nein' }).log, [['zu', 'not planned']]);
  assert.strictEqual(run({ comment: 'Ja, aber' }).result, 'nachgefragt');
});

test('Ablauf: Fremde und nachträgliche Änderungen bewirken nichts', () => {
  assert.deepStrictEqual(run({ comment: 'Ja', login: 'fremd' }).log, []);
  assert.deepStrictEqual(run({ comment: 'Ja', history: [{ user: { login: 'fremd' }, body: question(OWNER, pair) }] }).log, []);
  assert.deepStrictEqual(run({ comment: 'Ja', issueBody: body.replace('CLA-3A', 'Anderes') }).log[0], ['eintragen', pair]);
  assert.deepStrictEqual(run({ comment: 'Ja', state: 'closed' }).log, []);
  assert.deepStrictEqual(run({ issueBody: 'Irgendein anderes Issue' }).log, []);
  const f = run({ comment: 'Ja', failing: true });
  assert.strictEqual(f.result, 'fehler'); assert.strictEqual(f.log.length, 1);
});
