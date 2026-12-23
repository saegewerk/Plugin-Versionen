#!/usr/bin/env node
'use strict';
// Läuft in .github/workflows/meldungen.yml bei neuen Issues und Kommentaren.
// Neue Meldung „Kein Nachfolger“: Besitzer erwähnen (GitHub schickt ihm eine E-Mail).
// Antwort des Besitzers: „Ja“ trägt das Paar in not-successors.json ein, „Nein“ schließt die Meldung.
const fs = require('fs');
const { execFileSync } = require('child_process');
const { answerOf, pairFromComment, question, issuePair } = require('../src/core/answers');
const { mergePairs } = require('../src/core/successors');

const FILE = 'not-successors.json';
const BOT = 'github-actions[bot]';

function handle(event, { owner, comments, comment, close, publish }) {
  const n = event.issue.number;
  if (event.issue.pull_request || event.issue.state !== 'open') return 'nicht zuständig';
  if (!event.comment) {
    const pair = issuePair(event.issue.body);
    if (!pair) return 'keine Meldung';
    comment(n, question(owner, pair));
    return 'gefragt';
  }
  // Das Repo ist öffentlich: nur der Besitzer entscheidet
  if (event.comment.user.login !== owner) return 'fremder Kommentar';
  const pair = comments(n).filter((c) => c.user.login === BOT).map((c) => pairFromComment(c.body)).filter(Boolean).pop();
  if (!pair) return 'keine Meldung';
  const answer = answerOf(event.comment.body);
  if (!answer) return 'keine Antwort';
  if (answer === 'unklar') {
    comment(n, `@${owner} Das konnte ich nicht eindeutig zuordnen. Bitte antworte in der ersten Zeile nur mit **Ja** (zwei eigenständige Plugins) oder **Nein** (doch ein Nachfolger).`);
    return 'nachgefragt';
  }
  if (answer === 'nein') { close(n, 'Danke für die Meldung. Nach Prüfung bleibt es dabei: Das ist ein Nachfolger.', 'not planned'); return 'abgelehnt'; }
  try { publish(pair, n); } catch (e) {
    comment(n, `@${owner} Das Eintragen hat nicht geklappt. Bitte antworte noch einmal mit **Ja**.`);
    throw e;
  }
  close(n, 'Danke! Plugwerk zeigt diese beiden Plugins nicht mehr als Nachfolger an.', 'completed');
  return 'übernommen';
}

// Eintragen und hochladen. Kommt ein anderer Lauf dazwischen, auf dessen Stand neu aufsetzen.
function publishPair(pair, n) {
  const git = (...a) => execFileSync('git', a, { stdio: 'inherit' });
  git('config', 'user.name', 'versions-bot');
  git('config', 'user.email', 'versions-bot@users.noreply.github.com');
  for (let i = 1; ; i++) {
    git('fetch', 'origin', 'main');
    git('reset', '--hard', 'origin/main');
    const { list, changed } = mergePairs(JSON.parse(fs.readFileSync(FILE, 'utf8')), [pair]);
    if (!changed) return;
    fs.writeFileSync(FILE, JSON.stringify(list, null, 2) + '\n');
    git('commit', '-m', `Kein Nachfolger: Meldung #${n} übernommen`, '--', FILE);
    try { git('push', 'origin', 'HEAD:main'); return; } catch (e) { if (i >= 5) throw e; }
  }
}

if (require.main === module) {
  const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const repo = process.env.GITHUB_REPOSITORY;
  const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  console.log(handle(event, {
    owner: process.env.GITHUB_REPOSITORY_OWNER,
    comments: (n) => gh('api', '--paginate', `repos/${repo}/issues/${n}/comments?per_page=100`, '--jq', '.[] | {body, user: {login: .user.login}}').split('\n').filter(Boolean).map((l) => JSON.parse(l)),
    comment: (n, body) => gh('issue', 'comment', String(n), '--repo', repo, '--body', body),
    close: (n, body, reason) => gh('issue', 'close', String(n), '--repo', repo, '--comment', body, '--reason', reason),
    publish: publishPair,
  }));
}

module.exports = { handle };
