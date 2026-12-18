'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {tmpdir} = require('node:os');
const {parse} = require('../src/clean.js');
const {summary, evaluate, sheets} = require('../src/report.js');
const {encode} = require('../src/xlsx.js');
const sample = path.join(__dirname,'..','examples','studio-enquiries.csv');
const text = fs.readFileSync(sample,'utf8');
const source = parse(text);

test('the browser fixture is the downloadable sample', () => {
  require('../src/sample.js');
  assert.equal(globalThis.ListwellSample.trim(),text.replace(/\r\n/g,'\n').trim());
});

test('every source record is accounted for once in the three output groups', () => {
  const records = evaluate(source);
  assert.deepEqual(summary(records),{total:48,ready:22,fixed:16,duplicate:6,review:4,contacts:38});
  const [contacts,review,copies,log,original] = sheets(source,records);
  const kept = contacts.rows.map(r => r[4]);
  const ids = [...kept,...review.rows.map(r=>r[0]),...copies.rows.map(r=>r[0])];
  assert.deepEqual(ids.sort((a,b)=>a-b),Array.from({length:48},(_,i)=>i+2));
  assert.ok(copies.rows.every(r => kept.includes(r[1])));
  assert.deepEqual(review.rows.map(r=>r[0]),[5,16,28,37]);
  assert.equal(log.rows.length,48);
  assert.deepEqual(original.rows.map(r=>r.slice(1)),source.rows);
  assert.equal(original.rows[2][3],'0355500103');
});

test('manual editing does not change the original, and undo is reproducible', () => {
  const before = evaluate(source);
  const edit = {...before[3].raw,email:'asha.patel@example.net'};
  const result = evaluate(source,new Map([[5,edit]]));
  assert.equal(summary(result).contacts,39);
  assert.equal(result[3].status,'fixed');
  const zh = sheets(source,result,true);
  assert.equal(zh[0].name,'联系人');
  assert.equal(zh[3].rows[3][2],'手动更正');
  assert.equal(zh[4].rows[3][2],'asha.patel@@example.net');
  assert.deepEqual(evaluate(source),before);
});

test('editing a shared address rechecks both records, keeping extra columns intact', () => {
  const parsed=parse('ID,Who,Inbox\n001,A,shop@example.org\n002,B,shop@example.org');
  parsed.mapping={name:1,email:2,phone:-1,company:-1};
  assert.equal(summary(evaluate(parsed)).review,2);
  const fixed=evaluate(parsed,new Map([[3,{name:'B', email:'b@example.org'}]]));
  assert.equal(summary(fixed).contacts,2);
  assert.equal(sheets(parsed,fixed)[4].rows[0][1],'001');
});

test('CLI delivers the same workbook and will not replace an existing output', () => {
  const dir = fs.mkdtempSync(path.join(tmpdir(),'listwell-test-'));
  const output=path.join(dir,'test.xlsx');
  const cli = () => execFileSync(process.execPath,[path.resolve(__dirname,'../cli.js'),sample,output],{stdio:'pipe'});
  try {
    assert.equal(JSON.parse(cli()).contacts,38);
    const bytes = fs.readFileSync(output);
    assert.deepEqual(bytes, Buffer.from(encode(sheets(source,evaluate(source)))));
    assert.throws(cli,/already exists/);
    assert.deepEqual(fs.readFileSync(output),bytes);
  } finally {
    fs.rmSync(output,{force:true});
    fs.rmdirSync(dir);
  }
});
