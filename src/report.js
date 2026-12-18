/* Browser and Node use the same report and never run user text as a formula. */
(function (root) {
  'use strict';
  const fields = ['name', 'email', 'phone', 'company'];
  const labels = {
    nameFormat: ['Name spacing or case', '规范姓名'],
    emailFormat: ['Email spacing or case', '规范邮箱'],
    phoneFormat: ['Phone format', '规范电话'],
    companyFormat: ['Company spacing', '规范公司名'],
    missingName: ['Missing name', '缺少姓名'],
    missingContact: ['Missing email and phone', '缺少电话和邮箱'],
    invalidEmail: ['Check email format', '核实邮箱格式'],
    invalidPhone: ['Check phone format', '核实电话格式'],
    sharedEmail: ['Shared email with different details', '邮箱相同，其他信息不一致'],
    sharedPhone: ['Shared phone with different details', '电话相同，其他信息不一致'],
    duplicate: ['Duplicate', '重复记录'],
    ready: ['Unchanged', '无需修改'],
    fixed: ['Cleaned', '已整理'],
    review: ['Needs review', '待核实'],
    edited: ['Manual edit', '手动更正']
  };
  function summary(records) {
    const counts = {ready:0, fixed:0, duplicate:0, review:0};
    for (const r of records) counts[r.status]++;
    return {...counts, total:records.length, contacts:counts.ready + counts.fixed};
  }

  // Keep the original parse result immutable. Every edit rechecks the whole list,
  // including conflicts that could change the status of a different row.
  function evaluate(source, edits = new Map()) {
    const lib = typeof module === 'object' ? require('./clean.js') : root.Listwell;
    const mapping = source.mapping;
    const rows = source.rows.map((row, i) => {
      const edit = edits.get(i + 2);
      if (!edit) return row;
      const updated = row.slice();
      for (const key of fields) if (mapping[key] >= 0) updated[mapping[key]] = edit[key];
      return updated;
    });
    const records = lib.clean({...source, rows}, mapping);
    for (const r of records) {
      r.original = Object.fromEntries(fields.map(k => [k, source.rows[r.id - 2][mapping[k]] ?? '']));
      if (edits.has(r.id)) {
        r.reasons.unshift('edited');
        if (r.status === 'ready') r.status = 'fixed';
      }
    }
    return records;
  }

  function sheets(source, records, zh = false) {
    const lang = Number(zh);
    const t = (en, cn) => zh ? cn : en;
    const text = code => labels[code][lang];
    const values = r => fields.map(k => r[k]);
    const why = r => r.reasons.map(text).join(zh ? '，' : ', ');
    const head = zh ? ['姓名','邮箱','电话','公司'] : ['Name','Email','Phone','Company'];
    const widths = [26,38,23,32];
    const row = t('Source row','来源行');
    const output = (name, headers, widths, rows) => ({name,headers,widths,rows});
    const ready = records.filter(r => ['ready','fixed'].includes(r.status));
    const review = records.filter(r => r.status === 'review');
    const duplicates = records.filter(r => r.status === 'duplicate');
    const sourceWidths = source.headers.map((h,i) => Math.min(58,source.rows.reduce(
      (w,r) => Math.max(w,r[i].length + 5),Math.max(18,h.length + 5))));
    return [
      output(t('Contacts','联系人'),[...head,row],[...widths,16],
        ready.map(r => [...values(r),r.id])),
      output(t('Review','待核实'),[row,t('Reason','原因'),...head],[16,52,...widths],
        review.map(r => [r.id,why(r),...values(r)])),
      output(t('Duplicates','重复记录'),[row,t('Kept row','保留行'),...head],[16,16,...widths],
        duplicates.map(r => [r.id,r.duplicateOf,...values(r)])),
      output(t('Activity','处理记录'),[row,t('Status','状态'),t('Changes or flags','修改或提醒'),...head],
        [16,21,61,...widths],records.map(r => [r.id,text(r.status),why(r),...values(r)])),
      output(t('Original','原始数据'),[row,...source.headers],[16,...sourceWidths],
        source.rows.map((r,i) => [i+2,...r]))
    ];
  }
  const api = {fields, labels, summary, evaluate, sheets};
  if (typeof module === 'object') module.exports = api;
  else root.ListwellReport = api;
})(globalThis);
