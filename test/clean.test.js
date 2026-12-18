'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parse, clean } = require('../src/clean.js');
const processList = text => clean(parse(text));

test('the browser script and CommonJS API produce the same results without a DOM', () => {
  const context = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/clean.js'), 'utf8'), context);
  const input = 'Full Name,E-mail Address\nAva,AVA@example.org';
  const { Listwell } = context;
  const browser = Listwell.clean(Listwell.parse(input));
  assert.deepEqual(structuredClone(browser), processList(input));
});

test('quoted separators, escaped quotes, embedded newlines and trailing empty fields', () => {
  const data = parse('\uFEFF\r\n"Full Name";"x,y,z";E-mail;Mobile Number\r\n' +
    '"Li, Ana";"Studio ""A""\r\nMelbourne";ana@example.org;\r\n\r\n');
  assert.deepEqual(data.mapping, { name: 0, email: 2, phone: 3, company: -1 });
  assert.deepEqual(data.rows, [['Li, Ana', 'Studio "A"\r\nMelbourne', 'ana@example.org', '']]);
  assert.equal(clean(data)[0].status, 'ready');
});

test('Chinese TSV headings and manual selection of unknown fields', () => {
  const cn = parse('公司名称\t手机号\t姓名\t邮箱\n星月\t0491570006\t李安\t');
  assert.deepEqual(cn.mapping, { name: 2, email: 3, phone: 1, company: 0 });
  assert.equal(clean(cn)[0].name, '李安');
  const manual = parse('Person,Inbox\nJo,jo@example.com');
  assert.throws(() => clean(manual), /name column/);
  assert.throws(() => clean(manual, { name: 0, email: 0 }), /different source/);
  assert.throws(() => clean(manual, { name: 0, email: 2 }), /different source/);
  assert.equal(clean(manual, { name: 0, email: 1 })[0].email, 'jo@example.com');
});

test('broken files are rejected before any partial output', () => {
  assert.throws(() => parse('name,email\n'), /at least one contact/);
  assert.throws(() => parse('name,,phone\nA,,123'), /header/);
  assert.throws(() => parse('name,email\nA,"foo'), /Unclosed quote in record 2/);
  assert.throws(() => parse('name,email\n"A"x,a@example.com'), /quote in record 2/);
  assert.throws(() => parse('name,email\nA,a@example.com\nB'), /Record 3/);
  assert.throws(() => parse('name,email\nA,b,c'), /Expected 2/);
  assert.throws(() => parse('name,\x00email\nA,b'), /UTF-8/);
  assert.throws(() => parse('name,email\n' + 'a'.repeat(32768) + ',b'), /32,767/);
  assert.throws(() => parse('x,'.repeat(128) + 'y'), /128 columns/);
});

test('exactly 5,000 records allowed, including one large matching group', () => {
  const record = 'Ada,ada@example.com\n';
  const csv = 'Name,Email\n' + record.repeat(5000);
  const results = processList(csv);
  assert.equal(results.length, 5000);
  assert.equal(results.at(-1).id, 5001);
  assert.equal(results.at(-1).duplicateOf, 2);
  assert.throws(() => parse(csv + record), /5,000/);
});

test('normalisation preserves raw data, mixed case, diacritics and plus tags', () => {
  const data = parse("name,email,phone,company\n  ANN-MAY   O'NEIL , Ann+VIP@Example.COM ,+61 491 570 006, X   Co \n" +
    'Inés McKay,other@example.com,(03) 5550 0100,One');
  const before = structuredClone(data);
  const [first, second] = clean(data);
  assert.deepEqual(data, before);
  assert.deepEqual(Object.values(first.raw), data.rows[0]);
  assert.equal(first.name, "Ann-May O'Neil");
  assert.equal(first.email, 'ann+vip@example.com');
  assert.equal(first.phone, '0491 570 006');
  assert.equal(first.company, 'X Co');
  assert.equal(first.status, 'fixed');
  assert.deepEqual(first.reasons, ['nameFormat', 'emailFormat', 'phoneFormat', 'companyFormat']);
  assert.equal(second.name, 'Inés McKay');
  assert.equal(second.status, 'ready');
  assert.deepEqual(second.reasons, []);
});

test('Australian landlines and mobiles match across international and local formats', () => {
  const results = processList('name,phone\nA,+61 (3) 5550 0100\nA,03-5550-0100\nA,(03) 5550 0100\n' +
    'B,+61 (0)491 570 006\nB,0491570006');
  assert.equal(results[0].phone, '(03) 5550 0100');
  assert.equal(results[3].phone, '0491 570 006');
  assert.deepEqual(results.map(row => row.duplicateOf), [null, 2, 2, null, 5]);
});

test('missing and suspect contact details are never guessed or silently removed', () => {
  const results = processList('name,email,phone\n,A@example.com,\nB,,\nC,c@@example.com,0491570006\n' +
    'D,d@example.org,491570007\nE,,+1 123 123 1234\nF,,1234\nG,g@localhost,');
  assert.ok(results.every(row => row.status === 'review' && row.duplicateOf === null));
  assert.deepEqual(results.map(row => row.reasons.at(-1)), [
    'missingName', 'missingContact', 'invalidEmail', 'invalidPhone', 'invalidPhone', 'invalidPhone', 'invalidEmail'
  ]);
  assert.equal(results[3].phone, '491570007');
  assert.equal(results[4].phone, '+1 123 123 1234');
});

test('the first unambiguous record wins, while matching names alone do not merge', () => {
  const results = processList('name,email,company\nJo,jo@example.org,Studio\nJO,JO@example.org,studio\n' +
    'Jo,jo+sales@example.org,Studio\nJo,jo@example.org,Studio');
  assert.deepEqual(results.map(row => row.status), ['ready', 'duplicate', 'ready', 'duplicate']);
  assert.deepEqual(results.map(row => row.duplicateOf), [null, 2, null, 2]);
  assert.deepEqual(results[1].reasons, ['nameFormat', 'emailFormat', 'duplicate']);
});

test('a later conflict sends every linked row to review, including earlier copies', () => {
  const results = processList('name,email,phone\nJo,a@example.org,0491570006\nJo,a@example.org,0491570006\n' +
    'Jess,a@example.org,0491570007\nJess,b@example.org,0491570007');
  assert.ok(results.every(row => row.status === 'review' && row.duplicateOf === null));
  assert.deepEqual(results.map(row => row.reasons.slice(1)), [
    ['sharedEmail'], ['sharedEmail'], ['sharedEmail', 'sharedPhone'], ['sharedPhone']
  ]);
});

test('a different or missing company blocks duplicate removal', () => {
  const results = processList('name,email,company\nJen,jen@example.org,North\nJen,jen@example.org,South\nJen,jen@example.org,');
  assert.ok(results.every(row => row.status === 'review' && row.reasons.includes('sharedEmail')));
});
