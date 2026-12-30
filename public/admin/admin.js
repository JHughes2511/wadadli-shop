// Wadadli admin portal: orders, Zelle payments, shipping labels, products, site content,
// customers and points, and shop settings. Talks to /api/admin/*.
import { partnerView, loadPartners } from './partners.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usd = (c) => '$' + ((c || 0) / 100).toFixed(2);
const dollarsToCents = (v) => Math.round(parseFloat(String(v).replace(/[^0-9.]/g, '')) * 100) || 0;
const STATUS = { awaiting_payment: 'Awaiting payment', paid: 'Paid · to ship', shipped: 'Shipped', ready_for_pickup: 'Ready for pickup', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired' };
const PSTATUS = { active: 'For sale', sold_out: 'Sold out', coming_soon: 'Coming soon', hidden: 'Hidden' };
const CATS = ['tees', 'hoodies', 'hats', 'denim', 'accessories'];

async function api(path, body, method) {
  const opts = { method: method || (body !== undefined ? 'POST' : 'GET'), credentials: 'same-origin', headers: {} };
  if (body instanceof Blob) { opts.body = body; opts.headers['content-type'] = body.type; }
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['content-type'] = 'application/json'; }
  const r = await fetch('/api/admin' + path, opts);
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && path !== '/login') { state.authed = false; render(); }
  if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
  return j;
}
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
const run = (fn) => async (e) => { const b = e && e.currentTarget; if (b) b.disabled = true; try { await fn(e); } catch (err) { toast(err.message); } if (b && document.body.contains(b)) b.disabled = false; };

const state = { authed: null, tab: 'home', summary: null, orders: [], oFilter: 'open', oQuery: '', open: null, rates: {}, payments: [], products: [], editing: null, content: [], customers: [], cQuery: '', settings: null, notify: [] };
const app = $('#app');
const ctx = { state, api, esc, usd, toast, run, dollarsToCents, reload: () => load(state.tab), render: () => render() };

// ---------------- shell ----------------
async function boot() {
  try { state.summary = await api('/summary'); state.authed = true; } catch (e) { if (state.authed !== false) state.authed = false; }
  render(); if (state.authed) load(state.tab);
}
function render() {
  if (!state.authed) return renderLogin();
  const s = state.summary || {};
  const tabs = [['home', 'Home'], ['orders', 'Orders', s.to_ship], ['payments', 'Payments', s.unmatched], ['products', 'Products'], ['stockists', 'Stockists'], ['makers', 'Manufacturers'], ['people', 'Models & Influencers'], ['content', 'Diary & community'], ['customers', 'Customers'], ['settings', 'Settings']];
  app.innerHTML = `<header><img src="/img/brand/logo-white.png" alt="Wadadli"><span>Admin</span><span class="sp"></span><a href="/" target="_blank" style="color:#fff;font-size:13px">View shop</a><button class="b ghost" id="out" style="padding:5px 10px">Sign out</button></header>
  <nav>${tabs.map(([k, l, n]) => `<button data-tab="${k}" class="${state.tab === k ? 'on' : ''}">${l}${n ? `<span class="badge">${n}</span>` : ''}</button>`).join('')}</nav>
  <main id="main"></main>`;
  $$('nav button').forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; state.editing = null; state.partner = null; render(); load(state.tab); });
  $('#out').onclick = run(async () => { await api('/logout', {}); state.authed = false; render(); });
  view();
}
function renderLogin() {
  app.innerHTML = `<div class="login card"><img src="/img/brand/logo-dark.png" alt="Wadadli" style="height:28px"><h2 style="margin-top:16px">Admin sign in</h2>
  <form id="lf"><label>Password</label><input type="password" id="pw" autocomplete="current-password" required><p class="err" id="le"></p><button class="b" style="width:100%">Sign in</button></form></div>`;
  $('#lf').onsubmit = async (e) => { e.preventDefault(); try { await api('/login', { password: $('#pw').value }); state.authed = true; await boot(); } catch (err) { $('#le').textContent = err.message; } };
}
async function load(tab) {
  try {
    state.summary = await api('/summary');
    if (tab === 'orders') state.orders = (await api('/orders?status=' + (state.oFilter === 'open' ? 'all' : state.oFilter) + '&q=' + encodeURIComponent(state.oQuery))).orders;
    if (tab === 'payments') state.payments = (await api('/payments')).payments;
    if (tab === 'products') state.products = (await api('/products')).products;
    if (tab === 'stockists' || tab === 'makers' || tab === 'people') state.partners = await loadPartners(api, tab);
    if (tab === 'content') state.content = (await api('/content')).items;
    if (tab === 'customers') { state.customers = (await api('/customers?q=' + encodeURIComponent(state.cQuery))).customers; state.notify = (await api('/notify')).requests; }
    if (tab === 'settings' || tab === 'home') state.settings = await api('/settings');
  } catch (e) { toast(e.message); }
  render();
}
function view() {
  const m = $('#main');
  ({ home: vHome, orders: vOrders, payments: vPayments, products: vProducts, content: vContent, stockists: (el) => partnerView(el, 'stockist', ctx), makers: (el) => partnerView(el, 'maker', ctx), people: (el) => partnerView(el, 'person', ctx), customers: vCustomers, settings: vSettings })[state.tab](m);
}

