#!/usr/bin/env node
'use strict';
// Übernimmt geprüfte Meldungen „Kein Nachfolger“ in not-successors.json.
// Aufruf: node tools/merge-not-successors.js liste.json issues.json erledigt.json   (issues: [{ number, body }])
const fs = require('fs');
const { mergeReports } = require('../src/core/successors');

const [listFile, issuesFile, doneFile] = process.argv.slice(2);
const { list, done, changed } = mergeReports(JSON.parse(fs.readFileSync(listFile, 'utf8')), JSON.parse(fs.readFileSync(issuesFile, 'utf8')));
if (changed) fs.writeFileSync(listFile, JSON.stringify(list, null, 2) + '\n');
fs.writeFileSync(doneFile, done.join('\n'));
console.log(`${done.length} Meldungen „Kein Nachfolger“, ${list.pairs.length} Paare in der Liste.`);
