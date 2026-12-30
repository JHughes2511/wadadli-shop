// Stockists, manufacturers, and models/influencers: private lists in the admin portal.
const LISTS = {
  stockist: {
    title: 'Stockists', one: 'store',
    status: { draft: 'Draft', sent: 'Sent', replied: 'Replied', interested: 'Interested', ordering: 'Ordering', passed: 'Passed' },
    pill: { sent: 'shipped', replied: 'coming_soon', interested: 'coming_soon', ordering: 'paid', passed: 'cancelled' },
    fields: [['contact', 'Contact person'], ['email', 'Email', 'email'], ['phone', 'Phone'], ['website', 'Website'], ['city', 'City'], ['country', 'Country'], ['sent_on', 'Email sent on', 'date'], ['replied_on', 'They replied on', 'date'], ['follow_up_on', 'Follow up on', 'date'], ['notes', 'Notes (terms, samples, line sheet…)', 'area']],
    logs: [['orders', 'Orders from this store', 'Add order', [['date', 'Date', 'date'], ['items', 'Items and sizes'], ['qty', 'Quantity', 'number'], ['total_cents', 'Wholesale total ($)', 'money'], ['paid', 'Paid', 'check']]]],
    sub: (p) => [p.city, p.country].filter(Boolean).join(', '),
    csv: ['name', 'status', 'contact', 'email', 'phone', 'website', 'city', 'country', 'sent_on', 'replied_on', 'follow_up_on', 'order_count', 'order_total', 'notes']
  },
  maker: {
    title: 'Manufacturers', one: 'manufacturer',
    status: { researching: 'Researching', contacted: 'Contacted', replied: 'Replied', sampling: 'Sampling', approved: 'Approved', not_a_fit: 'Not a fit' },
    pill: { contacted: 'shipped', replied: 'coming_soon', sampling: 'coming_soon', approved: 'paid', not_a_fit: 'cancelled' },
    fields: [['activity', 'Active or pending?', 'select', ['', 'Active', 'Pending (waiting on them)', 'Pending (waiting on us)', 'Inactive']], ['contact', 'Contact person'], ['email', 'Email', 'email'], ['phone', 'Phone'], ['website', 'Website'], ['region', 'Region (e.g. Japan, Portugal)'], ['location', 'Location (city / address)'], ['makes', 'What they can produce', 'area'], ['details', 'Site details (fabrics, methods, capabilities)', 'area'], ['moq', 'Minimum order'], ['sample_cost', 'Sample cost'], ['unit_price', 'Unit price'], ['lead_time', 'Lead time'], ['contacted_on', 'First contacted on', 'date'], ['replied_on', 'They replied on', 'date'], ['follow_up_on', 'Follow up on', 'date'], ['notes', 'Notes', 'area']],
    logs: [
      ['actions', 'Action items', 'Add action', [['task', 'What needs doing'], ['owner', 'Who'], ['due', 'Due', 'date'], ['done', 'Done', 'check']]],
      ['samples', 'Sampling', 'Add sample step', [['date', 'Date', 'date'], ['item', 'Item'], ['stage', 'Stage', 'select', ['Requested', 'Tech pack sent', 'Quoted', 'Sample paid', 'In production', 'Shipped to us', 'Received', 'Revisions', 'Approved', 'Dropped']], ['cost', 'Cost (with currency)'], ['note', 'Notes', 'area']]],
      ['pricing', 'Product pricing', 'Add price', [['product', 'Product'], ['price', 'Unit price (with currency)'], ['moq', 'Minimum quantity'], ['note', 'Notes']]],
      ['orders', 'Past orders', 'Add order', [['date', 'Date', 'date'], ['items', 'Items'], ['qty', 'Quantity', 'number'], ['cost', 'Total cost (with currency)'], ['stage', 'Stage', 'select', ['Ordered', 'In production', 'Shipped', 'Received', 'Cancelled']], ['paid', 'Paid', 'check']]],
      ['comms', 'Communication summaries', 'Add note', [['date', 'Date', 'date'], ['who', 'From / with'], ['summary', 'Short summary', 'area']]]
    ],
    sub: (p) => [p.region, p.makes].filter(Boolean).join(' · '),
    csv: ['name', 'status', 'contact', 'email', 'phone', 'website', 'region', 'location', 'makes', 'details', 'moq', 'sample_cost', 'unit_price', 'lead_time', 'contacted_on', 'replied_on', 'follow_up_on', 'notes']
  },
  person: {
    title: 'Models & Influencers', one: 'person',
    status: { to_send: 'To send', sent: 'Sent', delivered: 'Delivered', posted: 'Posted', passed: 'Passed' },
    pill: { sent: 'shipped', delivered: 'coming_soon', posted: 'paid', passed: 'cancelled' },
    fields: [['role', 'Model or influencer?', 'select', ['', 'Influencer', 'Model', 'Both']], ['instagram', 'Instagram'], ['email', 'Email', 'email'], ['phone', 'Phone'], ['stylist', 'Stylist'], ['stylist_instagram', 'Stylist Instagram'], ['height', 'Height'], ['size', 'Size'], ['address', 'Mailing address', 'area'], ['location', 'Location'], ['follow_up_on', 'Follow up on', 'date'], ['notes', 'Notes', 'area']],
    logs: [['sends', 'Product sent', 'Add shipment', [['sent_on', 'Sent', 'date'], ['delivered_on', 'Delivered', 'date'], ['items', 'Items and sizes', 'area'], ['tracking', 'Tracking number'], ['value', 'Value'], ['note', 'Notes (posts, feedback)']]]],
    sub: (p) => [p.role, p.location, p.size && 'Size ' + p.size].filter(Boolean).join(' · '),
    csv: ['name', 'status', 'role', 'instagram', 'email', 'phone', 'stylist', 'stylist_instagram', 'height', 'size', 'address', 'location', 'shipments', 'follow_up_on', 'notes']
  }
};
const filters = { stockist: { q: '', status: '' }, maker: { q: '', status: '' }, person: { q: '', status: '' } };
const TAB_KINDS = { stockists: 'stockist', makers: 'maker', people: 'person' };
const handle = (v) => String(v || '').trim().replace(/^@/, '');
// The newest value of one column across a person's shipments.
const latest = (p, k) => (p.sends || []).map((s) => s[k]).filter(Boolean).sort().pop() || '';
const shipments = (p) => (p.sends || []).map((s) => [s.sent_on, s.delivered_on && 'delivered ' + s.delivered_on, s.items, s.tracking && 'tracking ' + s.tracking, s.value].filter(Boolean).join(', ')).join(' | ');
const today = () => new Date().toLocaleDateString('en-CA');
const link = (u) => (/^https?:\/\//i.test(u) ? u : 'https://' + u);
const due = (p) => p.follow_up_on && p.follow_up_on <= today() && !['passed', 'not_a_fit'].includes(p.status);
const openActions = (p) => (p.actions || []).filter((a) => !a.done);
const total = (p) => (p.orders || []).reduce((n, o) => n + o.total_cents, 0);

export const loadPartners = async (api, tab) => (await api('/partners?kind=' + TAB_KINDS[tab])).items;

export function partnerView(m, kind, ctx) {
  const L = LISTS[kind];
  if (ctx.state.partner) return editor(m, kind, L, ctx);
  const { esc, usd } = ctx;
  const all = (ctx.state.partners || []).filter((p) => p.kind === kind);
  const f = filters[kind];
  const count = (...s) => all.filter((p) => s.includes(p.status)).length;
  const stats = kind === 'stockist'
    ? [[all.length, 'Stores'], [all.filter((p) => p.sent_on).length, 'Emailed'], [all.filter((p) => p.replied_on).length, 'Replied'], [count('ordering'), 'Ordering'], [usd(all.reduce((n, p) => n + total(p), 0)), 'Wholesale orders']]
    : kind === 'person' ? [[all.length, 'People'], [all.filter((p) => (p.sends || []).length).length, 'Product assigned'], [all.filter((p) => latest(p, 'delivered_on')).length, 'Delivered'], [count('posted'), 'Posted']]
    : [[all.length, 'Manufacturers'], [all.filter((p) => p.contacted_on).length, 'Contacted'], [count('sampling'), 'Sampling'], [count('approved'), 'Approved']];
  const dueList = all.filter(due);
  const row = (p) => `<tr data-id="${p.id}" style="cursor:pointer"><td><b>${esc(p.name)}</b><div class="muted">${esc(L.sub(p))}</div>${p.activity || openActions(p).length ? `<div class="muted">${esc([p.activity, openActions(p).length ? openActions(p).length + ' open action(s)' : ''].filter(Boolean).join(' · '))}</div>` : ''}</td>
    <td class="hide-sm">${esc(kind === 'person' ? (p.instagram ? '@' + handle(p.instagram) : '') : p.contact)}<div class="muted">${esc(p.email)}</div></td>
    <td class="hide-sm">${esc((kind === 'stockist' ? p.sent_on : kind === 'person' ? latest(p, 'sent_on') : p.contacted_on) || '—')}</td><td class="hide-sm">${esc((kind === 'person' ? latest(p, 'delivered_on') : p.replied_on) || '—')}</td>
    <td><span class="pill ${L.pill[p.status] || ''}">${L.status[p.status]}</span>${due(p) ? ' <span class="pill unmatched">Follow up</span>' : ''}</td></tr>`;
  const shown = () => all.filter((p) => (!f.status || p.status === f.status) && (!f.q || JSON.stringify(p).toLowerCase().includes(f.q.toLowerCase())));
  const todo = kind === 'maker' ? all.flatMap((p) => openActions(p).map((a) => ({ ...a, id: p.id, name: p.name }))).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')) : [];
  m.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">${L.title}</h2><div class="row"><button class="b ghost" id="p-csv">Download file (CSV)</button><button class="b" id="p-new">Add ${L.one}</button></div></div>
  <div class="status-grid" style="margin:12px 0">${stats.map(([n, l]) => `<div class="stat"><b>${n}</b>${l}</div>`).join('')}</div>
  ${dueList.length ? `<div class="card"><b>Due for a follow-up:</b> ${dueList.map((p) => `<a href="#" data-id="${p.id}">${esc(p.name)}</a>`).join(', ')}</div>` : ''}
  ${todo.length ? `<div class="card"><b>Open action items</b><table>${todo.map((a) => `<tr><td><a href="#" data-id="${a.id}">${esc(a.name)}</a></td><td>${esc(a.task)}</td><td>${esc(a.owner)}</td><td>${esc(a.due)}</td></tr>`).join('')}</table></div>` : ''}
  <div class="filters"><select id="p-st"><option value="">All statuses</option>${Object.entries(L.status).map(([k, l]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="search"><input id="p-q" placeholder="Search name, place, notes" value="${esc(f.q)}"></div></div>
  <div class="card"><table><thead><tr><th>Name</th><th class="hide-sm">${kind === 'person' ? 'Instagram' : 'Contact'}</th><th class="hide-sm">${kind === 'maker' ? 'Contacted' : 'Sent'}</th><th class="hide-sm">${kind === 'person' ? 'Delivered' : 'Replied'}</th><th>Status</th></tr></thead><tbody id="p-rows"></tbody></table></div>`;
  const open = (id) => { ctx.state.partner = structuredClone(all.find((p) => p.id === Number(id))); ctx.render(); window.scrollTo(0, 0); };
  const bind = (el) => el.querySelectorAll('[data-id]').forEach((n) => { n.onclick = (e) => { e.preventDefault(); open(n.dataset.id); }; });
  const draw = () => { const body = m.querySelector('#p-rows'); body.innerHTML = shown().map(row).join('') || `<tr><td colspan="5" class="muted">Nothing here yet.</td></tr>`; bind(body); };
  bind(m); draw();
  m.querySelector('#p-st').onchange = (e) => { f.status = e.target.value; draw(); };
  m.querySelector('#p-q').oninput = (e) => { f.q = e.target.value; draw(); };
  m.querySelector('#p-new').onclick = () => { ctx.state.partner = { name: '', status: Object.keys(L.status)[0] }; ctx.render(); };
  m.querySelector('#p-csv').onclick = () => download(L, shown(), usd);
}

function download(L, items, usd) {
  // A leading = + - @ would be run as a formula by spreadsheet apps, so those cells get a quote mark.
  const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = items.map((p) => L.csv.map((k) => cell(k === 'status' ? L.status[p.status] : k === 'order_count' ? (p.orders || []).length : k === 'order_total' ? usd(total(p)) : k === 'shipments' ? shipments(p) : p[k])).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [L.csv.join(','), ...rows].join('\r\n')], { type: 'text/csv' }));
  a.download = 'wadadli-' + L.title.toLowerCase().replace(/[^a-z]+/g, '-') + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function editor(m, kind, L, ctx) {
  const { esc, api, toast, run, dollarsToCents } = ctx;
  const p = ctx.state.partner;
  const control = (attr, type, value, options) => {
    if (type === 'area') return `<textarea ${attr}>${esc(value)}</textarea>`;
    if (type === 'select') return `<select ${attr}>${[...new Set(['', ...options, value || ''])].map((o) => `<option value="${esc(o)}" ${o === (value || '') ? 'selected' : ''}>${esc(o || '—')}</option>`).join('')}</select>`;
    if (type === 'check') return `<input type="checkbox" ${attr} ${value ? 'checked' : ''}>`;
    if (type === 'money') return `<input ${attr} inputmode="decimal" value="${value ? (value / 100).toFixed(2) : ''}">`;
    return `<input ${attr} type="${type || 'text'}" value="${esc(value || '')}">`;
  };
  const field = (attr, [, label, type, options], value) => `<div${type === 'area' ? ' style="grid-column:1/-1"' : ''}><label>${label}</label>${control(attr, type, value, options)}</div>`;
  const section = ([log, title, addLabel, columns]) => `<h3>${title}</h3><div class="card">${(p[log] || []).map((row, i) => `<div class="grid" data-log="${log}" data-i="${i}" style="border-bottom:1px solid #eee;padding-bottom:10px;margin-bottom:6px">${columns.map((c) => field(`data-col="${c[0]}"`, c, row[c[0]])).join('')}<div style="align-self:end"><a href="#" data-rm>Remove</a></div></div>`).join('') || '<p class="muted">Nothing yet.</p>'}
    <button class="b ghost" data-add="${log}">${addLabel}</button></div>`;
  m.innerHTML = `<button class="b ghost" id="p-back">← ${L.title}</button>
  <div class="card" style="margin-top:12px"><div class="grid"><div><label>Name</label><input id="f-name" value="${esc(p.name)}"></div>
    <div><label>Status</label><select id="f-status">${Object.entries(L.status).map(([k, l]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${L.fields.map((f) => field(`id="f-${f[0]}"`, f, p[f[0]])).join('')}</div>
    <div class="row" style="margin-top:8px">${p.website ? `<a href="${esc(link(p.website))}" target="_blank" rel="noopener noreferrer">Open website</a>` : ''}${p.instagram ? `<a href="https://www.instagram.com/${encodeURIComponent(handle(p.instagram))}/" target="_blank" rel="noopener noreferrer">Open Instagram</a>` : ''}${p.email ? `<a href="mailto:${esc(p.email)}">Email them</a>` : ''}</div></div>
  ${L.logs.map(section).join('')}
  <div class="row" style="margin-top:14px"><button class="b" id="p-save">Save</button>${p.id ? '<button class="b warn" id="p-del">Delete</button>' : ''}</div>`;
  const $ = (s) => m.querySelector(s);
  // Copy what is typed back into the entry, so adding or removing a row never loses anything.
  const read = () => {
    p.name = $('#f-name').value; p.status = $('#f-status').value;
    L.fields.forEach(([k]) => { p[k] = $('#f-' + k).value; });
    L.logs.forEach(([log, , , columns]) => {
      p[log] = [...m.querySelectorAll(`[data-log="${log}"]`)].map((el) => Object.fromEntries(columns.map(([c, , type]) => {
        const input = el.querySelector(`[data-col="${c}"]`);
        return [c, type === 'check' ? input.checked : type === 'money' ? dollarsToCents(input.value) : input.value];
      })));
    });
  };
  const back = () => { ctx.state.partner = null; ctx.reload(); };
  $('#p-back').onclick = back;
  $('#p-save').onclick = run(async () => { read(); await api('/partners', { kind, item: p }); toast('Saved'); back(); });
  if ($('#p-del')) $('#p-del').onclick = run(async () => { if (!confirm('Delete ' + p.name + '?')) return; await api('/partners/' + p.id, undefined, 'DELETE'); back(); });
  m.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => { read(); p[b.dataset.add].push({}); ctx.render(); }; });
  m.querySelectorAll('[data-rm]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); read(); const el = a.closest('[data-log]'); p[el.dataset.log].splice(Number(el.dataset.i), 1); ctx.render(); }; });
}