// ---------------- home ----------------
function vHome(m) {
  const s = state.summary || {}; const sv = s.services || {}; const cfg = state.settings || {};
  const chk = (ok, label, help) => `<div class="check"><span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '•'}</span><span>${label}${ok ? '' : ` <span class="muted">${help}</span>`}</span></div>`;
  m.innerHTML = `<h2>Today</h2>
  <div class="status-grid">
    <div class="stat"><b>${s.to_ship || 0}</b>Paid, to ship or hand over</div>
    <div class="stat"><b>${s.awaiting || 0}</b>Waiting on Zelle</div>
    <div class="stat"><b>${s.unmatched || 0}</b>Payments to check</div>
    <div class="stat"><b>${s.customers || 0}</b>Points members</div>
    <div class="stat"><b>${s.subscribers || 0}</b>Email list</div>
  </div>
  <h3>Setup</h3><div class="card">
    ${chk(!!(cfg.zelle && cfg.zelle.handle), 'Zelle email or phone set', 'Add it in Settings so customers know where to pay.')}
    ${chk(sv.zelle_ingest, 'Zelle auto-matching secret set', 'Add ZELLE_INGEST_SECRET in Cloudflare (README step 5).')}
    ${chk(sv.email, 'Email sending (sign-in codes)', 'Add RESEND_API_KEY and MAIL_FROM (README step 6). Until then, Points sign-in is off.')}
    ${chk(sv.order_emails, 'Order emails to customers', 'Optional. Set SEND_ORDER_EMAILS to true once email works.')}
    ${chk(sv.shippo, 'Shippo labels', 'Add SHIPPO_API_KEY (README step 7). You can still ship and type tracking numbers by hand.')}
    ${chk(sv.images, 'Photo uploads', 'Optional. Connect an R2 bucket named IMAGES (README, optional step).')}
  </div>`;
}

