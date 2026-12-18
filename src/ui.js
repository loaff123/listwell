(() => {
'use strict';
const {fields, labels, summary, evaluate, sheets} = ListwellReport;
const $ = selector => document.querySelector(selector);
const esc = value => String(value).replace(/[&<>"']/g,x => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[x]));
let zh = location.hash === '#zh';
const t = (en,cn) => zh ? cn : en;
const label = code => labels[code][Number(zh)];
const names = () => zh ? ['姓名','邮箱','电话','公司'] : ['Name','Email','Phone','Company'];
const row = n => t('Row ' + n, '第 ' + n + ' 行');
const fmt = n => n.toLocaleString('en-AU');
const sampleName = 'studio-enquiries.csv';
const paths = {
  shield:'M12 3 4 6v6c0 5 5 8 8 9 3-1 8-4 8-9V6z M8.8 12l2 2 4.5-4.5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.4 2.7Q12 12.5 12 14 M12 17h.01',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2Q4 12 12 22Q20 12 12 2',
  file:'M14 2H5v20h14V7l-5-5z M14 2v6h5M8 12h8M8 16h8M11 12v7',
  up:'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
  down:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  x:'M6 6l12 12M6 18 18 6',
  ready:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7.7 12.3l2.7 2.6 5.9-6',
  fixed:'m10 3 2.5 7 6.5 2-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2L10 3zM19 2v5m-2.5-2.5h5M20 17v4m-2-2h4',
  duplicate:'M9 11q0-2 2-2h8q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2zM5 15q-2 0-2-2V5q0-2 2-2h8q2 0 2 2',
  review:'M10.2 4.5a2.1 2.1 0 0 1 3.6 0l8 13A2 2 0 0 1 20 21H4a2 2 0 0 1-1.8-3.5z M12 10v4m0 3h.01',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  filter:'M3 6h18M6 12h12m-9 6h6',
  left:'m14.5 6-6 6 6 6', right:'m9.5 6 6 6-6 6', more:'m6 9 6 6 6-6',
  compare:'M4 8h16l-5-5M20 16H4l5 5', arrow:'M12 4v16m-6-6 6 6 6-6',
  name:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2',
  email:'M3 5h18v14H3zM3 6l9 7 9-7',
  phone:'M8 3H4C0 12 13 25 21 20v-4l-5-2-2 2q-4-2-6-6l2-2z',
  company:'M4 21V3h11v18M15 10h5v11M2 21h20M8 7h3M8 11h3M8 15h3',
  check:'m4 12 5 5L20 6', pencil:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7h.01',
  forward:'M4 12h16m-6-6 6 6-6 6',
};
const icon = (key,size=17) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
const button = (action,txt,symbol,cls='plain',extra='') =>
  `<button type="button" class="${cls}" data-do="${action}" ${extra}>${symbol ? icon(symbol) : ''}${txt}</button>`;
const mini = (action,txt,symbol,off=false) => button(action,'',symbol,'mini',`title="${txt}" aria-label="${txt}" ${off?'disabled':''}`);
const badge = s => `<span class="badge ${s}">${icon(s,14)}${label(s)}</span>`;
let source, records, file, demo, pending, changes = new Map();
let filter, query, page, selected, visible, timer;
const perPage = 8;
const mobile = matchMedia('(max-width: 920px)');
const modal = $('#modal');

function notice(msg) {
  clearTimeout(timer);
  $('#notice').textContent = msg;
  $('#notice').className = 'show';
  timer = setTimeout(() => $('#notice').className = '',3600);
}
function load(parsed, filename, sample=false) {
  const checked = evaluate(parsed);
  source = parsed; records = checked; file = filename; demo = sample;
  changes.clear(); pending = null;
  filter = 'all'; query = ''; page = 0;
  selected = (sample ? records[1] : records[0]).id;
  render();
}
function render() {
  document.documentElement.lang = zh ? 'zh-Hans' : 'en';
  document.title = 'Listwell · ' + t('Contact cleanup','客户名单整理');
  $('#nav').innerHTML = `<span class="privacy">${icon('shield')}${t('On-device only','仅在本机处理')}</span>` +
    button('help',t('How it works','使用说明'),'help') + button('lang',t('中文','EN'),'globe');
  $('#footer').innerHTML = `<span>Listwell &nbsp;·&nbsp; ${t('Built by Siyan Zhao','Siyan Zhao 制作')}</span>` +
    button('csv',t('Download sample CSV','下载示例 CSV'),'down');
  drawTitle();
  drawTools();
  update();
}
function drawTitle() {
  const n = summary(records);
  const ready = '<small class="exportable">'+icon('ready',14)+t(fmt(n.contacts)+' ready to export',fmt(n.contacts)+' 条可导出')+'</small>';
  $('#title').innerHTML = `<div class="titletext">
    <h1>${t('Contact cleanup','客户名单整理')}</h1>
    <div class="file">${icon('file',15)}<span>${esc(file)}</span>${demo?'<small>'+t('Sample data','示例数据')+'</small>':''}
    ${ready}${!demo || changes.size ? button('reset',t('Reset demo','恢复示例'),'reset'):''}</div>
  </div><div class="actions">${button('import',t('Import CSV','导入 CSV'),'up','btn')}
    ${button('export',t('Export Excel','导出 Excel'),'down','btn primary')}</div>`;
  const keys = ['ready','fixed','duplicate','review'];
  const colors = ['#149568','#5594e7','#9674dc','#eba23e'];
  let start = 0;
  const arcs = keys.map((k,i) => {
    const a = 100 * n[k] / n.total;
    const len = a === 100 ? 100 : Math.max(a * .55, a - 1.35);
    const arc = n[k] ? `<circle cx="32" cy="32" r="27" pathLength="100" stroke="${colors[i]}" stroke-dasharray="${len} ${100-len}" stroke-dashoffset="${-start}" />` : '';
    start += a;
    return arc;
  }).join('');
  const ring = `<svg class="ring" width="61" height="61" viewBox="0 0 64 64" fill="none" stroke-width="8" aria-hidden="true">${arcs}</svg>`;
  $('#summary').innerHTML = ['all',...keys].map((k,i) =>
    `<button class="stat ${k}" data-filter="${k}" aria-pressed="${filter===k}">
      ${i===0?ring:'<span class="tile">'+icon(k,21)+'</span>'}
      <span><b>${fmt(i===0?n.total:n[k])}</b><small>${i===0?t('Total rows','总行数'):i===3?t('Duplicates','重复记录'):label(k)}</small></span>
      ${i===0?ready:''}
    </button>`).join('');
}
function drawTools() {
  $('#tools').innerHTML = `<h2>${t('Contacts','联系人')}</h2>
    <label class="search">${icon('search')}<input id="query" type="search" autocomplete="off" aria-label="${t('Search contacts','搜索联系人')}" placeholder="${t('Search contacts','搜索联系人')}" value="${esc(query)}"></label>
    <label class="select">${icon('filter')}<select id="filter" aria-label="${t('Filter by status','按状态筛选')}">${['all','ready','fixed','duplicate','review','output'].map(k =>
    `<option value="${k}" ${filter===k?'selected':''}>${k==='all'?t('All statuses','所有状态'):k==='output'?t('For export','可导出'):label(k)}</option>`).join('')}</select>${icon('more',15)}</label>`;
}
function matches(r) {
  if (filter === 'output') {
    if (r.status !== 'fixed' && r.status !== 'ready') return false;
  } else if (filter !== 'all' && filter !== r.status) return false;
  const word = query.toLowerCase().trim();
  return !word || fields.some(k => [r[k], r.original[k]].some(s => s.toLowerCase().includes(word))) ||
    (/^\d+$/.test(word) && r.phone.replace(/\D/g,'').includes(word));
}
function avatar(r) {
  const initials = r.name.split(/\s+/u).slice(0,2).map(s => Array.from(s)[0]).join('').toUpperCase() || '?';
  const c = r.name.split('').reduce((n,ch) => n+ch.charCodeAt(0),0)%7;
  return `<span aria-hidden="true" class="avatar c${c}">${esc(initials)}</span>`;
}
function update() {
  visible = records.filter(matches);
  const pages = Math.ceil(visible.length / perPage);
  page = Math.max(0, Math.min(page,pages-1));
  const start = perPage * page;
  const slice = visible.slice(start, start + perPage);
  if (!slice.some(r => r.id===selected)) selected = slice[0]?.id;
  $('#results').innerHTML = slice.length ? `
    <div class="columns"><span>${t('Contact','姓名 / 邮箱')}</span><span class="company">${t('Company','公司')}</span><span class="phone">${t('Phone','电话')}</span><span>${t('Status','状态')}</span></div>
    ${slice.map(r => `<button data-id="${r.id}" class="record" aria-pressed="${r.id===selected}">
      <span class="who">${avatar(r)}<span><strong>${esc(r.name || t('Unnamed','未填姓名'))}</strong><small>${esc(r.email || r.phone || '—')}</small></span></span>
      <span class="company">${esc(r.company||'—')}</span><span class="phone">${esc(r.phone||'—')}</span>${badge(r.status)}
      ${icon('right',16)}</button>`).join('')}
    <div class="pagination"><small>${start+1}–${start+slice.length} ${t('of','/')} ${fmt(visible.length)} ${t('rows','行')}</small>
      ${mini('prev',t('Previous page','上一页'),'left',!page)}<span>${page+1} / ${pages}</span>${mini('next',t('Next page','下一页'),'right',page>=pages-1)}</div>` :
    `<div class="empty">${icon('search',26)}<h3>${t('No matching contacts','没有匹配的记录')}</h3>${button('clear',t('Clear filters','清除筛选'),'reset','btn')}</div>`;
  $('#detail').innerHTML = selected ? detail() : `<div class="empty">${t('Select a contact to see changes.','选择一条记录查看详情。')}</div>`;
}
function detail() {
  const r = records[selected-2], from = r.original;
  const kept = r.duplicateOf ? records[r.duplicateOf-2] : r;
  const issues = r.reasons.filter(x => !x.endsWith('Format') && x!=='edited');
  const description = {
    duplicate:t('Matches row '+r.duplicateOf+' after cleanup. Only the first copy goes into Contacts.','整理后与第 '+r.duplicateOf+' 行一致。联系人表只保留第一条。'),
    review:issues.map(label).join(zh?'。':'. ') + t('. Held out of Contacts.','。已放入待核实表。'),
    ready:t('No formatting issues found. Included in Contacts.','格式无异常，已放入联系人表。'),
    fixed:r.reasons.map(label).join(zh?'，':', ') + t('. Included in Contacts.','。已放入联系人表。')
  };
  const card = (before) => `<div class="values ${before?'before':r.status==='review'?'pending':'after'}">
      <div class="cardtitle">${before?t('Original','原始数据'):r.duplicateOf?t('Kept contact','保留的联系人'):r.status==='review'?t('For review','待核实'):t('Cleaned contact','整理结果')}
        <span>${row(before?r.id:kept.id)}</span></div>
      ${fields.map((k,i) => {
        const value = before ? from[k] : kept[k];
        return `<div class="value ${from[k]!==kept[k]?'changed':''}" title="${names()[i]}">${icon(k,15)}<span>${esc(value || '—')}</span></div>`;
      }).join('')}</div>`;
  const related = r.duplicateOf || records.find(other => other.id!==r.id && (
    (r.reasons.includes('sharedEmail') && other.email===r.email) ||
    (r.reasons.includes('sharedPhone') && other.phone===r.phone)))?.id;
  return `<div class="detailhead"><h2>${t('Row details','记录详情')}</h2>
    ${button('edit', t('Edit','编辑'),'pencil')}${mobile.matches ? mini('close',t('Close','关闭'),'x'):''}</div>
    <div class="details">
      <div class="verdict">${badge(r.status)}<p>${description[r.status]}</p></div>
      ${card(true)}<div class="flow">${icon('arrow',17)}</div>${card(false)}
      <div class="detailactions">
      ${related ? button('related', t('View row '+related,'查看第 '+related+' 行')+icon('forward',15),null,'plain','data-target="'+related+'"'):''}
      ${changes.has(r.id) ? button('undo',t('Undo edit','撤销编辑'),'reset'):''}
      ${r.status==='review' && !related ? button('edit',t('Correct details','更正信息'),'pencil','btn'):''}</div>
    </div>`;
}
function openDialog(title, html, cls='') {
  modal.className = cls;
  modal.innerHTML = `<div class="dialoghead"><h2 id="heading">${title}</h2>${mini('close',t('Close','关闭'),'x')}</div>
    <div class="body">${html}<p role="alert" id="error"></p></div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function openDetail() {
  if (mobile.matches) {
    modal.className = 'sheet'; modal.innerHTML = detail();
    modal.querySelector('h2').id = 'heading';
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
}
function select(id) {
  if (modal.open) modal.close();
  selected=id; update();
  if (mobile.matches) openDetail();
  else {
    const target = document.querySelector('[data-id="'+id+'"]');
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'nearest'});
  }
}
function showRow(id) {
  query=''; filter='all'; page=Math.floor((id-2)/perPage);
  drawTitle(); drawTools(); select(id);
}
function filterBy(value, clear=false) {
  filter=value; page=0;
  if (clear) query='';
  render();
}
function saveChanges(edit) {
  const next = new Map(changes);
  if (edit && fields.some(k=>edit[k]!==records[selected-2].original[k])) next.set(selected,edit);
  else next.delete(selected);
  records=evaluate(source,next);
  changes=next;
  showRow(selected);
  notice(t('List rechecked. ','已重新检查。') + summary(records).contacts + t(' contacts ready for export.',' 条联系人可导出。'));
}
function editDialog() {
  const r = records[selected-2];
  openDialog(t('Edit contact','编辑联系人')+' · '+row(selected),`
    <p>${t('Use confirmed details. Saving rechecks all rows and keeps your original data.','请填写核实过的信息。保存后会重新检查整份名单，并保留原始记录。')}</p>
    <form id="editform" autocomplete="off">
      ${fields.map((k,i) => source.mapping[k]<0 ? '' : `<label>${names()[i]}<input name="${k}" maxlength="32767" value="${esc(r.raw[k])}"></label>`).join('')}
      <div class="end">${button('close',t('Cancel','取消'))}<button class="btn primary">${t('Save & recheck','保存并重新检查')}</button></div>
    </form>`);
  const initial = new FormData($('#editform'));
  $('#editform').onsubmit = e => {
    e.preventDefault();
    const edit = {...r.raw};
    for (const [k,v] of new FormData(e.target)) if (v !== initial.get(k)) edit[k] = v;
    try {saveChanges(edit);}
    catch(err){showError(err);}
  };
}
function download(name,content,type) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
}
function showError(err) {
  const msg = err.message;
  if (!zh) { $('#error').textContent=msg; return; }
  const known = [
    [/different source/,'每个字段需要使用不同的源列。'],
    [/name column/,'请选择姓名列和至少一列联系方式。'],
    [/5 MB|5 MiB/,'文件不能超过 5 MiB。'],
    [/5,000/,'最多处理 5,000 行数据。'],
    [/128 columns/,'最多处理 128 列。'],
    [/Excel limit/,'单元格内容超过了 Excel 的长度限制。'],
    [/UTF-8|encoded data/,'请选择 UTF-8 编码的 CSV 或 TSV 文件。'],
    [/header/,'请提供包含表头和至少两列数据的名单。'],
    [/record|Record/,'请检查引号和各行列数。'+msg]
  ];
  $('#error').textContent = known.find(([re])=>re.test(msg))?.[1] || msg;
}
function importDialog() {
  pending=null;
  openDialog(t('Import contacts','导入联系人'),`
    <p>${t('Choose a UTF-8 CSV or TSV with a header row. From Excel, save as CSV UTF-8 first.','请选择含表头的 UTF-8 CSV 或 TSV。从 Excel 导入前，请先另存为 CSV UTF-8。')}</p>
    <button class="drop" id="drop">${icon('up',26)}<b>${t('Drop a file or browse','拖入文件或点击选择')}</b>
    <span>${t('Up to 5,000 rows · 5 MiB','最多 5,000 行 · 5 MiB')}</span></button>
    <input hidden type="file" accept=".csv,.tsv,.txt" id="upload">
    <p class="note">${icon('shield')}${t('Your file stays on this device.','文件仅在本机处理。')}</p>
    ${button('csv',t('Download sample CSV','下载示例 CSV'),'down')}`);
  const input = $('#upload'), area = $('#drop');
  area.onclick=()=>input.click();
  input.onchange=()=>readFile(input.files[0]);
  area.ondragover=e=>{e.preventDefault(); area.classList.add('over');};
  area.ondragleave=()=>area.classList.remove('over');
  area.ondrop=e=>{e.preventDefault(); area.classList.remove('over'); readFile(e.dataTransfer.files[0]);};
  async function readFile(f) {
    if (!f) return;
    try {
      if (f.size > 5*1024*1024) throw Error('File exceeds 5 MiB.');
      const data=await f.arrayBuffer();
      if (!input.isConnected || !modal.open) return;
      pending = {parsed:Listwell.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)),file:f.name};
      mapDialog();
    } catch(err) {input.value=''; showError(err);}
  }
}
function mapDialog() {
  const {parsed:p,file:name} = pending;
  openDialog(t('Match columns','匹配列名'),`
    <p class="filename">${esc(name)} · ${fmt(p.rows.length)} ${t('rows','行')}</p>
    <p>${t('Choose a name column and at least one contact method. Other columns stay in Original.','请选择姓名和至少一种联系方式，其他列保留在原始数据表中。')}</p>
    <form id="map">${fields.map((k,i) => `<label>${names()[i]}
      <select name="${k}"><option value="-1">${t('Not mapped','未选择')}</option>
      ${p.headers.map((h,j)=>`<option value="${j}" ${p.mapping[k]===j?'selected':''}>${j+1}. ${esc(h)}</option>`).join('')}</select></label>`).join('')}
    ${changes.size||!demo?'<p>'+t('This replaces the current list and its edits. Export first to keep a copy.','将替换当前列表及编辑。如需保留请先导出。')+'</p>':''}
    <div class="end">${button('import',t('Back','返回'))}<button class="btn primary">${t('Clean contacts','整理名单')}</button></div></form>`);
  $('#map').onsubmit=e=>{
    e.preventDefault();
    try {
      const data=new FormData(e.target);
      const mapping=Object.fromEntries(fields.map(k=>[k,Number(data.get(k))]));
      load({...p,mapping},name); modal.close();
    } catch(err){showError(err);}
  };
}
function exportDialog() {
  const groups=sheets(source,records,zh);
  const captions = zh ? ['可用的联系人','需核实的联系方式','附带保留行号的副本','每行的状态和变动','导入时的全部列'] :
    ['Ready to use','Check before using','Linked to retained rows','Changes and flags','All imported columns'];
  openDialog(t('Export Excel','导出 Excel'),`<p>${t('One workbook with five sheets. Filters and search only affect the screen.','一个工作簿，五张表。筛选和搜索仅影响页面显示。')}</p>
    <div class="sheets">${groups.map((s,i)=>`<div>${icon('file',19)}<span><b>${s.name}</b><small>${captions[i]}</small></span><b>${fmt(s.rows.length)}</b></div>`).join('')}</div>
    <p>${t('Share only the Contacts sheet if the original data should stay private.','如需保护原始数据，请只分享联系人表。')}</p>
    <div class="end">${button('close',t('Cancel','取消'))}${button('download',t('Download .xlsx','下载 .xlsx'),'down','btn primary')}</div>`);
  modal.querySelector('[data-do="download"]').onclick=()=>{
    try {
      const name = file.replace(/\.[^.]*$/,'').replace(/[^\p{L}\p{N}_ -]/gu,'_').slice(0,90);
      download((name||'listwell')+'-cleaned.xlsx',ListwellXlsx.encode(groups),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      modal.close();
      notice(t('Excel workbook prepared.','已生成 Excel 文件。'));
    } catch(err){showError(err);}
  };
}
function help() {
  const lines = zh ? [
    ['从示例开始','一家虚构的设计工作室把询盘合并成了一份名单。点开第 3 行，可以看到同一个人用两种不同格式登记了电话。'],
    ['核对与更正','点击统计数字筛选。姓名、邮箱、电话和公司规范化后都一致才去重。共用邮箱或电话但资料不同的记录会留给你核实。'],
    ['尝试一次修改','在示例中，选择 Asha Patel 的第 5 行，把两个 @ 改为一个并保存。核实后才更改真实数据。'],
    ['导出或换一份名单','导出会包含全部原始列和修改记录。只检查邮箱格式和澳洲常规手机、座机格式。文件不会上传，刷新会清空导入和修改。']
  ] : [
    ['Start with the sample','A fictional design studio combined several enquiry lists. Select row 3 to see how two phone formats point to the same person.'],
    ['Check the matches','Filter using the counts. Only matching names, emails, phones and companies are deduplicated after formatting. Shared details with a conflict go to Review.'],
    ['Try an edit','In the sample, edit Asha Patel on row 5. Replace the double @ with one @ and save. With real data, always confirm the correction first.'],
    ['Export or import your list','The workbook includes original columns and changes. Checks cover email syntax and standard Australian mobiles and landlines. Your data stays in memory until you reload or replace it.']
  ];
  openDialog(t('How it works','使用说明'), lines.map(([h,p],i)=>`<h3>${i+1}. ${h}</h3><p>${p}</p>`).join('')+button('close',t('Got it','知道了'),'check','btn primary'));
}
const actions = {
  close:()=>modal.close(), lang:()=>{zh=!zh; render();},
  csv:()=>download(sampleName,'\uFEFF'+ListwellSample,'text/csv;charset=utf-8'),
  help, import:importDialog, export:exportDialog, edit:editDialog,
  reset:()=>openDialog(t('Restore sample?','恢复示例？'),`<p>${t('The current list and edits will be cleared. Your source file stays unchanged.','当前名单和修改将清空，原文件不会改动。')}</p>
    <div class="end">${button('close',t('Cancel','取消'))}${button('restore',t('Restore sample','恢复示例'),'reset','btn primary')}</div>`),
  restore:()=>{load(Listwell.parse(ListwellSample),sampleName,true);modal.close();},
  related:b=>showRow(Number(b.dataset.target)), undo:()=>saveChanges(null),
  prev:()=>{page--;update();}, next:()=>{page++;update();}, clear:()=>filterBy('all',true)
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if (!b) return;
  if (b.dataset.filter) filterBy(b.dataset.filter,true);
  if (b.dataset.id) select(Number(b.dataset.id));
  if (b.dataset.do) actions[b.dataset.do]?.(b);
});
$('#tools').addEventListener('input',e=>{
  if (e.target.id==='query') {query=e.target.value; page=0; update();}
});
$('#tools').addEventListener('change',e=>{if(e.target.id==='filter') filterBy(e.target.value);});
modal.addEventListener('close',()=>{if(!modal.open){pending=null;modal.replaceChildren();}});
modal.addEventListener('click',e=>{
  if (e.target===modal && !modal.querySelector('form')) modal.close();
});
mobile.addEventListener('change',()=>{if (modal.className==='sheet') modal.close(); update();});
window.addEventListener('hashchange',()=>{zh=location.hash==='#zh';render();});
load(Listwell.parse(ListwellSample),sampleName,true);
})();
