'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { crc32 } = require('node:zlib');
const { encode } = require('../src/xlsx.js');

// Read the ZIP from its directory, independently checking offsets and checksums.
function inspect(bytes) {
  assert.ok(bytes instanceof Uint8Array);
  const zip = Buffer.from(bytes);
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  let pos = zip.readUInt32LE(end + 16);
  assert.equal(pos + zip.readUInt32LE(end + 12), end);
  const files = {};
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    assert.equal(zip.readUInt32LE(pos), 0x02014b50);
    assert.equal(zip.readUInt16LE(pos + 10), 0); // stored
    const pathSize = zip.readUInt16LE(pos + 28);
    const path = zip.toString('utf8', pos + 46, pos + 46 + pathSize);
    const local = zip.readUInt32LE(pos + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + pathSize;
    assert.equal(zip.toString('utf8', local + 30, start), path);
    const data = zip.subarray(start, start + zip.readUInt32LE(pos + 24));
    assert.equal(crc32(data), zip.readUInt32LE(pos + 16));
    assert.equal(crc32(data), zip.readUInt32LE(local + 14));
    files[path] = data.toString('utf8');
    pos += 46 + pathSize;
  }
  assert.equal(pos, end);
  return files;
}

const empty = { name: 'Review', headers: ['Name', 'Phone'], widths: [24, 20], rows: [] };

test('workbook has separate linked, frozen, filterable sheets including an empty queue', () => {
  const source = { ...empty, name: '清单 & "Contacts"', rows: [['李青', '0400000000'], ['A', 42]] };
  const files = inspect(encode([source, empty]));
  assert.equal(Object.keys(files).length, 7);
  assert.match(files['_rels/.rels'], /Target="xl\/workbook.xml"/);
  assert.match(files['[Content_Types].xml'], /\/xl\/worksheets\/sheet2.xml/);
  assert.match(files['xl/workbook.xml'], /name="清单 &amp; &quot;Contacts&quot;"/);
  assert.match(files['xl/_rels/workbook.xml.rels'], /Target="worksheets\/sheet2.xml"/);
  assert.match(files['xl/styles.xml'], /FF114C40/);
  const first = files['xl/worksheets/sheet1.xml'];
  assert.match(first, /state="frozen"/);
  assert.match(first, /width="24"/);
  assert.match(first, /autoFilter ref="A1:B3"/);
  assert.match(first, /李青/);
  assert.match(first, /t="inlineStr"><is><t xml:space="preserve">0400000000</);
  assert.match(first, /r="B3" s="2" t="n"><v>42<\/v>/);
  assert.match(files['xl/worksheets/sheet2.xml'], /autoFilter ref="A1:B1"/);
});

test('untrusted text remains literal, including formula-like values, controls and Excel escape sequences', () => {
  const rows = [
    ['=1+2', '+61 4'], ['@SUM(1)', '-08'], ['  A & <B>  ', '"</t><f>1</f>"'],
    ['_x000D_ \r\n\u0001', '🙂']
  ];
  const xml = inspect(encode([{ ...empty, rows }]))['xl/worksheets/sheet1.xml'];
  assert.equal(xml.match(/t="inlineStr"/g).length, 10);
  assert.doesNotMatch(xml, /<f[ >]|<hyperlink/);
  assert.match(xml, /  A &amp; &lt;B&gt;  /);
  assert.match(xml, /_x005F_x000D_ _x000D_\n_x0001_/);
  assert.match(xml, /🙂/);
});

test('supports 5,000 data rows and Excel column names beyond Z', () => {
  const rows = Array.from({ length: 5000 }, (_, i) => ['Name', i]);
  const headers = Array.from({ length: 27 }, (_, i) => String(i));
  const files = inspect(encode([{ ...empty, rows }, {
    name: 'Wide', headers, widths: headers.map(() => 14), rows: [headers]
  }]));
  assert.match(files['xl/worksheets/sheet1.xml'], /autoFilter ref="A1:B5001"/);
  assert.match(files['xl/worksheets/sheet2.xml'], /autoFilter ref="A1:AA2"/);
});

test('rejects malformed rows and names instead of silently corrupting data', () => {
  assert.throws(() => encode([]), /worksheet/i);
  assert.throws(() => encode([empty, { ...empty, name: 'REVIEW' }]), /duplicate/);
  for (const name of ['A/B', 'A[B]', "'Hi", '', 'a'.repeat(32)]) {
    assert.throws(() => encode([{ ...empty, name }]), /name/);
  }
  for (const row of [['A'], ['A', NaN], ['A', { formula: '1' }], ['A', '0'.repeat(32768)]]) {
    assert.throws(() => encode([{ ...empty, rows: [row] }]));
  }
});