// ---------------- orders ----------------
function vOrders(m) {
  const list = state.oFilter === 'open' ? state.orders.filter((o) => ['awaiting_payment', 'paid', 'ready_for_pickup'].includes(o.status)) : state.orders;
  m.innerHTML = `<div class="filters">
    <select id="of">${[['open', 'Open orders'], ['all', 'All'], ...Object.entries(STATUS)].map(([k, l]) => `<option value="${k}" ${state.oFilter === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="search"><input id="oq" placeholder="Search code, name, email" value="${esc(state.oQuery)}"><button class="b ghost" id="os">Search</button></div></div>
  ${list.length ? list.map(orderCard).join('') : '<p class="muted">No orders here.</p>'}`;
  $('#of').onchange = (e) => { state.oFilter = e.target.value; load('orders'); };
  $('#os').onclick = () => { state.oQuery = $('#oq').value.trim(); load('orders'); };
  $('#oq').onkeydown = (e) => { if (e.key === 'Enter') $('#os').click(); };
  $$('[data-open]').forEach((el) => el.onclick = () => { state.open = state.open === el.dataset.open ? null : el.dataset.open; render(); });
  $$('[data-act]').forEach((b) => b.onclick = run(() => orderAction(b.dataset.code, b.dataset.act, b)));
}
function orderCard(o) {
  const a = o.address || {}; const isOpen = state.open === o.code; const r = state.rates[o.code];
  const head = `<div class="row" data-open="${o.code}" style="cursor:pointer;justify-content:space-between"><div><b>${o.code}</b> · ${esc(o.name)} <span class="muted">${esc(o.created_at)}</span></div><div class="row"><span class="pill ${o.status}">${STATUS[o.status] || o.status}</span><b>${usd(o.total_cents)}</b></div></div>`;
  if (!isOpen) return `<div class="card">${head}</div>`;
  const items = o.items.map((i) => `<tr><td>${i.qty} ×</td><td>${esc(i.name)}${i.size ? ' · ' + esc(i.size) : ''}</td><td>${usd(i.price_cents * i.qty)}</td></tr>`).join('');
  const btn = (act, label, cls = '') => `<button class="b ${cls}" data-act="${act}" data-code="${o.code}">${label}</button>`;
  let actions = '';
  if (o.status === 'awaiting_payment' || o.status === 'expired') actions += btn('paid', 'Mark paid (checked bank)') + btn('cancelled', 'Cancel', 'warn');
  if (o.status === 'paid' && o.method === 'ship') {
    actions += o.label_url ? `<a class="b" href="${esc(o.label_url)}" target="_blank" style="text-decoration:none;display:inline-block">Print label</a>` : btn('rates', 'Get label rates', 'ghost');
    actions += btn('shipped', 'Mark shipped');
  }
  if (o.status === 'paid' && o.method === 'pickup') actions += btn('ready_for_pickup', 'Ready for pickup');
  if (o.status === 'ready_for_pickup' || o.status === 'shipped') actions += btn('completed', 'Mark completed', 'ghost');
  const rates = r ? `<h3>Label rates</h3>${r.rates.length ? r.rates.slice(0, 8).map((x) => `<div class="row" style="justify-content:space-between;border-bottom:1px solid #eee;padding:6px 0"><span>${esc(x.carrier)} ${esc(x.service)} ${x.days ? '· ' + x.days + ' days' : ''}</span><span class="row"><b>$${esc(x.amount)}</b><button class="b" data-act="buy" data-code="${o.code}" data-rate="${esc(x.id)}">Buy</button></span></div>`).join('') : '<p class="muted">No rates came back. ' + esc((r.messages || []).map((x) => x.text).join(' ')) + '</p>'}<p class="muted">Parcel ${r.parcel.length}×${r.parcel.width}×${r.parcel.height} in, ${r.parcel.weight_oz} oz. Change the default box in Settings.</p>` : '';
  return `<div class="card">${head}
  <div class="grid" style="margin-top:12px">
    <div><label>Customer</label>${esc(o.name)}<br>${esc(o.email)}${o.phone ? '<br>' + esc(o.phone) : ''}</div>
    <div><label>${o.method === 'pickup' ? 'Pickup' : 'Ship to'}</label>${o.method === 'pickup' ? '419 Putnam Ave' : `${esc(a.line1)}${a.line2 ? '<br>' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.zip)}`}</div>
    <div><label>Payment</label>Zelle memo: <b>${o.code}</b><br>${o.paid_at ? 'Paid ' + esc(o.paid_at) + (o.payment_ref ? ' · ref ' + esc(o.payment_ref) : '') : 'Not paid yet'}</div>
    ${o.tracking_number ? `<div><label>Tracking</label>${o.tracking_url ? `<a href="${esc(o.tracking_url)}" target="_blank">${esc(o.tracking_number)}</a>` : esc(o.tracking_number)} ${esc(o.carrier || '')}</div>` : ''}
  </div>
  <table style="margin-top:10px">${items}
    <tr><td></td><td class="muted">Shipping</td><td>${usd(o.shipping_cents)}</td></tr>
    ${o.discount_cents ? `<tr><td></td><td class="muted">Points (${o.points_used})</td><td>−${usd(o.discount_cents)}</td></tr>` : ''}
    ${o.tax_cents ? `<tr><td></td><td class="muted">Tax</td><td>${usd(o.tax_cents)}</td></tr>` : ''}
    <tr><td></td><td><b>Total</b></td><td><b>${usd(o.total_cents)}</b></td></tr></table>
  ${o.status === 'paid' && o.method === 'ship' && !o.tracking_number ? `<div class="grid"><div><label>Tracking number (if you didn't buy the label here)</label><input id="tn-${o.code}"></div><div><label>Carrier</label><input id="tc-${o.code}" placeholder="USPS, UPS…"></div></div>` : ''}
  <div class="row" style="margin-top:12px">${actions}</div>${rates}
  <label>Private notes</label><textarea id="nt-${o.code}" style="min-height:60px">${esc(o.notes)}</textarea><div class="row" style="margin-top:6px">${btn('notes', 'Save notes', 'ghost')}</div></div>`;
}
async function orderAction(code, act, b) {
  if (act === 'rates') { state.rates[code] = await api('/orders/' + code + '/rates', {}); return render(); }
  if (act === 'buy') {
    if (!confirm('Buy this label? Shippo charges your account for it.')) return;
    await api('/orders/' + code + '/label', { rate_id: b.dataset.rate }); delete state.rates[code]; toast('Label bought. Print it from the order.'); return load('orders');
  }
  if (act === 'notes') { await api('/orders/' + code + '/notes', { notes: $('#nt-' + code).value }); return toast('Notes saved'); }
  if (act === 'paid' && !confirm('Mark ' + code + ' paid? Only do this after you see the money in your bank.')) return;
  if (act === 'cancelled' && !confirm('Cancel ' + code + '? Any points it used go back to the customer.')) return;
  const body = { status: act };
  if (act === 'shipped') { const tn = $('#tn-' + code); if (tn && tn.value.trim()) { body.tracking_number = tn.value.trim(); body.carrier = $('#tc-' + code).value.trim(); } }
  await api('/orders/' + code + '/status', body); toast(code + ': ' + (STATUS[act] || act)); load('orders');
}

// ---------------- payments ----------------
function vPayments(m) {
  const un = state.payments.filter((p) => p.status === 'unmatched');
  const row = (p) => `<tr><td><span class="pill ${p.status}">${p.status === 'unmatched' ? 'Check' : p.status}</span></td><td><b>${usd(p.amount_cents)}</b><br><span class="muted">${esc(p.sender)}</span></td><td>${esc(p.memo) || '<span class="muted">no memo</span>'}<br><span class="muted">${esc(p.note)}</span></td><td class="hide-sm">${esc(p.sent_on || p.received_at)}<br><span class="muted">${esc(p.txn || '')}</span></td>
    <td>${p.status === 'unmatched' ? `<input id="pm-${p.id}" placeholder="WAD-1001" value="${esc(p.order_code || '')}" style="width:110px"><div class="row" style="margin-top:4px"><button class="b" data-match="${p.id}">Match</button><button class="b ghost" data-ignore="${p.id}">Ignore</button></div>` : esc(p.order_code || '')}</td></tr>`;
  m.innerHTML = `<h2>Zelle payments</h2><p class="muted">Bank alerts land here automatically. Payments with the right code and amount mark their order paid on their own. Anything else waits here for you.</p>
  ${un.length ? `<h3>Needs a look (${un.length})</h3><div class="card"><table>${un.map(row).join('')}</table></div>` : ''}
  <h3>All payments</h3><div class="card">${state.payments.length ? `<table>${state.payments.filter((p) => p.status !== 'unmatched').map(row).join('')}</table>` : '<p class="muted">None yet.</p>'}</div>
  <h3>Paste a bank alert</h3><div class="card"><p class="muted">If an alert didn't come through, copy the text of the Chase email and paste it here.</p><textarea id="raw"></textarea><div class="row" style="margin-top:8px"><button class="b" id="paste">Record payment</button></div></div>`;
  $$('[data-match]').forEach((b) => b.onclick = run(async () => { const code = $('#pm-' + b.dataset.match).value.trim(); if (!code) throw new Error('Type the order code.'); await api('/payments/' + b.dataset.match + '/match', { order_code: code }); toast('Matched to ' + code.toUpperCase()); load('payments'); }));
  $$('[data-ignore]').forEach((b) => b.onclick = run(async () => { await api('/payments/' + b.dataset.ignore + '/match', { ignore: true }); load('payments'); }));
  $('#paste').onclick = run(async () => { const r = await api('/payments/paste', { raw: $('#raw').value }); toast(r.status === 'matched' ? 'Matched ' + r.order_code : 'Recorded: ' + r.note); load('payments'); });
}

// ---------------- products ----------------
function vProducts(m) {
  if (state.editing) return vProductEdit(m);
  m.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px"><h2 style="margin:0">Products</h2><button class="b" id="np">New product</button></div>
  <p class="muted">Order on the shop follows the Sort number, lowest first. Changes show on the site within about a minute.</p>
  ${CATS.map((c) => { const ps = state.products.filter((p) => p.cat === c); return ps.length ? `<h3>${c[0].toUpperCase() + c.slice(1)}</h3><div class="card">${ps.map((p) => `<div class="prod" data-key="${p.key}" style="padding:6px 0;border-bottom:1px solid #f0f0f0"><img src="${esc((p.imgs[0] || {}).src || '')}" alt=""><div style="flex:1"><b>${esc(p.name)}</b><br><span class="muted">${p.price_cents ? usd(p.price_cents) : '—'} · sort ${p.sort}${p.sold_sizes.length ? ' · sold out: ' + esc(p.sold_sizes.join(', ')) : ''}</span></div><span class="pill ${p.status}">${PSTATUS[p.status]}</span></div>`).join('')}</div>` : ''; }).join('')}
  ${state.products.filter((p) => !CATS.includes(p.cat)).map((p) => `<div class="card prod" data-key="${p.key}"><b>${esc(p.name)}</b> (${esc(p.cat)})</div>`).join('')}`;
  $('#np').onclick = () => { state.editing = { isNew: true, key: '', name: '', price_cents: 0, status: 'hidden', cat: 'tees', fit: 'reg', swap: false, sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], sold_sizes: [], eyebrow: 'Wadadli Studio New York', desc: [], details: [], imgs: [], weight_oz: 10, sort: state.products.length }; render(); };
  $$('[data-key]').forEach((el) => el.onclick = () => { state.editing = JSON.parse(JSON.stringify(state.products.find((p) => p.key === el.dataset.key))); render(); });
}
function vProductEdit(m) {
  const p = state.editing;
  const opt = (list, cur) => list.map(([k, l]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${l}</option>`).join('');
  m.innerHTML = `<div class="row" style="justify-content:space-between"><button class="b ghost" id="back">← Products</button>${p.isNew ? '' : `<a href="/product/${esc(p.key)}" target="_blank" class="muted">View on site</a>`}</div>
  <div class="card" style="margin-top:12px">
    <div class="grid">
      <div><label>Name</label><input id="f-name" value="${esc(p.name)}"></div>
      <div><label>Product key (in the link; can't change later)</label><input id="f-key" value="${esc(p.key)}" ${p.isNew ? '' : 'disabled'} placeholder="e.g. mango-green"></div>
      <div><label>Price ($)</label><input id="f-price" inputmode="decimal" value="${p.price_cents ? (p.price_cents / 100).toFixed(2) : ''}"></div>
      <div><label>Status</label><select id="f-status">${opt(Object.entries(PSTATUS), p.status)}</select></div>
      <div><label>Category</label><select id="f-cat">${opt(CATS.map((c) => [c, c]), p.cat)}</select></div>
      <div><label>Size chart</label><select id="f-fit">${opt([['reg', 'Regular fit'], ['over', 'Oversized'], ['', 'None']], p.fit)}</select></div>
      <div><label>Sort (lower shows first)</label><input id="f-sort" type="number" value="${p.sort}"></div>
      <div><label>Shipping weight per item (oz)</label><input id="f-weight" type="number" value="${p.weight_oz}"></div>
    </div>
    <label>Sizes (comma separated; leave empty for none)</label><input id="f-sizes" value="${esc(p.sizes.join(', '))}">
    <label>Sold-out sizes</label><div class="row" id="f-sold">${p.sizes.map((s) => `<label class="check" style="margin:0 10px 0 0;color:#111"><input type="checkbox" value="${esc(s)}" ${p.sold_sizes.includes(s) ? 'checked' : ''}> ${esc(s)}</label>`).join('') || '<span class="muted">No sizes</span>'}</div>
    <label>Small line above the name</label><input id="f-eyebrow" value="${esc(p.eyebrow)}">
    <label>Description (blank line between paragraphs)</label><textarea id="f-desc" style="min-height:140px">${esc(p.desc.join('\n\n'))}</textarea>
    <label>Details (one per line)</label><textarea id="f-details">${esc(p.details.join('\n'))}</textarea>
    <label class="check" style="color:#111;margin-top:12px"><input type="checkbox" id="f-swap" ${p.swap ? 'checked' : ''}> Show the second photo when someone hovers on the product</label>
  </div>
  <h3>Photos</h3><div class="card"><p class="muted">First photo is the main one. "Product shot" = white background (shown whole). "Photo" = lifestyle picture (fills the frame; focus sets which part stays in view, like 50% 20%).</p>
    <div class="imgs">${p.imgs.map((im, i) => `<div class="im"><img src="${esc(im.src)}" alt="" style="object-fit:${im.fit};object-position:${esc(im.pos)}">
      <select class="sm" data-imfit="${i}"><option value="product" ${im.fit === 'contain' ? 'selected' : ''}>Product shot</option><option value="photo" ${im.fit !== 'contain' ? 'selected' : ''}>Photo</option></select>
      <input class="sm" data-impos="${i}" value="${esc(im.pos)}" title="Focus">
      <div class="row" style="margin-top:6px;gap:4px"><button class="b ghost" data-imup="${i}" style="padding:3px 7px">↑</button><button class="b ghost" data-imdown="${i}" style="padding:3px 7px">↓</button><button class="b warn" data-imdel="${i}" style="padding:3px 7px">✕</button></div></div>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input type="file" id="f-upload" accept="image/*" multiple style="width:auto"><span class="muted">or</span><input id="f-path" placeholder="/img/photos/name.jpg" style="flex:1;min-width:160px"><button class="b ghost" id="f-addpath">Add</button></div>
  </div>
  <div class="row"><button class="b" id="save">Save product</button>${p.isNew ? '' : '<button class="b warn" id="del">Delete</button>'}</div>`;
  const collect = () => {
    p.name = $('#f-name').value.trim(); if (p.isNew) p.key = $('#f-key').value.trim().toLowerCase();
    p.price_cents = dollarsToCents($('#f-price').value); p.status = $('#f-status').value; p.cat = $('#f-cat').value; p.fit = $('#f-fit').value;
    p.sort = Number($('#f-sort').value) || 0; p.weight_oz = Number($('#f-weight').value) || 10;
    p.sizes = $('#f-sizes').value.split(',').map((s) => s.trim()).filter(Boolean);
    p.sold_sizes = $$('#f-sold input:checked').map((c) => c.value).filter((s) => p.sizes.includes(s));
    p.eyebrow = $('#f-eyebrow').value.trim(); p.desc = $('#f-desc').value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    p.details = $('#f-details').value.split('\n').map((s) => s.trim()).filter(Boolean); p.swap = $('#f-swap').checked;
    $$('[data-impos]').forEach((el) => { p.imgs[el.dataset.impos].pos = el.value.trim() || 'center'; });
  };
  $('#back').onclick = () => { state.editing = null; render(); };
  $('#f-sizes').onchange = () => { collect(); render(); };
  $$('[data-imfit]').forEach((el) => el.onchange = () => { collect(); const im = p.imgs[el.dataset.imfit]; Object.assign(im, el.value === 'product' ? { fit: 'contain', blend: 'multiply' } : { fit: 'cover', blend: 'normal' }); render(); });
  const move = (i, d) => { collect(); const j = i + d; if (j < 0 || j >= p.imgs.length) return; [p.imgs[i], p.imgs[j]] = [p.imgs[j], p.imgs[i]]; render(); };
  $$('[data-imup]').forEach((b) => b.onclick = () => move(+b.dataset.imup, -1));
  $$('[data-imdown]').forEach((b) => b.onclick = () => move(+b.dataset.imdown, 1));
  $$('[data-imdel]').forEach((b) => b.onclick = () => { collect(); p.imgs.splice(+b.dataset.imdel, 1); render(); });
  $('#f-addpath').onclick = () => { collect(); const v = $('#f-path').value.trim(); if (v) { p.imgs.push({ src: v, fit: 'cover', pos: '50% 50%', blend: 'normal' }); render(); } };
  $('#f-upload').onchange = run(async (e) => {
    collect();
    for (const file of Array.from(e.target.files)) { toast('Uploading ' + file.name + '…'); const r = await api('/upload', await shrink(file)); p.imgs.push({ src: r.src, fit: 'cover', pos: '50% 50%', blend: 'normal' }); }
    render();
  });
  $('#save').onclick = run(async () => {
    collect();
    if (!p.name) throw new Error('Add a name.');
    if (p.status === 'active' && !p.price_cents) throw new Error('Add a price, or set the status to Coming soon.');
    const r = await api('/products/' + encodeURIComponent(p.key), { product: p }, 'PUT');
    toast('Saved'); state.editing = r.product; state.products = (await api('/products')).products; render();
  });
  if ($('#del')) $('#del').onclick = run(async () => { if (!confirm('Delete ' + p.name + ' from the shop? This cannot be undone. To take it down for now, set the status to Hidden instead.')) return; await api('/products/' + encodeURIComponent(p.key), undefined, 'DELETE'); state.editing = null; load('products'); });
}
// Resizes a photo in the browser before upload (max 1800px, JPEG) so pages stay fast.
function shrink(file) {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/gif') return resolve(file);
    const img = new Image(); img.onload = () => {
      const s = Math.min(1, 1800 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => b ? resolve(b) : reject(new Error('Could not read that photo.')), 'image/jpeg', 0.86);
    };
    img.onerror = () => reject(new Error('Could not read that photo.')); img.src = URL.createObjectURL(file);
  });
}

// ---------------- content ----------------
function vContent(m) {
  const by = (t) => state.content.filter((c) => c.type === t);
  m.innerHTML = `<h2>Diary</h2><div class="card">
    ${by('diary').sort((a, b) => b.data.date.localeCompare(a.data.date)).map((c) => `<div class="row" style="justify-content:space-between;border-bottom:1px solid #f0f0f0;padding:6px 0"><span><b>${esc(c.data.date)}</b> ${esc(c.data.title)}</span><span class="row"><button class="b ghost" data-edit="${c.id}">Edit</button><button class="b warn" data-del="${c.id}">Delete</button></span></div>`).join('') || '<p class="muted">No entries yet.</p>'}
    <h3 id="dh">New entry</h3><input type="hidden" id="d-id"><div class="grid"><div><label>Date</label><input type="date" id="d-date" value="${new Date().toISOString().slice(0, 10)}"></div><div><label>Title</label><input id="d-title"></div></div>
    <label>Text</label><textarea id="d-body"></textarea><label>Photo (optional)</label><div class="row"><input id="d-img" placeholder="/img/photos/…" style="flex:1"><input type="file" id="d-up" accept="image/*" style="width:auto"></div>
    <div class="row" style="margin-top:10px"><button class="b" id="d-save">Save entry</button></div></div>
  <h2>Community photos</h2><div class="card"><div class="imgs">${by('community').map((c) => `<div class="im"><img src="${esc(c.data.src)}" alt="" style="object-fit:cover"><div class="muted">${esc(c.data.alt)}</div><button class="b warn" data-del="${c.id}" style="padding:3px 7px;margin-top:4px">Remove</button></div>`).join('')}</div>
    <div class="grid" style="margin-top:10px"><div><label>Photo</label><div class="row"><input id="c-src" placeholder="/img/photos/…" style="flex:1"><input type="file" id="c-up" accept="image/*" style="width:auto"></div></div><div><label>Describe it (for screen readers)</label><input id="c-alt"></div></div>
    <div class="row" style="margin-top:10px"><button class="b" id="c-save">Add photo</button></div></div>
  <h2>Community Instagram handles</h2><div class="card"><div class="row">${by('handle').map((c) => `<span class="pill" style="padding:6px 10px">@${esc(c.data.handle)} <a href="#" data-del="${c.id}" style="color:#b3261e;margin-left:4px">✕</a></span>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input id="h-new" placeholder="@handle" style="flex:1"><button class="b" id="h-save">Add</button></div></div>`;
  $$('[data-del]').forEach((b) => b.onclick = run(async (e) => { e.preventDefault(); if (!confirm('Remove this from the site?')) return; await api('/content/' + b.dataset.del, undefined, 'DELETE'); load('content'); }));
  $$('[data-edit]').forEach((b) => b.onclick = () => { const c = state.content.find((x) => x.id === +b.dataset.edit); $('#d-id').value = c.id; $('#d-date').value = c.data.date; $('#d-title').value = c.data.title; $('#d-body').value = c.data.body; $('#d-img').value = c.data.img || ''; $('#dh').textContent = 'Edit entry'; $('#dh').scrollIntoView({ behavior: 'smooth' }); });
  const up = (fileEl, target) => { fileEl.onchange = run(async () => { const f = fileEl.files[0]; if (!f) return; toast('Uploading…'); target.value = (await api('/upload', await shrink(f))).src; }); };
  up($('#d-up'), $('#d-img')); up($('#c-up'), $('#c-src'));
  $('#d-save').onclick = run(async () => { await api('/content', { id: $('#d-id').value || undefined, type: 'diary', data: { date: $('#d-date').value, title: $('#d-title').value, body: $('#d-body').value, img: $('#d-img').value } }); toast('Diary saved'); load('content'); });
  $('#c-save').onclick = run(async () => { await api('/content', { type: 'community', sort: by('community').length, data: { src: $('#c-src').value, alt: $('#c-alt').value } }); load('content'); });
  $('#h-save').onclick = run(async () => { await api('/content', { type: 'handle', sort: by('handle').length, data: { handle: $('#h-new').value } }); load('content'); });
}

// ---------------- customers ----------------
function vCustomers(m) {
  m.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Customers &amp; points</h2><a class="b ghost" href="/api/admin/subscribers.csv" style="text-decoration:none">Download email list (CSV)</a></div>
  <div class="row" style="margin:12px 0"><input id="cq" placeholder="Search email" value="${esc(state.cQuery)}" style="flex:1"><button class="b ghost" id="cs">Search</button></div>
  <div class="card"><table><tr><th>Email</th><th>Points</th><th class="hide-sm">Joined</th><th>Adjust</th></tr>
  ${state.customers.map((c) => `<tr><td>${esc(c.email)}${c.verified ? '' : ' <span class="muted">(not signed in yet)</span>'}${c.marketing ? '' : ' <span class="muted">· no emails</span>'}</td><td><b>${c.points}</b></td><td class="hide-sm">${esc(c.created_at.slice(0, 10))}</td>
    <td><div class="row"><input id="pd-${c.id}" placeholder="+50 or -20" style="width:100px"><input id="pr-${c.id}" placeholder="Reason" style="width:130px"><button class="b" data-pts="${c.id}">Apply</button></div></td></tr>`).join('')}</table></div>
  ${state.notify.length ? `<h3>"Notify me" requests</h3><div class="card"><table>${state.notify.map((n) => `<tr><td><b>${esc(n.product)}</b></td><td>${n.n}</td><td class="muted">${esc(n.emails)}</td></tr>`).join('')}</table></div>` : ''}`;
  $('#cs').onclick = () => { state.cQuery = $('#cq').value.trim(); load('customers'); };
  $('#cq').onkeydown = (e) => { if (e.key === 'Enter') $('#cs').click(); };
  $$('[data-pts]').forEach((b) => b.onclick = run(async () => { const id = b.dataset.pts; await api('/customers/' + id + '/points', { delta: Number($('#pd-' + id).value), reason: $('#pr-' + id).value }); toast('Points updated'); load('customers'); }));
}

// ---------------- settings ----------------
function vSettings(m) {
  const s = state.settings; if (!s) { m.innerHTML = '<p>Loading…</p>'; return; }
  const sf = s.ship_from || {}; const pc = s.parcel || {};
  m.innerHTML = `<h2>Settings</h2>
  <h3>Zelle</h3><div class="card"><div class="grid"><div><label>Zelle email or phone customers pay</label><input id="s-zh" value="${esc(s.zelle.handle)}"></div><div><label>Name customers will see in Zelle</label><input id="s-zn" value="${esc(s.zelle.name)}"></div><div><label>Hold unpaid orders for (hours)</label><input id="s-hold" type="number" value="${s.hold_hours}"></div></div></div>
  <h3>Shipping</h3><div class="card"><div class="grid"><div><label>Flat shipping ($)</label><input id="s-flat" value="${(s.shipping.flat_cents / 100).toFixed(2)}"></div><div><label>Free shipping over ($, 0 = never)</label><input id="s-free" value="${(s.shipping.free_over_cents / 100).toFixed(2)}"></div></div>
    <label class="check" style="color:#111;margin-top:12px"><input type="checkbox" id="s-pick" ${s.shipping.pickup ? 'checked' : ''}> Offer free pickup at 419 Putnam Ave</label>
    <label>Pickup note</label><input id="s-pnote" value="${esc(s.shipping.pickup_note)}">
    <h3>Ship-from address (for labels; private)</h3><div class="grid">${[['name', 'Name'], ['line1', 'Street'], ['line2', 'Apt / suite'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP'], ['phone', 'Phone'], ['email', 'Email']].map(([k, l]) => `<div><label>${l}</label><input id="sf-${k}" value="${esc(sf[k] || '')}"></div>`).join('')}</div>
    <h3>Default box (inches)</h3><div class="grid">${['length', 'width', 'height'].map((k) => `<div><label>${k}</label><input id="pc-${k}" type="number" value="${pc[k] || ''}"></div>`).join('')}</div></div>
  <h3>Wadadli Points</h3><div class="card"><div class="grid"><div><label>Sign-up bonus (points)</label><input id="s-bonus" type="number" value="${s.points.signup_bonus}"></div><div><label>Points earned per $1</label><input id="s-earn" type="number" value="${s.points.earn_per_dollar}"></div><div><label>Points worth $1 off</label><input id="s-w" type="number" value="${s.points.w_per_dollar}"></div></div></div>
  <h3>Tax &amp; links</h3><div class="card"><div class="grid"><div><label>Sales tax (%)</label><input id="s-tax" value="${(s.tax_bps / 100).toFixed(3)}"></div><div><label>Instagram link</label><input id="s-ig" value="${esc(s.instagram)}"></div></div><p class="muted">Ask your accountant which sales tax applies to online clothing orders before launch.</p></div>
  <h3>Shipping &amp; returns policy (shown on product pages)</h3><div class="card"><label>Blank line between paragraphs</label><textarea id="s-policy" style="min-height:200px">${esc((s.policy || []).join('\n\n'))}</textarea></div>
  <button class="b" id="s-save">Save settings</button>`;
  $('#s-save').onclick = run(async () => {
    const v = (id) => $('#' + id).value.trim();
    const body = {
      zelle: { handle: v('s-zh'), name: v('s-zn') }, hold_hours: Math.max(1, Number(v('s-hold')) || 48),
      shipping: { flat_cents: dollarsToCents(v('s-flat')), free_over_cents: dollarsToCents(v('s-free')), pickup: $('#s-pick').checked, pickup_note: v('s-pnote') },
      ship_from: Object.fromEntries(['name', 'line1', 'line2', 'city', 'state', 'zip', 'phone', 'email'].map((k) => [k, v('sf-' + k)])),
      parcel: Object.fromEntries(['length', 'width', 'height'].map((k) => [k, Number(v('pc-' + k)) || 1])),
      points: { signup_bonus: Number(v('s-bonus')) || 0, earn_per_dollar: Number(v('s-earn')) || 0, w_per_dollar: Math.max(1, Number(v('s-w')) || 20) },
      tax_bps: Math.round((parseFloat(v('s-tax')) || 0) * 100), instagram: v('s-ig'),
      policy: $('#s-policy').value.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
    };
    state.settings = await api('/settings', body, 'PUT'); toast('Settings saved'); render();
  });
}

boot();
