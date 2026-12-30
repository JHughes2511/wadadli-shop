// Stockists and manufacturers: two private lists in the admin portal.
const LISTS = {
  stockist: {
    title: 'Stockists', one: 'store',
    status: { draft: 'Draft', sent: 'Sent', replied: 'Replied', interested: 'Interested', ordering: 'Ordering', passed: 'Passed' },
    pill: { sent: 'shipped', replied: 'coming_soon', interested: 'coming_soon', ordering: 'paid', passed: 'cancelled' },
    fields: [['contact', 'Contact person'], ['email', 'Email', 'email'], ['phone', 'Phone'], ['website', 'Website'], ['city', 'City'], ['country', 'Country'], ['sent_on', 'Email sent on', 'date'], ['replied_on', 'They replied on', 'date'], ['follow_up_on', 'Follow up on', 'date'], ['notes', 'Notes (terms, samples, line sheet…)', 'area']],
    sub: (p) => [p.city, p.country].filter(Boolean).join(', '),
    csv: ['name', 'status', 'contact', 'email', 'phone', 'website', 'city', 'country', 'sent_on', 'replied_on', 'follow_up_on', 'order_count', 'order_total', 'notes']
  },
  maker: {
    title: 'Manufacturers', one: 'manufacturer',
    status: { researching: 'Researching', contacted: 'Contacted', replied: 'Replied', sampling: 'Sampling', approved: 'Approved', not_a_fit: 'Not a fit' },
    pill: { contacted: 'shipped', replied: 'coming_soon', sampling: 'coming_soon', approved: 'paid', not_a_fit: 'cancelled' },
    fields: [['contact', 'Contact person'], ['email', 'Email', 'email'], ['phone', 'Phone'], ['website', 'Website'], ['region', 'Region (e.g. Japan, Portugal)'], ['location', 'Location (city / address)'], ['makes', 'What they can produce', 'area'], ['details', 'Site details (fabrics, methods, capabilities)', 'area'], ['moq', 'Minimum order'], ['sample_cost', 'Sample cost'], ['unit_price', 'Unit price'], ['lead_time', 'Lead time'], ['contacted_on', 'First contacted on', 'date'], ['replied_on', 'They replied on', 'date'], ['follow_up_on', 'Follow up on', 'date'], ['notes', 'Notes', 'area']],
    sub: (p) => [p.region, p.makes].filter(Boolean).join(' · '),
    csv: ['name', 'status', 'contact', 'email', 'phone', 'website', 'region', 'location', 'makes', 'details', 'moq', 'sample_cost', 'unit_price', 'lead_time', 'contacted_on', 'replied_on', 'follow_up_on', 'notes']
  }
};
const filters = { stockist: { q: '', status: '' }, maker: { q: '', status: '' } };
const today = () => new Date().toLocaleDateString('en-CA');
const link = (u) => (/^https?:\/\//i.test(u) ? u : 'https://' + u);
const due = (p) => p.follow_up_on && p.follow_up_on <= today() && !['passed', 'not_a_fit'].includes(p.status);
const total = (p) => (p.orders || []).reduce((n, o) => n + o.total_cents, 0);

export const loadPartners = async (api, tab) => (await api('/partners?kind=' + (tab === 'makers' ? 'maker' : 'stockist'))).items;

export function partnerView(m, kind, ctx) {
  const L = LISTS[kind];
  if (ctx.state.partner) return editor(m, kind, L, ctx);
  const { esc, usd } = ctx;
  const all = (ctx.state.partners || []).filter((p) => p.kind === kind);
  const f = filters[kind];
  const count = (...s) => all.filter((p) => s.includes(p.status)).length;
  const stats = kind === 'stockist'
    ? [[all.length, 'Stores'], [all.filter((p) => p.sent_on).length, 'Emailed'], [all.filter((p) => p.replied_on).length, 'Replied'], [count('ordering'), 'Ordering'], [usd(all.reduce((n, p) => n + total(p), 0)), 'Wholesale orders']]
    : [[all.length, 'Manufacturers'], [all.filter((p) => p.contacted_on).length, 'Contacted'], [count('sampling'), 'Sampling'], [count('approved'), 'Approved']];
  const dueList = all.filter(due);
  const row = (p) => `<tr data-id="${p.id}" style="cursor:pointer"><td><b>${esc(p.name)}</b><div class="muted">${esc(L.sub(p))}</div></td>
    <td class="hide-sm">${esc(p.contact)}<div class="muted">${esc(p.email)}</div></td>
    <td class="hide-sm">${esc((kind === 'stockist' ? p.sent_on : p.contacted_on) || '—')}</td><td class="hide-sm">${esc(p.replied_on || '—')}</td>
    <td><span class="pill ${L.pill[p.status] || ''}">${L.status[p.status]}</span>${due(p) ? ' <span class="pill unmatched">Follow up</span>' : ''}</td></tr>`;
  const shown = () => all.filter((p) => (!f.status || p.status === f.status) && (!f.q || JSON.stringify(p).toLowerCase().includes(f.q.toLowerCase())));
  m.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">${L.title}</h2><div class="row"><button class="b ghost" id="p-csv">Download file (CSV)</button><button class="b" id="p-new">Add ${L.one}</button></div></div>
  <div class="status-grid" style="margin:12px 0">${stats.map(([n, l]) => `<div class="stat"><b>${n}</b>${l}</div>`).join('')}</div>
  ${dueList.length ? `<div class="card"><b>Due for a follow-up:</b> ${dueList.map((p) => `<a href="#" data-id="${p.id}">${esc(p.name)}</a>`).join(', ')}</div>` : ''}
  <div class="filters"><select id="p-st"><option value="">All statuses</option>${Object.entries(L.status).map(([k, l]) => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="search"><input id="p-q" placeholder="Search name, place, notes" value="${esc(f.q)}"></div></div>
  <div class="card"><table><thead><tr><th>Name</th><th class="hide-sm">Contact</th><th class="hide-sm">${kind === 'stockist' ? 'Sent' : 'Contacted'}</th><th class="hide-sm">Replied</th><th>Status</th></tr></thead><tbody id="p-rows"></tbody></table></div>`;
  const open = (id) => { ctx.state.partner = structuredClone(all.find((p) => p.id === Number(id))); ctx.render(); window.scrollTo(0, 0); };
  const bind = (el) => el.querySelectorAll('[data-id]').forEach((n) => { n.onclick = (e) => { e.preventDefault(); open(n.dataset.id); }; });
  const draw = () => { const body = m.querySelector('#p-rows'); body.innerHTML = shown().map(row).join('') || `<tr><td colspan="5" class="muted">Nothing here yet.</td></tr>`; bind(body); };
  bind(m); draw();
  m.querySelector('#p-st').onchange = (e) => { f.status = e.target.value; draw(); };
  m.querySelector('#p-q').oninput = (e) => { f.q = e.target.value; draw(); };
  m.querySelector('#p-new').onclick = () => { ctx.state.partner = { name: '', status: Object.keys(L.status)[0], orders: [] }; ctx.render(); };
  m.querySelector('#p-csv').onclick = () => download(L, shown(), usd);
}

function download(L, items, usd) {
  // A leading = + - @ would be run as a formula by spreadsheet apps, so those cells get a quote mark.
  const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = items.map((p) => L.csv.map((k) => cell(k === 'status' ? L.status[p.status] : k === 'order_count' ? (p.orders || []).length : k === 'order_total' ? usd(total(p)) : p[k])).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [L.csv.join(','), ...rows].join('\r\n')], { type: 'text/csv' }));
  a.download = 'wadadli-' + L.title.toLowerCase() + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function editor(m, kind, L, ctx) {
  const { esc, usd, api, toast, run, dollarsToCents } = ctx;
  const p = ctx.state.partner;
  const input = ([k, l, type]) => `<div${type === 'area' ? ' style="grid-column:1/-1"' : ''}><label>${l}</label>${type === 'area' ? `<textarea id="f-${k}">${esc(p[k])}</textarea>` : `<input id="f-${k}" type="${type || 'text'}" value="${esc(p[k])}">`}</div>`;
  const orders = p.orders || (p.orders = []);
  m.innerHTML = `<button class="b ghost" id="p-back">← ${L.title}</button>
  <div class="card" style="margin-top:12px"><div class="grid"><div><label>Name</label><input id="f-name" value="${esc(p.name)}"></div>
    <div><label>Status</label><select id="f-status">${Object.entries(L.status).map(([k, l]) => `<option value="${k}" ${p.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${L.fields.map(input).join('')}</div>
    <div class="row" style="margin-top:8px">${p.website ? `<a href="${esc(link(p.website))}" target="_blank" rel="noopener noreferrer">Open website</a>` : ''}${p.email ? `<a href="mailto:${esc(p.email)}">Email them</a>` : ''}</div></div>
  ${kind === 'stockist' ? `<h3>Orders from this store</h3><div class="card">${orders.length ? `<table><tr><th>Date</th><th>Items and sizes</th><th>Qty</th><th>Total</th><th>Paid</th><th></th></tr>${orders.map((o, i) => `<tr><td>${esc(o.date)}</td><td>${esc(o.items)}</td><td>${o.qty}</td><td>${usd(o.total_cents)}</td><td><input type="checkbox" data-paid="${i}" ${o.paid ? 'checked' : ''}></td><td><a href="#" data-rm="${i}">Remove</a></td></tr>`).join('')}</table>` : '<p class="muted">No orders yet.</p>'}
    <div class="grid"><div><label>Date</label><input type="date" id="o-date" value="${today()}"></div><div><label>Items and sizes</label><input id="o-items"></div><div><label>Quantity</label><input type="number" id="o-qty"></div><div><label>Wholesale total ($)</label><input id="o-total"></div></div>
    <div class="row" style="margin-top:10px"><button class="b ghost" id="o-add">Add order</button></div></div>` : ''}
  <div class="row"><button class="b" id="p-save">Save</button>${p.id ? '<button class="b warn" id="p-del">Delete</button>' : ''}</div>`;
  const $ = (s) => m.querySelector(s);
  const read = () => { p.name = $('#f-name').value; p.status = $('#f-status').value; L.fields.forEach(([k]) => { p[k] = $('#f-' + k).value; }); };
  const save = async () => { await api('/partners', { kind, item: p }); };
  const back = () => { ctx.state.partner = null; ctx.reload(); };
  $('#p-back').onclick = back;
  $('#p-save').onclick = run(async () => { read(); await save(); toast('Saved'); back(); });
  if ($('#p-del')) $('#p-del').onclick = run(async () => { if (!confirm('Delete ' + p.name + '?')) return; await api('/partners/' + p.id, undefined, 'DELETE'); back(); });
  if ($('#o-add')) $('#o-add').onclick = () => {
    read();
    const items = $('#o-items').value.trim(); if (!items) return toast('Add what they ordered.');
    orders.push({ date: $('#o-date').value, items, qty: Number($('#o-qty').value) || 0, total_cents: dollarsToCents($('#o-total').value), paid: false });
    if (p.status !== 'ordering') p.status = 'ordering';
    ctx.render(); toast('Order added. Press Save to keep it.');
  };
  m.querySelectorAll('[data-rm]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); read(); orders.splice(Number(a.dataset.rm), 1); ctx.render(); }; });
  m.querySelectorAll('[data-paid]').forEach((c) => { c.onchange = () => { orders[Number(c.dataset.paid)].paid = c.checked; }; });
}
