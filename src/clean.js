// One set of rules for the offline browser demo and the Node CLI.
(() => {
  'use strict';

  const aliases = {
    name: ['name', 'fullname', 'customer', 'customername', 'contact', 'contactname', 'client', 'clientname',
      '姓名', '名字', '客户', '客户姓名', '客户名称', '联系人', '联系人姓名'],
    email: ['email', 'emailaddress', 'mail', 'workemail', 'contactemail',
      '邮箱', '电子邮件', '电子邮箱', '邮件地址', '邮箱地址'],
    phone: ['phone', 'telephone', 'tel', 'phonenumber', 'mobile', 'mobilenumber', 'mobilephone',
      'cell', 'cellphone', 'contactnumber', '电话', '电话号码', '联系电话', '手机', '手机号', '手机号码', '联系方式'],
    company: ['company', 'companyname', 'business', 'businessname', 'organization', 'organisation',
      'employer', '公司', '公司名称', '企业', '企业名称', '单位', '机构']
  };
  const fields = Object.keys(aliases);

  function detectDelimiter(text) {
    const counts = new Map([[',', 0], [';', 0], ['\t', 0]]);
    let quoted = false;
    for (const ch of text) {
      if (ch === '"') quoted = !quoted; // Escaped quotes toggle twice.
      if (quoted) continue;
      if (ch === '\n' || ch === '\r') break;
      if (counts.has(ch)) counts.set(ch, counts.get(ch) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }

  function parse(text) {
    if (typeof text !== 'string' || /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(text)) {
      throw new Error('Use a UTF-8 CSV or TSV file without binary data.');
    }
    if (text.length > 5 * 1024 * 1024) throw new Error('File too large. Use a file under 5 MB.');
    text = text.replace(/^\uFEFF/, '').replace(/^(?:[ \t]*(?:\r\n?|\n))+/, '');
    const sep = detectDelimiter(text);
    const rows = [];
    let headers;
    const recordNumber = () => headers ? rows.length + 2 : 1;
    let row = [], value = '', quoted = false, closed = false;
    // A final sentinel terminates the last field, including an empty one.
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === undefined) throw new Error('Unclosed quote in record ' + recordNumber() + '.');
        if (ch !== '"') value += ch;
        else if (text[i + 1] === '"') { value += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (ch === sep || ch === '\r' || ch === '\n' || ch === undefined) {
        row.push(value);
        if (row.length > 128) throw new Error('Use at most 128 columns.');
        value = '';
        closed = false;
        if (ch === sep) continue;
        if (ch === '\r' && text[i + 1] === '\n') i++;
        if (row.length > 1 || row[0].trim()) {
          if (!headers) {
            headers = row.map(cell => cell.trim());
            if (headers.length < 2 || headers.includes('')) {
              throw new Error('Add a header to every column and use at least two columns.');
            }
          } else {
            if (row.length !== headers.length) {
              throw new Error('Record ' + recordNumber() + ' has ' + row.length +
                ' fields. Expected ' + headers.length + '.');
            }
            if (rows.length >= 5000) throw new Error('Use at most 5,000 data records.');
            rows.push(row);
          }
        }
        row = [];
      } else if (ch === '"' && !closed && !value.trim()) {
        value = '';
        quoted = true;
      } else if (closed || ch === '"') {
        if (ch !== ' ') throw new Error('Unexpected character near a quote in record ' + recordNumber() + '.');
      } else {
        value += ch;
      }
      if (value.length > 32767) throw new Error('A cell exceeds the Excel limit of 32,767 characters.');
    }
    if (!rows.length) throw new Error('Include a header row and at least one contact.');
    const keys = headers.map(header => header.toLowerCase().replace(/[\s_.()（）\/-]/g, ''));
    const mapping = Object.fromEntries(fields.map(field => [
      field, keys.findIndex(key => aliases[field].includes(key))
    ]));
    return { headers, rows, mapping };
  }

  const tidy = value => value.trim().replace(/\s+/g, ' ');

  function formatName(value) {
    const name = tidy(value);
    return /^[A-Z]+(?:[ '\-][A-Z]+)*$/.test(name)
      ? name.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase())
      : name;
  }

  function validEmail(email) {
    if (!email || email.length > 254 || email.includes('..')) return false;
    const [user, domain, ...extra] = email.split('@');
    if (extra.length || !domain || !user || user.length > 64 || user.startsWith('.') || user.endsWith('.')) return false;
    if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(user)) return false;
    const labels = domain.split('.');
    return labels.length > 1 && /^[a-z]{2,63}$/.test(labels.at(-1)) &&
      labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  }

  function formatPhone(value) {
    // Accept conventional Australian mobile and fixed lines only. Never infer a missing prefix.
    if (!/^[+(\d].*\d$/.test(value)) return null;
    const number = value.replace(/[ .-]/g, '')
      .replace(/^\((0[2378])\)/, '$1')
      .replace(/^\+?61\(([2378])\)/, '0$1')
      .replace(/^\+?61(?:\(0\))?/, '0');
    if (/^04\d{8}$/.test(number)) return number.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
    if (/^0[2378]\d{8}$/.test(number)) return number.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2 $3');
    return null;
  }

  function clean({ headers, rows, mapping }, selection = mapping) {
    const columns = fields.map(field => selection[field] ?? -1);
    const used = columns.filter(i => i !== -1);
    if (used.some(i => !Number.isInteger(i) || i < 0 || i >= headers.length) || new Set(used).size !== used.length) {
      throw new Error('Choose a different source column for each field.');
    }
    if (columns[0] === -1 || (columns[1] === -1 && columns[2] === -1)) {
      throw new Error('Choose a name column and either email or phone.');
    }

    // A conflict later in the file must also quarantine earlier matching rows.
    const emails = new Map(), phones = new Map();
    function index(groups, value, i) {
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(i);
    }
    function flag(item, reason) {
      item.status = 'review';
      item.reasons.push(reason);
    }
    const records = rows.map((row, i) => {
      const raw = Object.fromEntries(fields.map((field, j) => [field, row[columns[j]] ?? '']));
      const phone = tidy(raw.phone);
      const formatted = formatPhone(phone);
      const item = {
        id: i + 2, raw,
        name: formatName(raw.name), email: raw.email.trim().toLowerCase(),
        phone: formatted ?? phone, company: tidy(raw.company),
        status: 'ready', duplicateOf: null, reasons: []
      };
      for (const field of fields) {
        if (item[field] !== raw[field]) item.reasons.push(field + 'Format');
      }
      if (item.reasons.length) item.status = 'fixed';
      if (!item.name) flag(item, 'missingName');
      if (!item.email && !item.phone) flag(item, 'missingContact');
      if (item.email) {
        if (validEmail(item.email)) index(emails, item.email, i);
        else flag(item, 'invalidEmail');
      }
      if (phone) {
        if (formatted) index(phones, formatted, i);
        else flag(item, 'invalidPhone');
      }
      return item;
    });

    const keys = records.map(r => JSON.stringify([r.name.toLowerCase(), r.email, r.phone, r.company.toLowerCase()]));
    for (const [groups, reason] of [[emails, 'sharedEmail'], [phones, 'sharedPhone']]) {
      for (const group of groups.values()) {
        if (group.some(i => keys[i] !== keys[group[0]])) {
          for (const i of group) flag(records[i], reason);
        }
      }
    }
    const originals = new Map();
    records.forEach((item, i) => {
      if (item.status === 'review') return;
      if (originals.has(keys[i])) {
        item.status = 'duplicate';
        item.duplicateOf = originals.get(keys[i]);
        item.reasons.push('duplicate');
      } else {
        originals.set(keys[i], item.id);
      }
    });
    return records;
  }

  const api = { parse, clean };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.Listwell = api;
})();
