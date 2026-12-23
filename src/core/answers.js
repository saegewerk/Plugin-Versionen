'use strict';
// Meldungen „Kein Nachfolger“ per E-Mail beantworten: Der Bot erwähnt den Repo-Besitzer im Issue, GitHub schickt
// die Mail, und die Antwort darauf wird ein Kommentar. Hier steht nur die Auswertung, ohne Zugriff auf GitHub.

const { parseReport, valid } = require('./successors');

const HEAD = /^(am|on|le|il|el)\s.*(schrieb|wrote|écrit|scritto|escribió).*:?$|^(am|on)\s.*\d{4}.*$/i;

// Erste eigene Zeile der Antwort, ohne den zitierten Text der Mail.
// 'ja' | 'nein' nur, wenn die Zeile aus genau diesem Wort besteht; 'unklar' bei „Ja, aber …“; sonst null
function answerOf(body) {
  const line = String(body || '').split(/\r?\n/).map((l) => l.replace(/[\u200b\u00a0]/g, ' ').trim()).find((l) => l && !l.startsWith('>') && !HEAD.test(l));
  const m = line && line.match(/^[*_"„“']*(ja|nein|yes|no)(?![\p{L}\p{N}])[*_"„“']*(.*)$/iu);
  if (!m) return null;
  if (/[\p{L}\p{N}]/u.test(m[2])) return 'unklar';
  return /^(ja|yes)$/i.test(m[1]) ? 'ja' : 'nein';
}

// Das gemeldete Paar steht unsichtbar im Kommentar des Bots. Nur diese Fassung wird übernommen,
// denn den Text des Issues kann der Melder auch nach der Bestätigung noch ändern.
const MARK = /<!-- paar: (\{[^\n]*\}) -->/;
function pairFromComment(body) {
  const m = String(body || '').match(MARK);
  if (!m) return null;
  try { const p = JSON.parse(m[1]); return valid(p) ? { vendor: p.vendor, a: p.a, b: p.b } : null; } catch { return null; }
}

const code = (s) => '`' + String(s).replace(/`/g, "'") + '`'; // als Code, damit @Namen und Links wirkungslos bleiben

function question(owner, pair) {
  return [`@${owner} In Plugwerk wurde ein falscher Nachfolger gemeldet.`, '',
    `Hersteller: ${code(pair.vendor)}`, `Plugins: ${code(pair.a)} und ${code(pair.b)}`, '',
    '**Sind das zwei eigenständige Plugins?** Antworte einfach auf diese E-Mail, in der ersten Zeile nur mit einem Wort:', '',
    '- **Ja**: Der falsche Hinweis verschwindet bei allen.', '- **Nein**: Es ist doch ein Nachfolger. Die Meldung wird geschlossen, nichts ändert sich.', '',
    `<!-- paar: ${JSON.stringify(pair)} -->`].join('\n');
}

const issuePair = (body) => { const p = parseReport(body); return p && { vendor: p.vendor, a: p.a, b: p.b }; };

module.exports = { answerOf, pairFromComment, question, issuePair };
