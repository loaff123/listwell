#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const {parse} = require('./src/clean.js');
const {evaluate, sheets, summary} = require('./src/report.js');
const {encode} = require('./src/xlsx.js');

function run(args) {
  const [source, destination, lang] = args;
  if (!source || !/\.xlsx$/i.test(destination || '') || (lang && lang !== '--zh') || args.length > 3) {
    throw Error('Usage: node cli.js input.csv output.xlsx [--zh]');
  }
  if (fs.statSync(source).size > 5 * 1024 * 1024) throw Error('File exceeds 5 MiB.');
  const parsed = parse(new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(source)));
  const result = evaluate(parsed);
  const bytes = encode(sheets(parsed,result,lang === '--zh'));
  fs.writeFileSync(destination,bytes,{flag:'wx'});
  console.log(JSON.stringify(summary(result)));
}
try { run(process.argv.slice(2)); }
catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output already exists. Choose a new file name.' : error.message);
  process.exitCode = 1;
}
