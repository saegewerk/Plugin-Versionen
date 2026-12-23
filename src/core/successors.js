'use strict';
// „Kein Nachfolger“: Paare, die Plugwerk fälschlich für alte und neue Version desselben Plugins gehalten hat.
// Eigene Paare liegen in den App-Daten, geprüfte Meldungen für alle in not-successors.json im Repo Plugin-Versionen.
// Diese Datei ist in Plugwerk und Plugin-Versionen gleich.
//
// Format: { format: 1, updated, pairs: [ { vendor, a, b } ] }  (Reihenfolge von a und b ist egal)

const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const ok = (s, n) => typeof s === 'string' && s.trim() && s.length <= n && !/[\u0000-\u001f<>]/.test(s);
const valid = (p) => !!p && ok(p.vendor, 60) && ok(p.a, 80) && ok(p.b, 80) && norm(p.vendor) && norm(p.a) && norm(p.b) && norm(p.a) !== norm(p.b);
const pairKey = (vendor, a, b) => [norm(vendor), ...[norm(a), norm(b)].sort()].join('|');

function pairSet(...lists) {
  return new Set(lists.flatMap((l) => (Array.isArray(l) ? l : [])).filter(valid).map((p) => pairKey(p.vendor, p.a, p.b)));
}

function urlFor(versionDbUrl) {
  if (!versionDbUrl || !/versions\.json(\?.*)?$/i.test(versionDbUrl)) return null;
  return versionDbUrl.replace(/versions\.json(\?.*)?$/i, 'not-successors.json');
}

// Vorausgefülltes GitHub-Issue. Der Nutzer sieht den Text im Browser und schickt ihn selbst ab.
function reportUrl(repo, { vendor, older, newer }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(String(repo || ''))) return null;
  const body = ['Falscher Nachfolger gemeldet aus Plugwerk. Es sind zwei eigenständige Plugins.', '',
    `- Hersteller: ${vendor}`, `- Plugin: ${older}`, `- Kein Nachfolger: ${newer}`].join('\n');
  const q = new URLSearchParams({ title: `Kein Nachfolger: ${vendor} ${older} / ${newer}`, labels: 'kein-nachfolger', body });
  return `https://github.com/${repo}/issues/new?${q}`;
}

function parseReport(body) {
  const get = (label) => (String(body).match(new RegExp(`^\\s*[-*]?\\s*${label}\\s*:\\s*(.+)$`, 'mi')) || [])[1]?.trim() || '';
  const p = { vendor: get('Hersteller'), a: get('Plugin'), b: get('Kein Nachfolger') };
  return valid(p) ? p : null;
}

// Paare ohne Doppelte in die Liste aufnehmen
function mergePairs(list, add, now = new Date()) {
  const pairs = ((list && list.pairs) || []).slice();
  const known = pairSet(pairs); let changed = false;
  for (const p of add) {
    const k = pairKey(p.vendor, p.a, p.b);
    if (known.has(k)) continue;
    known.add(k); pairs.push(p); changed = true;
  }
  return { list: { format: 1, updated: changed ? now.toISOString().slice(0, 10) : (list && list.updated) || null, pairs }, changed };
}

// Geprüfte Meldungen übernehmen. done: Nummern aller Issues, die jetzt in der Liste stehen
function mergeReports(list, issues, now = new Date()) {
  const reports = (issues || []).map((i) => ({ number: i.number, pair: parseReport(i.body) })).filter((r) => r.pair);
  return { ...mergePairs(list, reports.map((r) => r.pair), now), done: reports.map((r) => r.number) };
}

module.exports = { pairKey, pairSet, valid, urlFor, reportUrl, parseReport, mergePairs, mergeReports };
