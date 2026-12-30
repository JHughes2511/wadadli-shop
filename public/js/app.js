// Storefront logic. renderVals() returns every value and handler the page template
// (<template id="app-tpl"> in index.html) uses. Products, site content and settings come
// from the API (with static fallbacks in /data), so the admin portal controls them.
import { DCLogic } from './dc.js';

const api = async (path, body, method) => {
  const r = await fetch('/api' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: body ? { 'content-type': 'application/json' } : {},
    credentials: 'same-origin',
    body: body ? JSON.stringify(body) : undefined
  });
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
};
const store = {
  get(k, d) { try { const v = localStorage.getItem('wad:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('wad:' + k, JSON.stringify(v)); } catch (e) {} }
};
const usd = (c) => '$' + (c / 100).toFixed(2);

// Display currencies: [symbol, fallback rate per US dollar, decimals]. Live rates come from /api/locale.
// Keep in step with lib/currency.js and the currency menus in index.html.
const CURRENCIES = {
  USD: ['$', 1, 2], CAD: ['CA$', 1.38, 2], EUR: ['€', 0.86, 2], GBP: ['£', 0.75, 2], AUD: ['A$', 1.52, 2],
  JPY: ['¥', 155, 0], CHF: ['CHF ', 0.80, 2], XCD: ['EC$', 2.70, 2], BBD: ['Bds$', 2.00, 2]
};

// Studio opening hours, in New York time. days: Sunday first; '' = closed.
const HOURS = { tz: 'America/New_York', days: ['14:00-21:00', '', '14:00-21:00', '14:00-21:00', '14:00-21:00', '14:00-21:00', '14:00-21:00'] };
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function studioHours(h) {
  const o = Object.assign({}, HOURS, h || {}); const days = o.days;
  const t12 = (hm) => { let [H, M] = hm.split(':').map(Number); const ap = H >= 12 ? 'PM' : 'AM'; H = H % 12 || 12; return H + ':' + String(M).padStart(2, '0') + ' ' + ap; };
  const range = (d) => d.split('-').map(t12).join(' – ');
  let today = new Date().getDay();
  try { today = DAY_NAMES.indexOf(new Intl.DateTimeFormat('en-US', { timeZone: o.tz, weekday: 'long' }).format(new Date())); } catch (e) {}
  let hoursToday;
  if (days[today]) hoursToday = 'Open today ' + range(days[today]);
  else {
    let n = 1; while (n < 7 && !days[(today + n) % 7]) n++;
    const d = (today + n) % 7;
    hoursToday = n < 7 ? 'Closed today · Open ' + (n === 1 ? 'tomorrow' : DAY_NAMES[d]) + ' ' + range(days[d]) : 'Closed today';
  }
  const open = days.filter(Boolean); const closed = DAY_NAMES.filter((_, i) => !days[i]);
  const plural = (d) => d + 's';
  const hoursWeek = open.length && open.every((x) => x === open[0])
    ? (closed.length ? range(open[0]) + ', closed ' + closed.map(plural).join(' and ') : 'Every day ' + range(open[0]))
    : DAY_NAMES.map((d, i) => d.slice(0, 3) + ' ' + (days[i] ? range(days[i]) : 'closed')).join(' · ');
  return { hoursToday, hoursWeek };
}
const STATUS = { awaiting_payment: 'Awaiting payment', paid: 'Paid', shipped: 'Shipped', ready_for_pickup: 'Ready for pickup', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired' };

export class App extends DCLogic {
  constructor(props) {
    super(props);
    const t = new Date();
    this.state = { view: 'home', cat: 'all', sort: 'featured', hideSold: false, sel: 0, img: 0, size: '', msg: false, ptab: 'desc', ctlSize: '',
      bag: store.get('bag', []), favs: store.get('favs', []), bagOpen: false, searchOpen: false, q: '', notified: {}, joined: store.get('joined', false), joinMsg: "You're on the list.",
      menu: false, mTab: 'new', mSub: false, filter: false, fSort: 'featured', fCat: 'all', fHide: false, descOpen: false,
      slide: 0, scrolled: false, foot: {}, currency: store.get('currency', 'USD'), rates: null,
      acct: false, acctTab: 'points', signedIn: false, email: '', acctEmail: '', acctCode: '', codeSent: false, acctBusy: false, acctMsgText: '',
      optIn: true, points: 0, orders: [], usePts: false,
      pop: false, popDone: false,
      co: store.get('co', { email: '', name: '', phone: '', line1: '', line2: '', city: '', state: '', zip: '', method: 'ship' }), coBusy: false, coErrorMsg: '',
      ord: null, ordState: 'idle', copied: false, toastText: '',
      calY: t.getFullYear(), calM: t.getMonth(), day: this.iso(t) };
  }

  componentDidMount() {
    this._onScroll = () => { const s = window.scrollY > 30; if (s !== this.state.scrolled) this.setState({ scrolled: s }); };
    window.addEventListener('scroll', this._onScroll, { passive: true });
    this._onPop = (e) => { const n = e && e.state && e.state.wad; this.restore(n || this.parseHash()); };
    window.addEventListener('popstate', this._onPop);
    const start = this.parseHash();
    window.history.replaceState({ wad: Object.assign({}, start, { y: 0 }) }, '', this.hashFor(start));
    this.restore(start, true);
    this._auto = setInterval(() => { if (this.state.view === 'home' && !this.state.menu && !this.state.pop) this.setState({ slide: (this.state.slide + 1) % 3 }); }, 7000);
    this._popT = setTimeout(() => { if (!store.get('popSeen', false) && !this.state.signedIn && !this.state.joined && this.state.view === 'home') { store.set('popSeen', true); this.setState({ pop: true }); } }, 6000);
    this.loadAccount();
    // Show prices in the visitor's local currency unless they picked one themselves.
    fetch('/api/locale', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j || !j.rates) return;
      const up = { rates: j.rates };
      if (!store.get('curPicked', false) && CURRENCIES[j.currency]) up.currency = j.currency;
      this.setState(up);
    }).catch(() => {});
  }
  componentDidUpdate(prevProps, prev) {
    const st = this.state;
    if (prev.bag !== st.bag) store.set('bag', st.bag);
    if (prev.favs !== st.favs) store.set('favs', st.favs);
    if (prev.currency !== st.currency) store.set('currency', st.currency);
    if (prev.co !== st.co) store.set('co', st.co);
  }
  componentWillUnmount() { window.removeEventListener('scroll', this._onScroll); window.removeEventListener('popstate', this._onPop); clearInterval(this._auto); clearTimeout(this._popT); clearTimeout(this._poll); }

  // ---------- helpers ----------
  cfg() { return this.props.config; }
  iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  scroll(id) { setTimeout(() => { const el = id ? document.getElementById(id) : null; if (el) el.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo(0, 0); }, 40); }
  closeAll() { return { bagOpen: false, searchOpen: false, menu: false, mSub: false, filter: false, acct: false }; }
  toast(text) { clearTimeout(this._toastT); this.setState({ toastText: text }); this._toastT = setTimeout(() => this.setState({ toastText: '' }), 3500); }
  catalog() { return this.props.products; }
  keyIndex(k) { return Math.max(0, this.catalog().findIndex((x) => x.key === k)); }

  // ---------- navigation (clean URLs like /shop/tees, so the back button and shared links work) ----------
  snap() { const st = this.state; return { view: st.view, cat: st.cat, sel: st.sel, code: st.ord && st.ord.code, token: st.ord && st.ord.token }; }
  hashFor(n) {
    if (n.view === 'shop') return '/shop/' + n.cat;
    if (n.view === 'product') return '/product/' + ((this.catalog()[n.sel] || {}).key || '');
    if (n.view === 'order') return '/order/' + n.code + '/' + n.token;
    if (n.view === 'home') return '/';
    return '/' + n.view;
  }
  parseHash() {
    // Old links used #/shop/tees etc.; read those too (the address is tidied on load).
    const h = (window.location.hash || '').replace(/^#\/?/, '');
    const path = /^(shop|product|order|diary|community|checkout|favorites)(\/|$)/.test(h) ? h : window.location.pathname.replace(/^\/+/, '');
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const v = parts[0] || 'home';
    if (v === 'shop') return { view: 'shop', cat: parts[1] || 'all', sel: 0 };
    if (v === 'product') return { view: 'product', cat: 'all', sel: this.keyIndex(parts[1]) };
    if (v === 'order' && parts[1] && parts[2]) return { view: 'order', cat: 'all', sel: 0, code: parts[1], token: parts[2] };
    if (['diary', 'community', 'checkout', 'favorites'].includes(v)) return { view: v, cat: 'all', sel: 0 };
    return { view: 'home', cat: 'all', sel: 0 };
  }
  push(n) {
    const y = window.scrollY || 0; const cur = (window.history.state && window.history.state.wad) || this.snap();
    window.history.replaceState({ wad: Object.assign({}, cur, { y }) }, '', this.hashFor(cur));
    window.history.pushState({ wad: Object.assign({}, n, { y: 0 }) }, '', this.hashFor(n));
  }
  restore(n, first) {
    const p = this.catalog()[n.sel] || { sizes: [] };
    this.setState(Object.assign(this.closeAll(), { view: n.view, cat: n.cat || 'all', sel: n.sel || 0, img: 0, ptab: 'desc', msg: false, size: p.sizes.length === 1 ? p.sizes[0] : '' }));
    if (n.view === 'order') this.loadOrder(n.code, n.token);
    if (!first) setTimeout(() => window.scrollTo(0, n.y || 0), 60);
  }
  go(id) { this.push({ view: 'home', cat: this.state.cat, sel: this.state.sel }); this.setState(Object.assign(this.closeAll(), { view: 'home', msg: false })); this.scroll(id); }
  shop(cat) { this.push({ view: 'shop', cat, sel: this.state.sel }); this.setState(Object.assign(this.closeAll(), { view: 'shop', cat, descOpen: false })); this.scroll(null); }
  page(v) { this.push({ view: v, cat: this.state.cat, sel: this.state.sel }); this.setState(Object.assign(this.closeAll(), { view: v, coErrorMsg: '' })); this.scroll(null); }
  open(i) { this.push({ view: 'product', cat: this.state.cat, sel: i }); const p = this.catalog()[i]; this.setState(Object.assign(this.closeAll(), { view: 'product', sel: i, img: 0, ptab: 'desc', ctlSize: '', size: p.sizes.length === 1 ? p.sizes[0] : '', msg: false })); this.scroll(null); }
  openKey(k) { this.open(this.keyIndex(k)); }
  // Switch colour in place: same scroll spot, same size if available, address updated without a new history step.
  switchColor(k) {
    const i = this.keyIndex(k); const p = this.catalog()[i]; if (!p) return;
    const st = this.state; const size = p.sizes.includes(st.size) && !(p.sold_sizes || []).includes(st.size) ? st.size : (p.sizes.length === 1 ? p.sizes[0] : '');
    const n = { view: 'product', cat: st.cat, sel: i };
    window.history.replaceState({ wad: Object.assign({}, n, { y: window.scrollY || 0 }) }, '', this.hashFor(n));
    this.setState({ sel: i, img: 0, size, msg: false });
  }
  // Favorites are kept in this browser (no sign-in needed).
  toggleFav(key) { const f = this.state.favs; this.setState({ favs: f.includes(key) ? f.filter((k) => k !== key) : [key].concat(f) }); }
  add(p, size) {
    const key = p.key + '|' + size; const bag = this.state.bag.slice(); const at = bag.findIndex((b) => b.key === key);
    if (at >= 0) bag[at] = Object.assign({}, bag[at], { qty: Math.min(10, bag[at].qty + 1) }); else bag.push({ key, product: p.key, size, qty: 1 });
    this.setState(Object.assign(this.closeAll(), { bag, bagOpen: true, msg: false }));
  }

  // ---------- account ----------
  async loadAccount() {
    try {
      const a = await api('/account');
      if (!a.signedIn) { this.setState({ signedIn: false }); return; }
      this.setState({ signedIn: true, email: a.email, points: a.points, orders: a.orders || [], optIn: a.marketing !== false });
    } catch (e) { this.setState({ signedIn: false }); }
  }
  async requestCode() {
    const email = this.state.acctEmail.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { this.setState({ acctMsgText: 'Enter a valid email address.' }); return; }
    this.setState({ acctBusy: true, acctMsgText: '' });
    try { await api('/auth/request', { email, marketing: this.state.optIn }); this.setState({ codeSent: true, acctCode: '' }); }
    catch (e) { this.setState({ acctMsgText: e.message }); }
    this.setState({ acctBusy: false });
  }
  async verifyCode() {
    this.setState({ acctBusy: true, acctMsgText: '' });
    try {
      await api('/auth/verify', { email: this.state.acctEmail.trim(), code: this.state.acctCode.trim() });
      this.setState({ codeSent: false, acctCode: '' });
      await this.loadAccount();
      this.toast('Signed in. Welcome to Wadadli Points.');
    } catch (e) { this.setState({ acctMsgText: e.message }); }
    this.setState({ acctBusy: false });
  }
  async join(e, inputId) {
    const id = inputId || (e && e.currentTarget && e.currentTarget.getAttribute('data-input'));
    const el = id && document.getElementById(id);
    const email = el ? el.value.trim() : '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { this.toast('Enter a valid email address.'); return false; }
    try {
      await api('/subscribe', { email });
      store.set('joined', true);
      this.setState({ joined: true, joinMsg: "You're on the list. Sign in with " + email + ' to use your points.' });
      return true;
    } catch (err) { this.toast(err.message); return false; }
  }

  // ---------- checkout ----------
  quote() {
    const st = this.state; const c = this.cfg(); const list = this.catalog();
    const lines = st.bag.map((b) => ({ b, p: list.find((x) => x.key === b.product) })).filter((x) => x.p && x.p.status === 'active');
    const sub = lines.reduce((n, x) => n + x.p.price_cents * x.b.qty, 0);
    const pickup = st.co.method === 'pickup' && c.shipping.pickup;
    const ship = pickup || !lines.length ? 0 : (c.shipping.free_over_cents && sub >= c.shipping.free_over_cents ? 0 : c.shipping.flat_cents);
    const wRate = c.points.w_per_dollar;
    const disc = st.signedIn && st.usePts ? Math.min(sub, Math.floor(st.points / wRate) * 100) : 0;
    const tax = Math.round((sub - disc) * (c.tax_bps || 0) / 10000);
    return { lines, sub, ship, disc, tax, total: sub - disc + ship + tax, pickup };
  }
  async placeOrder() {
    const st = this.state; const co = st.co; const q = this.quote();
    const need = ['email', 'name'].concat(q.pickup ? [] : ['line1', 'city', 'state', 'zip']);
    const missing = need.filter((k) => !String(co[k] || '').trim());
    if (missing.length) { this.setState({ coErrorMsg: 'Please fill in: ' + missing.map((k) => ({ email: 'email', name: 'full name', line1: 'address', city: 'city', state: 'state', zip: 'ZIP code' })[k]).join(', ') + '.' }); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(co.email.trim())) { this.setState({ coErrorMsg: 'Enter a valid email address.' }); return; }
    if (!q.lines.length) { this.setState({ coErrorMsg: 'Your bag has no items that can be ordered right now.' }); return; }
    this.setState({ coBusy: true, coErrorMsg: '' });
    try {
      const r = await api('/orders', {
        items: q.lines.map((x) => ({ product: x.b.product, size: x.b.size, qty: x.b.qty })),
        customer: { email: co.email.trim(), name: co.name.trim(), phone: co.phone.trim() },
        delivery: q.pickup ? { method: 'pickup' } : { method: 'ship', line1: co.line1, line2: co.line2, city: co.city, state: co.state, zip: co.zip, country: 'US' },
        usePoints: st.signedIn && st.usePts
      });
      this.setState({ bag: [], usePts: false, coBusy: false });
      this.push({ view: 'order', cat: st.cat, sel: st.sel, code: r.order.code, token: r.order.token });
      this.setState(Object.assign(this.closeAll(), { view: 'order', ord: r.order, ordState: 'ready' }));
      this.pollOrder();
      this.scroll(null);
      if (st.signedIn) this.loadAccount();
    } catch (e) { this.setState({ coBusy: false, coErrorMsg: e.message }); }
  }
  async loadOrder(code, token) {
    if (this.state.ord && this.state.ord.code === code) { this.setState({ ordState: 'ready' }); this.pollOrder(); return; }
    this.setState({ ordState: 'loading' });
    try { const r = await api('/orders/' + encodeURIComponent(code) + '?t=' + encodeURIComponent(token)); this.setState({ ord: r.order, ordState: 'ready' }); this.pollOrder(); }
    catch (e) { this.setState({ ordState: 'missing' }); }
  }
  pollOrder() {
    clearTimeout(this._poll);
    const o = this.state.ord;
    if (!o || o.status !== 'awaiting_payment') return;
    this._poll = setTimeout(async () => {
      if (this.state.view !== 'order') return;
      try { const r = await api('/orders/' + encodeURIComponent(o.code) + '?t=' + encodeURIComponent(o.token)); this.setState({ ord: r.order }); if (r.order.status !== 'awaiting_payment' && this.state.signedIn) this.loadAccount(); } catch (e) {}
      this.pollOrder();
    }, 15000);
  }
  copy(text, label) {
    const done = () => this.toast(label + ' copied');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => this.toast(text)); else this.toast(text);
  }

  // ---------- values for the template ----------
  renderVals() {
    const st = this.state; const c = this.cfg();
    const bonus = c.points.signup_bonus; const earn = c.points.earn_per_dollar; const wRate = Math.max(1, c.points.w_per_dollar);
    const inW = st.currency === 'W';
    const rates = {};
    for (const [k, v] of Object.entries(CURRENCIES)) rates[k] = [v[0], (st.rates && st.rates[k] > 0) ? st.rates[k] : v[1], v[2]];
    Object.assign(rates, c.currencies || {});
    const money = (n, code) => { const r = rates[code] || rates.USD; return r[0] + (n * r[1]).toLocaleString('en-US', { minimumFractionDigits: r[2], maximumFractionDigits: r[2] }); };
    const fmt = (u) => (inW ? Math.round(u * wRate).toLocaleString('en-US') + ' W' : money(u, st.currency));
    const list = this.catalog();
    const priceOf = (p) => (p.status === 'coming_soon' ? 'Coming soon' : fmt(p.price_cents / 100));
    const catNames = { all: 'All products', tees: 'T-Shirts', hoodies: 'Hoodies', hats: 'Hats', denim: 'Denim', accessories: 'Accessories' };
    const isSold = (p) => p.status === 'sold_out'; const isSoon = (p) => p.status === 'coming_soon';
    const card = (p) => {
      const i = list.indexOf(p); const a = p.imgs[0]; const b = p.imgs[1] || a;
      const sizes = p.sizes.filter((s) => !(p.sold_sizes || []).includes(s));
      const favOn = st.favs.includes(p.key);
      return { isCard: true, isPromo: false, favOn: favOn ? 'true' : 'false', favFill: favOn ? 'currentColor' : 'none', favColor: '#111', fav: () => this.toggleFav(p.key), name: p.name, price: priceOf(p), swap: p.swap, fcls: p.swap ? 'pf' : '', tag: isSold(p) || isSoon(p), tagLabel: isSold(p) ? 'Sold out' : 'Coming soon',
        front: a.src, frontFit: a.fit, frontPos: a.pos, frontBlend: a.blend, back: b.src, backFit: b.fit, backPos: b.pos, backBlend: b.blend,
        canQuick: p.status === 'active' && sizes.length > 0,
        quick: sizes.map((s) => ({ label: s === 'One size' ? 'Add' : s, add: () => this.add(p, s) })),
        open: () => this.open(i) };
    };
    const T = 'font-size:11px;letter-spacing:.16em;text-transform:uppercase';
    const tab = (on) => 'flex:0 0 auto;background:none;border:0;padding:0 1px;min-height:46px;font:inherit;' + T + ';cursor:pointer;color:#111;border-bottom:1px solid ' + (on ? '#111' : 'transparent');
    const box = (on, out) => 'min-height:44px;font:inherit;font-size:12px;cursor:' + (out ? 'not-allowed' : 'pointer') + ';border:1px solid ' + (on ? '#111' : '#d0d0d0') + ';background:' + (on ? '#e9e9e9' : '#fff') + ';color:' + (out ? '#999' : '#111') + (out ? ';text-decoration:line-through' : '');

    // header
    const clear = st.view === 'home' && !st.scrolled && !st.menu;
    const hdrStyle = 'position:sticky;top:0;z-index:40;height:64px;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);column-gap:16px;align-items:center;transition:background .25s,color .25s;' + (clear ? 'background:transparent;color:#fff;border-bottom:1px solid transparent' : 'background:#fff;color:#111;border-bottom:1px solid #e6e6e6');
    const navDefs = [['New', () => this.go(null), st.view === 'home'], ['Shop', () => this.shop('all'), st.view === 'shop'], ['Diary', () => this.page('diary'), st.view === 'diary'], ['Community', () => this.page('community'), st.view === 'community'], ['Visit', () => this.go('visit'), false]];

    // home
    const slides = [
      { img: '/img/photos/hero-mango.jpg', alt: 'Model in the Julie Mango tee outside the Wadadli storefront', pos: '50% 30%', img2: '/img/photos/mango-1.jpg', pos2: '50% 30%', title: 'Collection I', line: 'Made with 100% organic cotton in Portugal.', aLabel: 'Shop now', a: () => this.shop('all'), bLabel: 'A closer look', b: () => this.go('look') },
      { img: '/img/photos/hero-kick.jpg', alt: 'Teal Wadadli Brooklyn hoodie on a Bed-Stuy sidewalk', pos: '50% 35%', img2: '/img/photos/teal-front.jpg', pos2: '50% 30%', title: "'Wadadli Brooklyn' Hoodie", line: '"Wadadli Brooklyn" in Swarovski crystals.', aLabel: 'Shop now', a: () => this.shop('hoodies'), bLabel: 'A closer look', b: () => this.openKey('teal') },
      { img: '/img/photos/ginger-2.jpg', alt: 'Model in the Ginger tee on a Bed-Stuy brownstone stoop', pos: '50% 50%', img2: '/img/photos/coffee-2.jpg', pos2: '50% 50%', title: 'Wadadli Studio New York', line: '419 Putnam Avenue, Brooklyn.', aLabel: 'Shop all', a: () => this.shop('all'), bLabel: 'Visit us', b: () => this.go('visit') }
    ];
    const si = st.slide % slides.length;
    const looks = [['bush-1', 'bush', 'Model in the Bush Tea tee'], ['coffee-1', 'coffee', 'Model in the Coffee Arabica tee'], ['mango-skate', 'mango', 'Model in the Julie Mango tee with a skateboard'], ['ginger-2', 'ginger', 'Model in the Ginger tee on a stoop'], ['teal-front', 'teal', 'Model in the teal hoodie'], ['mango-1', 'mango', 'Model in the Julie Mango tee'], ['pink-front', 'pink', 'Model in the pink hoodie'], ['pine-1', 'pine', 'Model in the Pineapple tee']]
      .filter((l) => list.some((x) => x.key === l[1]))
      .map((l) => { const p = list.find((x) => x.key === l[1]); return { src: '/img/photos/' + l[0] + '.jpg', alt: l[2], name: p.name, go: () => this.openKey(l[1]) }; });

    // shop
    const curCat = st.cat;
    const isFavs = st.view === 'favorites';
    let items = isFavs ? st.favs.map((k) => list.find((p) => p.key === k)).filter(Boolean) : list.filter((p) => curCat === 'all' || p.cat === curCat);
    if (st.hideSold && !isFavs) items = items.filter((p) => p.status === 'active');
    const val = (p) => (isSoon(p) ? Infinity : p.price_cents);
    if (!isFavs && st.sort === 'low') items = items.slice().sort((a, b) => val(a) - val(b));
    if (!isFavs && st.sort === 'high') items = items.slice().sort((a, b) => (val(b) === Infinity ? -1 : val(b)) - (val(a) === Infinity ? -1 : val(a)));
    if (!isFavs && st.sort === 'az') items = items.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (!isFavs && st.sort === 'za') items = items.slice().sort((a, b) => b.name.localeCompare(a.name));
    const entries = items.map(card);
    if (!isFavs && curCat === 'all' && st.sort === 'featured' && entries.length > 6) {
      entries.splice(4, 0, { isCard: false, isPromo: true, img: '/img/photos/mango-1.jpg', title: 'Collection I', sub: 'Shop the look', go: () => this.go('look') });
      if (entries.length > 11) entries.splice(11, 0, { isCard: false, isPromo: true, img: '/img/photos/hero-kick.jpg', title: "'Wadadli Brooklyn' Hoodie", sub: 'Shop now', go: () => this.shop('hoodies') });
    }
    const descs = { all: 'Made with 100% organic cotton. Portugal is a hub for sustainable fashion and textile craftsmanship. Our organic cotton is grown without harmful chemicals or GMOs, and made to be soft and durable.', tees: 'Heavyweight organic cotton tees, made in Portugal. Oversized and boxy or regular fit; see each product for sizing.', hoodies: 'Premium double-layered hoodies with extra padding and a reversible design, plus the Wadadli x Manifest Running Club Hoodie.', hats: '5-panel structured caps with Wadadli embroidery.', denim: 'Coming soon.', accessories: 'Limited Edition Peace & Love Totes.' };
    const catKeys = ['all', 'tees', 'hoodies', 'hats', 'denim', 'accessories'];

    // product
    const p = list[Math.min(st.sel, list.length - 1)];
    const disabled = !p || p.status !== 'active';
    const idx = Math.min(st.img || 0, p.imgs.length - 1);
    const chart = { over: '/img/brand/size-oversized.jpg', reg: '/img/brand/size-regular.jpg', loose: '/img/brand/size-jeans.jpg' }[p.fit] || '';
    const soldSizes = p.sold_sizes || [];
    const needSize = p.sizes.length > 1 && !st.size;
    const go = (d) => this.setState({ img: (idx + d + p.imgs.length) % p.imgs.length });
    const btn = (bg, fg, cur) => 'width:100%;border:0;padding:0 18px;min-height:50px;font:inherit;' + T + ';background:' + bg + ';color:' + fg + ';cursor:' + cur;
    const mainStyle = disabled ? btn('#e6e6e6', '#555', 'not-allowed') : (needSize ? btn('#767676', '#fff', 'pointer') : btn('#111', '#fff', 'pointer'));
    const mainLabel = isSold(p) ? 'Sold out' : (isSoon(p) ? 'Coming soon' : (needSize ? 'Select a size' : 'Add to cart'));
    let tabParas = [], tabBullets = [], tabChart = '';
    if (st.ptab === 'desc') { tabParas = p.desc; tabBullets = p.details; }
    if (st.ptab === 'fit') { tabParas = chart ? [{ over: 'Oversized and boxy fit.', loose: 'Loose fit with a mid waist and wide leg. Measurements are taken flat. Size 36 measurements are coming soon.' }[p.fit] || 'Regular fit.'] : ['See the product description for specific sizing information.']; tabChart = chart; }
    if (st.ptab === 'ship') tabParas = c.policy || [];
    let related = list.filter((x) => x !== p && x.cat === p.cat);
    related = related.concat(list.filter((x) => x !== p && x.cat !== p.cat && x.status === 'active')).slice(0, 4);
    const ctlKey = p.cat === 'tees' ? 'teal' : (p.cat === 'hoodies' ? 'sky' : 'mango');
    const cp = list.find((x) => x.key === ctlKey) || list[0];
    const cpSizes = cp.sizes.filter((s) => !(cp.sold_sizes || []).includes(s));
    const ctlSize = cpSizes.includes(st.ctlSize) ? st.ctlSize : cpSizes[0];
    const earnFor = (cents) => Math.floor(cents / 100 * earn);
    // Colours: products named "Name, Colour" that share the same Name are shown as colour choices.
    const famOf = (x) => { const k = x.name.lastIndexOf(', '); return k > 0 ? [x.name.slice(0, k), x.name.slice(k + 2)] : [x.name, '']; };
    const [fam, colour] = famOf(p);
    const sibs = colour ? list.filter((x) => x.status !== 'hidden' && famOf(x)[0] === fam && famOf(x)[1]) : [];
    this._pre = this._pre || new Set();
    sibs.forEach((x) => (x.imgs || []).forEach((im) => { if (im.src && !this._pre.has(im.src)) { this._pre.add(im.src); const pi = new Image(); pi.src = im.src; } }));
    const cur = {
      hasColors: sibs.length > 1, colorName: colour,
      colors: sibs.map((x) => { const on = x.key === p.key; const im = x.imgs[0] || {}; return { label: famOf(x)[1], on: on ? 'true' : 'false', src: im.src, fit: im.fit, pos: im.pos, blend: im.blend, pick: () => { if (!on) this.switchColor(x.key); }, style: 'position:relative;width:64px;aspect-ratio:4/5;background:#f1f1f1;padding:0;cursor:pointer;overflow:hidden;border:1px solid ' + (on ? '#111' : 'transparent') + ';outline:' + (on ? '1px solid #111' : 'none') + ';outline-offset:2px' }; }),
      name: p.name, price: priceOf(p), eyebrow: (p.eyebrow || 'Wadadli Studio New York') + ' · ' + catNames[p.cat], catLabel: catNames[p.cat], goCat: () => this.shop(p.cat),
      favOn: st.favs.includes(p.key) ? 'true' : 'false', favFill: st.favs.includes(p.key) ? 'currentColor' : 'none', fav: () => this.toggleFav(p.key),
      soldOut: disabled, tagLabel: isSold(p) ? 'Sold out' : 'Coming soon',
      main: Object.assign({ alt: p.name + ', image ' + (idx + 1) + ' of ' + p.imgs.length }, p.imgs[idx]), thumb: p.imgs[0], multi: p.imgs.length > 1,
      boxStyle: 'position:relative;aspect-ratio:4/5;background:#f1f1f1;overflow:hidden;width:100%;max-width:calc((100vh - 200px) * 4 / 5);margin:0 auto',
      bar: 'position:absolute;top:0;height:2px;background:#111;left:' + (idx / p.imgs.length * 100) + '%;width:' + (100 / p.imgs.length) + '%;transition:left .3s',
      prev: () => go(-1), next: () => go(1),
      ts: (e) => { this._tx = e.touches[0].clientX; },
      te: (e) => { const dx = e.changedTouches[0].clientX - this._tx; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); },
      thumbs: p.imgs.length > 1 ? p.imgs.map((im, i) => ({ src: im.src, fit: im.fit, pos: im.pos, blend: im.blend, n: i + 1, on: i === idx ? 'true' : 'false', pick: () => this.setState({ img: i }), style: 'position:relative;flex:0 0 72px;aspect-ratio:4/5;background:#f1f1f1;padding:0;cursor:pointer;overflow:hidden;border:1px solid ' + (i === idx ? '#111' : 'transparent') })) : [],
      canEarn: !disabled && earn > 0, earnLabel: earnFor(p.price_cents) + ' W',
      hasSizes: p.sizes.length > 1 && !disabled, hasChart: !!chart, sizeLabel: st.size ? ': ' + st.size : '',
      sizes: p.sizes.map((s) => { const out = soldSizes.includes(s); return { label: s, on: st.size === s, out, style: box(st.size === s, out), pick: () => { if (!out) this.setState({ size: s, msg: false }); } }; }),
      disabled, btnStyle: mainStyle, btnLabel: mainLabel,
      barBtn: mainStyle.replace('width:100%;', 'flex:0 0 auto;width:auto;'), barLabel: mainLabel,
      canNotify: disabled, notified: !!st.notified[p.key], notNotified: !st.notified[p.key],
      tabs: [['desc', 'Description'], ['fit', 'Size & Fit'], ['ship', 'Shipping & Returns']].map((t) => ({ label: t[1], on: st.ptab === t[0] ? 'true' : 'false', style: tab(st.ptab === t[0]), pick: () => this.setState({ ptab: t[0] }) })),
      tabParas, tabBullets, tabHasBullets: tabBullets.length > 0, tabChart, tabHasChart: !!tabChart,
      related: related.map(card)
    };
    const ctl = { show: cp !== p && cp.status === 'active' && cpSizes.length > 0, name: cp.name, price: priceOf(cp), src: cp.imgs[0].src, fit: cp.imgs[0].fit, blend: cp.imgs[0].blend,
      sizes: cpSizes, size: ctlSize, pickSize: (e) => this.setState({ ctlSize: e.target.value }), open: () => this.openKey(cp.key), add: () => this.add(cp, ctlSize) };

    // search
    const q = st.q.trim().toLowerCase();
    const found = q ? list.filter((x) => (x.name + ' ' + catNames[x.cat]).toLowerCase().includes(q)) : list.filter((x) => x.status === 'active').slice(0, 6);

    // bag
    const bagLines = st.bag.map((b) => ({ b, p: list.find((x) => x.key === b.product) })).filter((x) => x.p);
    const subCents = bagLines.reduce((n, x) => n + x.p.price_cents * x.b.qty, 0);
    const bagItems = bagLines.map(({ b, p: bp }) => {
      const im = bp.imgs[0];
      const setBag = (fn) => this.setState({ bag: this.state.bag.map((x) => (x.key === b.key ? fn(x) : x)).filter((x) => x.qty > 0) });
      return { name: bp.name + (bp.status === 'active' ? '' : ' (unavailable)'), size: b.size, qty: b.qty, src: im.src, fit: im.fit, pos: im.pos, blend: im.blend,
        line: fmt(bp.price_cents * b.qty / 100), lineUsd: usd(bp.price_cents * b.qty),
        inc: () => setBag((x) => Object.assign({}, x, { qty: Math.min(10, x.qty + 1) })), dec: () => setBag((x) => Object.assign({}, x, { qty: x.qty - 1 })),
        remove: () => this.setState({ bag: this.state.bag.filter((x) => x.key !== b.key) }) };
    });
    const count = st.bag.reduce((n, b) => n + b.qty, 0);
    const qt = this.quote();

    // checkout form
    const setCo = (k) => (e) => this.setState({ co: Object.assign({}, this.state.co, { [k]: e.target.value }), coErrorMsg: '' });
    const fld = (id, label, type, ac, full) => ({ id: 'co-' + id, label, type, ac, value: st.co[id] || '', set: setCo(id), cls: full ? 'cofull' : '' });
    const pickupOn = !!c.shipping.pickup;
    const method = pickupOn ? st.co.method : 'ship';
    const methodBtn = (on) => 'display:flex;justify-content:space-between;align-items:center;width:100%;min-height:52px;padding:0 16px;font:inherit;font-size:14px;cursor:pointer;text-align:left;color:#111;background:#fff;border:1px solid ' + (on ? '#111' : '#d0d0d0') + (on ? ';box-shadow:inset 0 0 0 1px #111' : '');
    const shipLabel = !qt.lines.length ? usd(0) : (qt.pickup ? 'Free' : (qt.ship === 0 ? 'Free' : usd(qt.ship)));
    const coMethods = [{ key: 'ship', label: 'Ship to me', price: c.shipping.free_over_cents ? 'Free over ' + usd(c.shipping.free_over_cents) : usd(c.shipping.flat_cents) }]
      .concat(pickupOn ? [{ key: 'pickup', label: 'Pick up at 419 Putnam Ave, Brooklyn', price: 'Free' }] : [])
      .map((m) => ({ label: m.label, price: m.price, on: method === m.key ? 'true' : 'false', style: methodBtn(method === m.key), pick: () => this.setState({ co: Object.assign({}, this.state.co, { method: m.key }) }) }));

    // order page
    const o = st.ord;
    const ordVals = o ? {
      code: o.code, statusLabel: STATUS[o.status] || o.status, awaiting: o.status === 'awaiting_payment',
      heading: o.status === 'awaiting_payment' ? 'Almost done: send your Zelle payment' : (o.status === 'cancelled' || o.status === 'expired' ? 'This order is closed' : 'Thank you. Your order is confirmed.'),
      sub: o.status === 'awaiting_payment' ? 'Your order ' + o.code + ' is saved. It ships once your payment arrives.' : (o.status === 'shipped' ? 'Your order is on its way.' : (o.status === 'ready_for_pickup' ? 'Your order is ready for pickup at 419 Putnam Avenue.' : (o.status === 'cancelled' || o.status === 'expired' ? 'Contact us if you have questions.' : "We've got your payment and are getting your order ready."))),
      total: usd(o.total_cents), shipping: o.shipping_cents ? usd(o.shipping_cents) : 'Free', tax: usd(o.tax_cents), hasTax: o.tax_cents > 0,
      disc: usd(o.discount_cents), hasDisc: o.discount_cents > 0, earn: o.points_earned, hasEarn: o.points_earned > 0 && o.status === 'awaiting_payment',
      items: (o.items || []).map((i) => ({ name: i.name, size: i.size, qty: i.qty, line: usd(i.price_cents * i.qty) })),
      hasTracking: !!o.tracking_number, tracking: o.tracking_number || '', trackingUrl: o.tracking_url || '#'
    } : {};

    // diary
    const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const entriesByDay = {};
    (this.props.content.diary || []).forEach((e) => { (entriesByDay[e.date] = entriesByDay[e.date] || []).push(e); });
    const first = new Date(st.calY, st.calM, 1); const dim = new Date(st.calY, st.calM + 1, 0).getDate(); const todayIso = this.iso(new Date());
    const cells = [];
    for (let k = 0; k < first.getDay(); k++) cells.push({ label: '', blank: true, real: false, style: 'min-height:52px' });
    for (let d = 1; d <= dim; d++) {
      const iso = this.iso(new Date(st.calY, st.calM, d)); const has = !!entriesByDay[iso]; const sel = iso === st.day; const today = iso === todayIso;
      cells.push({ label: String(d), blank: false, real: true, has, aria: MN[st.calM] + ' ' + d + (has ? ', has entries' : ''), pick: () => this.setState({ day: iso }),
        style: 'position:relative;min-height:52px;border:1px solid ' + (sel ? '#111' : '#eee') + ';background:' + (sel ? '#111' : '#fff') + ';color:' + (sel ? '#fff' : '#111') + ';font:inherit;font-size:14px;cursor:pointer;padding:6px;text-align:left;vertical-align:top;' + (today && !sel ? 'text-decoration:underline;text-underline-offset:4px;' : ''),
        dot: 'position:absolute;left:7px;bottom:7px;width:6px;height:6px;border-radius:50%;background:' + (sel ? '#fff' : '#111') });
    }
    const dd = new Date(st.day + 'T12:00:00');
    const dayEntries = (entriesByDay[st.day] || []).map((e) => ({ title: e.title, body: e.body, img: e.img || '', hasImg: !!e.img }));
    const allEntries = Object.keys(entriesByDay).sort().reverse().map((k) => { const d2 = new Date(k + 'T12:00:00'); return { date: MN[d2.getMonth()].slice(0, 3) + ' ' + d2.getDate() + ', ' + d2.getFullYear(), title: entriesByDay[k][0].title, more: entriesByDay[k].length > 1 ? ' +' + (entriesByDay[k].length - 1) : '', go: () => this.setState({ day: k, calY: d2.getFullYear(), calM: d2.getMonth() }) }; });

    // menu
    const mTabDefs = [['new', 'New'], ['tees', 'T-Shirts'], ['hoodies', 'Hoodies'], ['hats', 'Hats'], ['denim', 'Denim'], ['accessories', 'Accessories']];
    const mRows = st.mTab === 'new'
      ? [{ label: 'Shop all', arrow: true, go: () => this.setState({ mSub: true }) }, { label: 'Collection I', arrow: false, go: () => this.go('collection') }, { label: 'Shop the look', arrow: false, go: () => this.go('look') }]
      : [{ label: 'Shop all ' + catNames[st.mTab], arrow: false, go: () => this.shop(st.mTab) }];
    const mTiles = st.mTab === 'new'
      ? [{ src: '/img/photos/hero-mango.jpg', fit: 'cover', blend: 'normal', label: 'Collection I', go: () => this.go('collection') }, { src: '/img/photos/hero-kick.jpg', fit: 'cover', blend: 'normal', label: "'Wadadli Brooklyn' Hoodie", go: () => this.shop('hoodies') }, { src: '/img/photos/mango-1.jpg', fit: 'cover', blend: 'normal', label: 'Shop the look', go: () => this.go('look') }, { src: '/img/photos/community-denim-jacket.jpg', fit: 'cover', blend: 'normal', label: 'Community', go: () => this.page('community') }]
      : list.filter((x) => x.cat === st.mTab).slice(0, 4).map((x) => ({ src: x.imgs[0].src, fit: x.imgs[0].fit, blend: x.imgs[0].blend, label: x.name, go: () => this.open(list.indexOf(x)) }));
    const openAcct = () => this.setState(Object.assign(this.closeAll(), { acct: true, acctMsgText: '' }));
    const ig = c.instagram || 'https://www.instagram.com/wadadlinewyork';
    const foot = [
      { k: 'join', title: 'Join our list', isJoin: true, links: [] },
      { k: 'shop', title: 'Shop', links: catKeys.map((ck) => ({ label: catNames[ck], go: () => this.shop(ck) })) },
      { k: 'help', title: 'Help', links: [{ label: 'Size guide', go: () => this.go('size') }, { label: 'Shipping & returns', go: () => { this.openKey('sky'); this.setState({ ptab: 'ship' }); } }, { label: 'Visit the studio', go: () => this.go('visit') }, { label: 'Wadadli Points', go: openAcct }] },
      { k: 'wad', title: 'Wadadli', links: [{ label: 'Diary', go: () => this.page('diary') }, { label: 'Community', go: () => this.page('community') }, { label: 'Our story', go: () => this.go('about') }] },
      { k: 'follow', title: 'Follow us', links: [{ label: 'Instagram', go: () => window.open(ig, '_blank', 'noopener') }] }
    ].map((f) => { const open = !!st.foot[f.k]; return { title: f.title, isJoin: !!f.isJoin, links: f.links, open, rot: open ? 'rotate(90deg)' : 'none', toggle: () => this.setState({ foot: Object.assign({}, st.foot, { [f.k]: !open }) }) }; });

    return {
      accent: '#111111', year: new Date().getFullYear(), instagramUrl: ig,
      annText: 'Collection I now available · Join Wadadli Points for ' + bonus + ' W', annShort: 'Join Wadadli Points · Get ' + bonus + ' W',
      hdrStyle, bagFilter: clear ? 'none' : 'invert(1)', hdrClear: clear, hdrSolid: !clear, badgeBg: clear ? '#fff' : '#111', badgeFg: clear ? '#111' : '#fff',
      nav: navDefs.map((n) => ({ label: n[0], go: n[1], current: n[2] ? 'page' : 'false', style: 'color:inherit;border-bottom:1px solid ' + (n[2] ? 'currentColor' : 'transparent') })),
      isHome: st.view === 'home', isShop: st.view === 'shop' || st.view === 'favorites', isProduct: st.view === 'product', isDiary: st.view === 'diary', isCommunity: st.view === 'community', isCheckout: st.view === 'checkout', isOrder: st.view === 'order',
      slide: slides[si], slidePrev: () => this.setState({ slide: (si + slides.length - 1) % slides.length }), slideNext: () => this.setState({ slide: (si + 1) % slides.length }),
      dots: slides.map((x, i) => ({ n: i + 1, on: i === si ? 'true' : 'false', go: () => this.setState({ slide: i }), style: 'width:28px;height:2px;border:0;padding:0;cursor:pointer;background:' + (i === si ? '#fff' : 'rgba(255,255,255,.45)') })),
      railNew: list.filter((x) => x.cat === 'tees').slice(0, 8).map(card), railHood: list.filter((x) => x.cat === 'hoodies' || x.cat === 'hats').map(card), railTees: list.filter((x) => x.cat === 'tees' && x.status === 'active').slice().reverse().map(card),
      looks, bonus, earn, wRate, pointsCta: st.signedIn ? 'View my points' : 'Join now',
      shopTitle: isFavs ? 'Favorites' : (catNames[curCat] || 'All products'), shopEntries: entries, shopEmpty: items.length === 0,
      shopTools: !isFavs, noShopTools: isFavs, shopAll: () => this.shop('all'),
      shopEmptyText: isFavs ? 'Nothing saved yet. Tap the heart on any item to keep it here.' : 'Nothing here right now.',
      openFavs: () => this.page('favorites'), favCount: st.favs.filter((k) => list.some((p) => p.key === k)).length, favHdrFill: st.favs.length ? 'currentColor' : 'none', shopCount: items.length + (items.length === 1 ? ' product' : ' products'),
      cats: catKeys.map((ck) => ({ label: ck === 'all' ? 'All' : catNames[ck], on: curCat === ck ? 'true' : 'false', style: tab(curCat === ck), pick: () => { this.push({ view: 'shop', cat: ck, sel: st.sel }); this.setState({ cat: ck, descOpen: false }); } })),
      shopDesc: descs[curCat] || '', descStyle: st.descOpen ? 'line-height:1.6' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', descBtn: st.descOpen ? 'Less' : 'Read more', toggleDesc: () => this.setState({ descOpen: !st.descOpen }),
      filterOpen: st.filter, openFilter: () => this.setState({ filter: true, fSort: st.sort, fCat: st.cat, fHide: st.hideSold }), closeFilter: () => this.setState({ filter: false }),
      fSorts: [['featured', 'Featured'], ['low', 'Low to High'], ['high', 'High to Low'], ['az', 'A–Z'], ['za', 'Z–A']].map((x) => ({ label: x[1], on: st.fSort === x[0] ? 'true' : 'false', style: box(st.fSort === x[0]), pick: () => this.setState({ fSort: x[0] }) })),
      fCats: catKeys.map((ck) => ({ label: ck === 'all' ? 'All' : catNames[ck], on: st.fCat === ck ? 'true' : 'false', style: box(st.fCat === ck), pick: () => this.setState({ fCat: ck }) })),
      fHide: st.fHide ? 'true' : 'false', fSoldStyle: box(st.fHide), fToggleSold: () => this.setState({ fHide: !st.fHide }),
      applyFilter: () => { this.push({ view: 'shop', cat: st.fCat, sel: st.sel }); this.setState({ filter: false, sort: st.fSort, cat: st.fCat, hideSold: st.fHide }); this.scroll(null); },
      cur, ctl, sizeMsg: st.msg,
      tabFit: () => this.setState({ ptab: 'fit' }),
      addToBag: () => { if (disabled) return; if (needSize) { this.setState({ msg: true }); return; } this.add(p, st.size); },
      notify: async () => {
        const el = document.getElementById('nm'); const email = el ? el.value.trim() : '';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { this.toast('Enter a valid email address.'); return; }
        try { await api('/notify', { email, product: p.key }); this.setState({ notified: Object.assign({}, st.notified, { [p.key]: true }) }); } catch (e) { this.toast(e.message); }
      },
      searchOpen: st.searchOpen, q: st.q, searchItems: found.map(card),
      searchLabel: q ? found.length + (found.length === 1 ? ' result' : ' results') + ' for "' + st.q.trim() + '"' : 'Popular right now',
      onSearch: (e) => this.setState({ q: e.target.value }),
      openSearch: () => this.setState(Object.assign(this.closeAll(), { searchOpen: true })), closeSearch: () => this.setState({ searchOpen: false }),
      bagOpen: st.bagOpen, bagItems, bagEmpty: st.bag.length === 0, bagFull: st.bag.length > 0, bagCount: count, bagHas: count > 0,
      subtotal: fmt(subCents / 100), earnBag: earnFor(qt.sub) + ' W',
      openBag: () => this.setState(Object.assign(this.closeAll(), { bagOpen: true })), closeBag: () => this.setState({ bagOpen: false }),
      goCheckout: () => this.page('checkout'),
      // checkout
      coEmpty: !st.bag.length, coHasItems: st.bag.length > 0,
      coContact: [fld('email', 'Email', 'email', 'email', true), fld('name', 'Full name', 'text', 'name'), fld('phone', 'Phone (optional)', 'tel', 'tel')],
      coAddress: [fld('line1', 'Address', 'text', 'address-line1', true), fld('line2', 'Apartment, suite (optional)', 'text', 'address-line2', true), fld('city', 'City', 'text', 'address-level2'), fld('state', 'State', 'text', 'address-level1'), fld('zip', 'ZIP code', 'text', 'postal-code')],
      coMethods, coShip: !qt.pickup, coPickup: qt.pickup, pickupNote: c.shipping.pickup_note || '',
      coSub: usd(qt.sub), coShipCost: shipLabel, coTax: usd(qt.tax), coHasTax: qt.tax > 0, coDisc: usd(qt.disc), coTotal: usd(qt.total),
      hasDisc: qt.disc > 0, coError: !!st.coErrorMsg, coErrorMsg: st.coErrorMsg, coBusy: st.coBusy, coBtn: st.coBusy ? 'Placing order…' : 'Place order · ' + usd(qt.total),
      placeOrder: () => this.placeOrder(),
      usePts: st.usePts ? 'true' : 'false', usePtsState: st.usePts ? 'On' : 'Off',
      usePtsLabel: st.points >= wRate ? 'Use ' + st.points.toLocaleString('en-US') + ' W (up to ' + usd(Math.floor(st.points / wRate) * 100) + ' off)' : 'You have ' + st.points + ' W. ' + wRate + ' W = $1 off.',
      toggleUsePts: () => this.setState({ usePts: !st.usePts }),
      // order
      ordLoading: st.ordState === 'loading', ordMissing: st.ordState === 'missing', ordReady: st.ordState === 'ready' && !!o, ord: ordVals,
      // Checkout stays closed until a Zelle email or phone is set in the admin.
      coOpen: !!c.zelle.handle, coClosed: !c.zelle.handle,
      zelleTo: c.zelle.handle || '[Zelle email or phone]', zelleName: c.zelle.name || 'Wadadli Studio', holdHours: c.hold_hours || 48,
      copyLabel: 'Copy code ' + (o ? o.code : ''), copyCode: () => o && this.copy(o.code, 'Code'), copyZelle: () => this.copy(c.zelle.handle || '', 'Zelle details'),
      // menu
      menuOpen: st.menu, menuMain: !st.mSub, menuSub: st.mSub, openMenu: () => this.setState(Object.assign(this.closeAll(), { menu: true, mSub: false })), closeMenu: () => this.setState({ menu: false, mSub: false }), menuBack: () => this.setState({ mSub: false }),
      mTabs: mTabDefs.map((t) => ({ label: t[1], on: st.mTab === t[0] ? 'true' : 'false', style: tab(st.mTab === t[0]), pick: () => this.setState({ mTab: t[0] }) })),
      mRows, mTiles,
      mSubRows: catKeys.map((ck) => ({ label: ck === 'all' ? 'All products' : 'Shop ' + catNames[ck], go: () => this.shop(ck) })),
      mLinks: [{ label: 'Diary', go: () => this.page('diary') }, { label: 'Community', go: () => this.page('community') }, { label: 'Wadadli Points', go: openAcct }, { label: 'Visit the studio', go: () => this.go('visit') }, { label: 'Size guide', go: () => this.go('size') }],
      currency: st.currency, onCurrency: (e) => { store.set('curPicked', true); this.setState({ currency: e.target.value }); },
      hasCurNote: !inW && st.currency !== 'USD', curNote: 'Prices in ' + st.currency + ' are estimates. You pay in US dollars at checkout.',
      ...studioHours(c.hours),
      foot,
      joined: st.joined, notJoined: !st.joined, joinMsg: st.joinMsg, join: (e) => this.join(e),
      // account
      acctOpen: st.acct, openAcct, closeAcct: () => this.setState({ acct: false }),
      acctTitle: st.signedIn ? 'Your account' : 'Sign in or create account',
      signedIn: st.signedIn, signedOut: !st.signedIn, codeSent: st.codeSent, codeNotSent: !st.codeSent, acctBusy: st.acctBusy,
      acctEmail: st.acctEmail, onAcctEmail: (e) => this.setState({ acctEmail: e.target.value }), acctCode: st.acctCode, onAcctCode: (e) => this.setState({ acctCode: e.target.value.replace(/\D/g, '').slice(0, 6) }),
      requestCode: () => this.requestCode(), verifyCode: () => this.verifyCode(), resetCode: () => this.setState({ codeSent: false, acctCode: '', acctMsgText: '' }),
      acctMsg: !!st.acctMsgText, acctMsgText: st.acctMsgText,
      optIn: st.optIn, toggleOpt: () => this.setState({ optIn: !st.optIn }), optLabel: st.optIn ? 'On' : 'Off',
      acctWho: st.email,
      pointsLabel: st.points.toLocaleString('en-US') + ' W', pointsWorth: usd(Math.floor(st.points / wRate) * 100),
      acctTabs: [['points', 'Points'], ['orders', 'Orders'], ['profile', 'Profile']].map((t) => ({ label: t[1], on: st.acctTab === t[0] ? 'true' : 'false', style: tab(st.acctTab === t[0]), pick: () => this.setState({ acctTab: t[0] }) })),
      atPoints: st.acctTab === 'points', atOrders: st.acctTab === 'orders', atProfile: st.acctTab === 'profile',
      orders: st.orders.map((x) => ({ code: x.code, status: STATUS[x.status] || x.status, total: usd(x.total_cents), open: () => { this.push({ view: 'order', cat: st.cat, sel: st.sel, code: x.code, token: x.token }); this.setState(Object.assign(this.closeAll(), { view: 'order', ord: null })); this.loadOrder(x.code, x.token); } })),
      noOrders: st.orders.length === 0,
      signOut: async () => { try { await api('/auth/logout', {}); } catch (e) {} this.setState({ signedIn: false, email: '', points: 0, orders: [], acctTab: 'points', usePts: false }); },
      // newsletter pop-up
      popOpen: st.pop, popDone: st.popDone, popForm: !st.popDone, closePop: () => this.setState({ pop: false }),
      popJoin: async () => { if (await this.join(null, 'pe')) this.setState({ popDone: true }); },
      // diary + community
      calTitle: MN[st.calM] + ' ' + st.calY, cells,
      calPrev: () => this.setState(st.calM === 0 ? { calM: 11, calY: st.calY - 1 } : { calM: st.calM - 1 }),
      calNext: () => this.setState(st.calM === 11 ? { calM: 0, calY: st.calY + 1 } : { calM: st.calM + 1 }),
      calToday: () => { const t = new Date(); this.setState({ calY: t.getFullYear(), calM: t.getMonth(), day: this.iso(t) }); },
      dayTitle: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dd.getDay()] + ', ' + MN[dd.getMonth()] + ' ' + dd.getDate(),
      dayEntries, dayEmpty: dayEntries.length === 0, allEntries, noEntries: allEntries.length === 0,
      community: (this.props.content.community || []).map((x, i) => ({ src: x.src, alt: x.alt || 'Wadadli community photo ' + (i + 1) })),
      handles: (this.props.content.handles || []).map((h) => ({ name: h.toUpperCase(), url: 'https://www.instagram.com/' + h.toLowerCase() + '/' })),
      toast: !!st.toastText, toastText: st.toastText,
      goTop: () => this.go(null), goSize: () => this.go('size'),
      shopAll: () => this.shop('all'), shopTees: () => this.shop('tees'), shopHoodies: () => this.shop('hoodies'), shopHats: () => this.shop('hats'),
      openNuff: () => this.openKey('nuff'), openPink: () => this.openKey('pink')
    };
  }
}
