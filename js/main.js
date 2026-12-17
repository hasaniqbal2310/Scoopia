// Scoopia v2 - shared animations, cart, page transitions
gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const page = document.body.dataset.page;

let fromVeil = false;
try { fromVeil = sessionStorage.getItem('veil') === '1'; sessionStorage.removeItem('veil'); } catch (e) {}

/* =========================================================
   1. Header, footer, cart drawer (har page par same)
   ========================================================= */
const NAV = [['index.html', 'Home'], ['flavors.html', 'Flavors'], ['build.html', 'Make Your Own'], ['about.html', 'About Us'], ['contact.html', 'Contact'], ['track.html', 'Track Order']];

// Admin se aane wali settings ke default (offers, delivery, payments)
SITE.cfg = {
  offers: { bar_on: false, bar_text: '', free_delivery: { on: false, min: 0 }, sitewide: { on: false, percent: 0, label: '' } },
  delivery: { fee: 0, min_order: 0 },
  payment: { cod: true, easypaisa: { on: false, number: '', title: '' }, jazzcash: { on: false, number: '', title: '' }, bank: { on: false, bank: '', title: '', account: '' }, note: '' }
};
const orderCode = (no) => 'SC-' + no;
const unitPrice = (f) => (f.disc > 0 ? Math.round(f.price * (100 - f.disc) / 100) : f.price);
const priceHTML = (f) => (f.disc > 0 ? `<s class="was">${money(f.price)}</s> ${money(unitPrice(f))}` : money(f.price));
const PAY_NAMES = { cod: 'Cash on Delivery', easypaisa: 'Easypaisa', jazzcash: 'JazzCash', bank: 'Bank Transfer' };

function buildChrome() {
  const file = location.pathname.split('/').pop() || 'index.html';
  const links = NAV.map(([h, t]) => `<a href="${h}" class="${h === file ? 'active' : ''}">${t}</a>`).join('');
  const header = $('#site-header');
  header.className = 'nav';
  header.innerHTML = `
    <a href="index.html" class="brand">${SITE.name}<span>&#127846;</span></a>
    <nav class="nav-links" id="navLinks">${links}</nav>
    <div class="nav-actions">
      <button class="cart-btn" id="cartBtn" aria-label="Open cart">&#128722;<b id="cartCount">0</b></button>
      <a href="flavors.html" class="btn btn-small">Buy Now</a>
      <button class="menu-btn" id="menuBtn" aria-label="Menu"><i></i><i></i></button>
    </div>`;

  $('#site-footer').innerHTML = `
    <svg class="drip" data-fill="#fff3e6"></svg>
    <div class="footer-in">
      <div>
        <a href="index.html" class="brand">${SITE.name}<span>&#127846;</span></a>
        <p class="footer-note">Handcrafted ice cream, bold flavors, happy scoops.</p>
      </div>
      <nav class="footer-links">${links}</nav>
      <p class="copy">&copy; 2026 ${SITE.name}. All scoops reserved.</p>
    </div>`;

  const prev = $('#site-footer').previousElementSibling;
  if (prev && prev.classList.contains('cta')) $('#site-footer .drip').dataset.fill = '#ff7da1';

  document.body.insertAdjacentHTML('beforeend', `
    <div class="cart-ov" id="cartOv"></div>
    <aside class="cart" id="cart" aria-label="Shopping cart">
      <div class="cart-head"><h3>Your Cart</h3><button id="cartClose" aria-label="Close cart">&times;</button></div>
      <div class="cart-list" id="cartList"></div>
      <div class="cart-foot">
        <div class="cart-sum" id="cartSum"></div>
        <button class="btn" id="cartCheckout">Checkout</button>
      </div>
    </aside>
    <div class="modal" id="checkout" aria-hidden="true">
      <div class="modal-box" role="dialog" aria-label="Checkout">
        <button class="modal-x" id="coClose" aria-label="Close">&times;</button>
        <h3>Almost there!</h3>
        <p class="modal-sub">Fill in your details to place your order.</p>
        <div class="co-summary" id="coSummary"></div>
        <form id="coForm">
          <input type="text" name="name" placeholder="Your name" required autocomplete="name">
          <input type="tel" name="phone" placeholder="Phone number" required autocomplete="tel">
          <input type="text" name="address" placeholder="Delivery address" required autocomplete="street-address">
          <textarea name="note" rows="2" placeholder="Any special request? (optional)"></textarea>
          <div class="co-pay" id="coPay"></div>
          <div class="co-payinfo" id="coPayInfo" hidden></div>
          <input type="text" name="payref" id="coRef" placeholder="Transaction ID (TID) after you pay" maxlength="60" hidden>
          <button type="submit" class="btn" data-mode="web" id="coPlace">Place Order</button>
          <div class="co-or"><span>or</span></div>
          <button type="submit" class="btn btn-wa" data-mode="wa" id="coWa">&#128172; Order on WhatsApp</button>
          <p class="co-msg" id="coMsg" role="alert"></p>
        </form>
      </div>
    </div>
    <div class="toast" id="toast"></div>`);

  $('#menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));
  window.addEventListener('scroll', () => header.classList.toggle('solid', window.scrollY > 60), { passive: true });
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- Custom sundae items (Build page se aate hain) ---------- */
const Custom = {
  map: {},
  load() { try { this.map = JSON.parse(localStorage.getItem('scoopia-custom')) || {}; } catch (e) { this.map = {}; } },
  save() { try { localStorage.setItem('scoopia-custom', JSON.stringify(this.map)); } catch (e) {} }
};
function getItem(id) { return FLAVORS.find(f => f.id === id) || Custom.map[id]; }

/* ---------- Cart (localStorage mein save hota hai) ---------- */
const Cart = {
  items: {},
  load() { try { this.items = JSON.parse(localStorage.getItem('scoopia-cart')) || {}; } catch (e) { this.items = {}; } },
  save() { try { localStorage.setItem('scoopia-cart', JSON.stringify(this.items)); } catch (e) {} this.render(); },
  add(id) { this.items[id] = (this.items[id] || 0) + 1; this.save(); },
  change(id, d) { this.items[id] = (this.items[id] || 0) + d; if (this.items[id] <= 0) delete this.items[id]; this.save(); },
  count() { return Object.values(this.items).reduce((a, b) => a + b, 0); },
  subtotal() { return Object.entries(this.items).reduce((s, [id, q]) => { const f = getItem(id); return s + (f ? unitPrice(f) * q : 0); }, 0); },
  // Subtotal, discount, delivery aur final total ek jagah
  quote() {
    const sub = this.subtotal(), o = SITE.cfg.offers || {}, dl = SITE.cfg.delivery || {};
    let disc = 0, label = '';
    if (o.sitewide && o.sitewide.on && o.sitewide.percent > 0) { disc = Math.round(sub * o.sitewide.percent / 100); label = o.sitewide.label || `${o.sitewide.percent}% off`; }
    let fee = sub > 0 ? (Number(dl.fee) || 0) : 0, free = false;
    if (fee > 0 && o.free_delivery && o.free_delivery.on && (sub - disc) >= (Number(o.free_delivery.min) || 0)) { fee = 0; free = true; }
    return { sub, disc, label, fee, free, total: sub - disc + fee, min: Number(dl.min_order) || 0 };
  },
  total() { return this.quote().total; },
  lines() {
    return Object.entries(this.items).map(([id, q]) => {
      const f = getItem(id);
      return f ? `${q} x ${f.name}${f.custom ? ' - ' + f.desc : ''} (${money(unitPrice(f) * q)})` : '';
    }).filter(Boolean);
  },
  totalsText() {
    const q = this.quote(), t = [];
    if (q.disc || q.fee || q.free) t.push(`Subtotal: ${money(q.sub)}`);
    if (q.disc) t.push(`Discount (${q.label}): -${money(q.disc)}`);
    if (q.fee || q.free) t.push(`Delivery: ${q.fee ? money(q.fee) : 'FREE'}`);
    t.push(`Total: ${money(q.total)}`);
    return t.join('\n');
  },
  summary() { const l = this.lines(); return l.length ? l.join('\n') + '\n' + this.totalsText() : ''; },
  render() {
    const list = $('#cartList');
    const ids = Object.keys(this.items).filter(id => getItem(id));
    list.innerHTML = ids.length ? ids.map(id => {
      const f = getItem(id);
      return `<div class="cart-row">
        <img src="${f.img}" alt="${f.name}">
        <div class="cr-info"><h4>${f.name}</h4>${f.custom ? `<small>${f.desc}</small>` : ''}<span>${f.disc > 0 ? `<s class="was">${money(f.price)}</s> ` : ''}${money(unitPrice(f))}</span></div>
        <div class="qty"><button data-q="-1" data-id="${id}" aria-label="Less">&minus;</button><b>${this.items[id]}</b><button data-q="1" data-id="${id}" aria-label="More">+</button></div>
      </div>`;
    }).join('') : '<p class="cart-empty">Cart is empty.<br>Add a scoop or two! &#127848;</p>';
    $('#cartSum').innerHTML = totalsHTML(this.quote());
    const c = $('#cartCount');
    c.textContent = this.count();
    c.classList.toggle('has', this.count() > 0);
  }
};

function openCart(open = true) { document.body.classList.toggle('cart-open', open); }

/* ---------- Checkout form: pehle details, phir WhatsApp mein poora order ---------- */
function totalsHTML(q) {
  if (!q.sub) return `<div class="co-row co-total"><span>Total</span><b>${money(0)}</b></div>`;
  return (q.disc || q.fee || q.free ? `<div class="co-row"><span>Subtotal</span><b>${money(q.sub)}</b></div>` : '')
    + (q.disc ? `<div class="co-row save"><span>Discount (${q.label})</span><b>-${money(q.disc)}</b></div>` : '')
    + (q.fee || q.free ? `<div class="co-row"><span>Delivery</span><b>${q.fee ? money(q.fee) : 'FREE'}</b></div>` : '')
    + `<div class="co-row co-total"><span>Total</span><b>${money(q.total)}</b></div>`
    + (q.min && q.sub < q.min ? `<p class="co-warn">Minimum order is ${money(q.min)}. Please add ${money(q.min - q.sub)} more.</p>` : '');
}

// Payment ke tareeqe: Cash on Delivery + jo admin ne on kiye hon
function payMethods() {
  const p = SITE.cfg.payment || {}, list = [];
  if (p.cod !== false) list.push('cod');
  ['easypaisa', 'jazzcash', 'bank'].forEach(k => { if (p[k] && p[k].on) list.push(k); });
  return list.length ? list : ['cod'];
}
function renderPayment() {
  const list = payMethods(), box = $('#coPay');
  box.innerHTML = `<p class="co-label">Payment method</p>` + list.map((k, i) => `<label class="pm"><input type="radio" name="pay" value="${k}"${i === 0 ? ' checked' : ''}><span><b>${PAY_NAMES[k]}</b>${k === 'cod' ? '<small>Pay when your order arrives</small>' : '<small>Pay now, then enter the transaction ID</small>'}</span></label>`).join('');
  updatePayInfo();
}
function updatePayInfo() {
  const sel = $('#coForm').querySelector('input[name=pay]:checked'), k = sel ? sel.value : 'cod';
  const info = $('#coPayInfo'), ref = $('#coRef'), p = SITE.cfg.payment || {}, tot = money(Cart.total());
  if (k === 'cod') { info.hidden = true; ref.hidden = true; ref.required = false; return; }
  const a = p[k] || {};
  info.innerHTML = k === 'bank'
    ? `Transfer <b>${tot}</b> to:<br>Bank: <b>${SB.esc(a.bank || '')}</b><br>Account title: <b>${SB.esc(a.title || '')}</b><br>Account / IBAN: <b>${SB.esc(a.account || '')}</b>`
    : `Send <b>${tot}</b> to <b>${SB.esc(a.number || '')}</b> (${SB.esc(a.title || '')}) using ${PAY_NAMES[k]}.`;
  if (p.note) info.innerHTML += `<br><small>${SB.esc(p.note)}</small>`;
  info.innerHTML += `<br><small>After paying, type the Transaction ID below. We confirm your order once we verify it.</small>`;
  info.hidden = false; ref.hidden = false; ref.required = true;
}

function openCheckout(open = true) {
  const modal = $('#checkout');
  if (open) {
    const rows = Object.entries(Cart.items).map(([id, q]) => {
      const f = getItem(id);
      return f ? `<div class="co-row"><span>${q} &times; ${f.name}</span><b>${money(unitPrice(f) * q)}</b></div>` : '';
    }).join('');
    $('#coSummary').innerHTML = rows + totalsHTML(Cart.quote());
    $('#coMsg').textContent = '';
    renderPayment();
    try {
      const saved = JSON.parse(localStorage.getItem('scoopia-customer')) || {};
      ['name', 'phone', 'address'].forEach(k => { if (saved[k]) $('#coForm').elements[k].value = saved[k]; });
    } catch (e) {}
    openCart(false);
  }
  modal.classList.toggle('open', open);
  modal.setAttribute('aria-hidden', String(!open));
  document.body.classList.toggle('co-open', open);
}

const sbReady = () => typeof SB !== 'undefined' && SB.ready;
function uuid4() {
  const b = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function buildOrderMessage(d, no, link, payText, snap) {
  let msg = `Hello ${SITE.name}! I would like to place an order.\n\n*Order${no ? ' ' + orderCode(no) : ''}*\n${snap.lines.join('\n')}\n${snap.totals}\n\n*Payment:* ${payText}\n*Name:* ${d.name}\n*Phone:* ${d.phone}\n*Address:* ${d.address}`;
  if (d.note) msg += `\n*Note:* ${d.note}`;
  if (link) msg += `\n\n*Order details and picture:* ${link}`;
  return msg;
}

function clearCartAfterOrder() {
  Cart.items = {}; Cart.save(); Custom.map = {}; Custom.save();
}

// Order database mein save hota hai. mode 'web': thank-you page par jata hai. mode 'wa': WhatsApp mein message khulta hai.
let placing = false;
async function placeOrder(d, mode) {
  if (placing) return; // double click par dobara order nahi
  placing = true;
  try { await placeOrderNow(d, mode); } finally { placing = false; }
}
async function placeOrderNow(d, mode) {
  const q = Cart.quote(), wa = mode === 'wa', msgBox = $('#coMsg');
  const snap = { lines: Cart.lines(), totals: Cart.totalsText() }; // cart clear hone se pehle hi message ka saaman rakh lete hain
  const say = (t) => { if (msgBox) msgBox.textContent = t; toast(t); };
  if (!Cart.count()) return say('Your cart is empty');
  if (q.min && q.sub < q.min) return say(`Minimum order is ${money(q.min)}`);
  if (wa && !SITE.whatsapp) return say('WhatsApp ordering is not available right now');
  if (!wa && !sbReady()) return say('Online ordering is not available right now. Please use WhatsApp.');
  const pay = d.pay || 'cod', ref = (d.payref || '').trim();
  if (pay !== 'cod' && !ref) return say('Please enter the Transaction ID after you pay');
  const items = Object.entries(Cart.items).map(([iid, n]) => {
    const f = getItem(iid);
    return f ? { id: iid, name: f.name, qty: n, price: unitPrice(f), desc: f.desc || '', custom: !!f.custom, design: f.design || null } : null;
  }).filter(Boolean);
  const id = uuid4();
  const payload = { id, customer_name: d.name.slice(0, 80), phone: d.phone.slice(0, 30), address: d.address.slice(0, 300), note: d.note ? d.note.slice(0, 500) : '', items, subtotal: q.sub, discount: q.disc, delivery_fee: q.fee, total: q.total, payment_method: pay, payment_ref: ref, source: wa ? 'whatsapp' : 'website', offer_label: q.label || (q.free ? 'Free delivery' : '') };
  let win = null;
  if (wa) { try { win = window.open('', '_blank'); } catch (e) {} } // click ke andar hi tab khol lete hain taake block na ho
  const btns = $$('#coForm button[type=submit]');
  btns.forEach(b => { b.disabled = true; });
  let res = null, err = null;
  if (sbReady()) { try { res = await SB.rpc('place_order', { p: payload }); } catch (e) { err = e; } }
  btns.forEach(b => { b.disabled = false; });

  if (!wa) {
    if (!res) { if (win) win.close(); return say(err && err.message ? err.message : 'Could not place your order. Please try again.'); }
    try { localStorage.setItem('scoopia-last-order', JSON.stringify({ id: res.id, no: res.order_no })); } catch (e) {}
    clearCartAfterOrder(); openCheckout(false);
    go('thanks.html?id=' + res.id);
    return;
  }
  const link = res && /^https?:$/.test(location.protocol) ? new URL('order.html?id=' + res.id, location.href).href : '';
  const payText = pay === 'cod' ? PAY_NAMES.cod : `${PAY_NAMES[pay]} (TID: ${ref})`;
  const url = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(buildOrderMessage(d, res && res.order_no, link, payText, snap))}`;
  if (win && win.location) win.location.href = url; else if (!window.open(url, '_blank')) location.href = url;
  clearCartAfterOrder(); openCheckout(false);
  toast(res ? `Order ${orderCode(res.order_no)} sent to WhatsApp. Thank you!` : 'Your order is ready to send on WhatsApp.');
}

function sendWhatsApp(text) {
  if (SITE.whatsapp) {
    window.open(`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`, '_blank');
  } else {
    toast('Could not open WhatsApp. Please call us instead.');
  }
}

function initCart() {
  Custom.load(); Cart.load(); Cart.render();
  $('#cartBtn').addEventListener('click', () => openCart(true));
  $('#cartClose').addEventListener('click', () => openCart(false));
  $('#cartOv').addEventListener('click', () => openCart(false));
  $('#cartList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (b) Cart.change(b.dataset.id, parseInt(b.dataset.q, 10));
  });
  $('#cartCheckout').addEventListener('click', () => {
    if (!Cart.count()) return toast('Your cart is empty. Add a scoop first!');
    openCheckout(true);
  });
  $('#coClose').addEventListener('click', () => openCheckout(false));
  $('#checkout').addEventListener('click', (e) => { if (e.target.id === 'checkout') openCheckout(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { openCheckout(false); openCart(false); } });
  $$('#coForm button[type=submit]').forEach(b => b.addEventListener('click', () => { $('#coForm').dataset.mode = b.dataset.mode; }));
  $('#coForm').addEventListener('change', (e) => { if (e.target.name === 'pay') updatePayInfo(); });
  $('#coForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, el = f.elements, mode = (e.submitter && e.submitter.dataset.mode) || f.dataset.mode || 'web';
    const pay = f.querySelector('input[name=pay]:checked');
    const d = { name: el.name.value.trim(), phone: el.phone.value.trim(), address: el.address.value.trim(), note: el.note.value.trim(), pay: pay ? pay.value : 'cod', payref: el.payref.value };
    try { localStorage.setItem('scoopia-customer', JSON.stringify({ name: d.name, phone: d.phone, address: d.address })); } catch (err) {}
    placeOrder(d, mode);
  });
  document.addEventListener('click', (e) => {
    const buy = e.target.closest('[data-buy]');
    if (buy) {
      const bf = getItem(buy.dataset.buy);
      if (bf && bf.soldOut) return toast('Sorry, this flavor is sold out right now');
      Cart.add(buy.dataset.buy); openCheckout(true); return;
    }
    const b = e.target.closest('[data-add]');
    if (!b) return;
    const f = getItem(b.dataset.add);
    if (f && f.soldOut) return toast('Sorry, this flavor is sold out right now');
    Cart.add(b.dataset.add);
    toast(`${f ? f.name : 'Item'} added to cart`);
    gsap.fromTo('#cartBtn', { scale: 1.3 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.4)' });
  });
}

/* =========================================================
   2. Cursor, page transition veil, loader
   ========================================================= */
const veil = document.createElement('div');
veil.className = 'veil';
veil.innerHTML = '<span>Scoopia</span>';
document.body.appendChild(veil);
gsap.set(veil, { yPercent: 100 });
let leaving = false;

function go(href) {
  if (leaving) return;
  leaving = true;
  gsap.set(veil, { autoAlpha: 1, yPercent: 100 });
  gsap.to(veil, {
    yPercent: 0, duration: 0.65, ease: 'power4.inOut',
    onComplete: () => { try { sessionStorage.setItem('veil', '1'); } catch (e) {} location.href = href; }
  });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  const href = a.getAttribute('href');
  if (!href || href.startsWith('#') || /^(https?:|mailto:|tel:)/.test(href)) return;
  e.preventDefault();
  document.body.classList.remove('menu-open');
  go(href);
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) { leaving = false; gsap.set(veil, { autoAlpha: 0 }); }
});

function runLoader() {
  return new Promise((resolve) => {
    const l = $('#loader');
    if (!l) return resolve();
    if (fromVeil) { l.remove(); document.body.classList.remove('loading'); return resolve(); }
    gsap.from('#loader .ls', { y: -160, opacity: 0, duration: 0.7, stagger: 0.35, ease: 'bounce.out' });
    const minWait = new Promise(r => setTimeout(r, 1900));
    const loaded = new Promise(r => document.readyState === 'complete' ? r() : window.addEventListener('load', r));
    Promise.all([minWait, loaded]).then(() => {
      gsap.to(l, {
        yPercent: -100, duration: 0.9, ease: 'power4.inOut',
        onComplete: () => { l.remove(); document.body.classList.remove('loading'); resolve(); }
      });
      setTimeout(resolve, 450); // page intro thoda pehle shuru ho jaye
    });
  });
}

/* =========================================================
   3. Common helpers
   ========================================================= */
// Cream drip dividers: random lobes
function initDrips() {
  $$('.drip').forEach((svg) => {
    const W = 1440, n = 16, seg = W / n;
    let d = `M0 0H${W}V20`, x = W;
    for (let i = 0; i < n; i++) {
      const D = 28 + Math.random() * 52;
      d += `C${x - seg * 0.1} 20 ${x - seg * 0.1} ${D} ${x - seg * 0.5} ${D}C${x - seg * 0.9} ${D} ${x - seg * 0.9} 20 ${x - seg} 20`;
      x -= seg;
    }
    d += 'Z';
    svg.setAttribute('viewBox', `0 0 ${W} 90`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = `<path d="${d}" fill="${svg.dataset.fill || '#ff5c8a'}"/>`;
  });
}

// Videos sirf screen par hon to chalein
function initVideos() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => en.isIntersecting ? en.target.play().catch(() => {}) : en.target.pause());
  }, { threshold: 0.15 });
  $$('video').forEach(v => io.observe(v));
}

// Page hero mein girte sprinkles
function sprinkles(el) {
  const cols = ['#ff5c8a', '#7fe0c3', '#ffd166', '#fff3e6', '#9b8cff'];
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('i');
    s.className = 'sprinkle';
    s.style.left = rand(0, 100) + '%';
    s.style.background = cols[i % cols.length];
    s.style.rotate = rand(0, 180) + 'deg';
    el.appendChild(s);
    gsap.fromTo(s, { y: -40, opacity: 0 }, {
      y: () => el.offsetHeight + 40, opacity: 1, duration: rand(3, 6.5),
      repeat: -1, delay: rand(0, 5), ease: 'none'
    });
  }
}

function initReveals() {
  $$('.reveal').forEach((el) => {
    gsap.from(el, { opacity: 0, y: 60, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  $$('.stagger').forEach((box) => {
    gsap.from(box.children, { opacity: 0, y: 70, duration: 0.9, stagger: 0.14, ease: 'power3.out', scrollTrigger: { trigger: box, start: 'top 85%' } });
  });
}

function tilt(card) {
  card.addEventListener('mousemove', (e) => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(card, { rotateY: x * 12, rotateX: -y * 12, transformPerspective: 800, duration: 0.4 });
  });
  card.addEventListener('mouseleave', () => gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.6 }));
}

/* =========================================================
   4. HOME page
   ========================================================= */
const FRUIT = {
  strawberry: '<svg viewBox="0 0 64 72"><path d="M32 70C10 56 2 36 8 24c6-12 18-8 24-4 6-4 18-8 24 4 6 12-2 32-24 46z" fill="#e8254a"/><path d="M18 20 32 6l14 14-14-4z" fill="#3aa655"/><g fill="#ffd9a0"><ellipse cx="22" cy="34" rx="2" ry="3"/><ellipse cx="34" cy="32" rx="2" ry="3"/><ellipse cx="44" cy="38" rx="2" ry="3"/><ellipse cx="28" cy="46" rx="2" ry="3"/><ellipse cx="40" cy="50" rx="2" ry="3"/><ellipse cx="32" cy="58" rx="2" ry="3"/></g></svg>',
  cherry: '<svg viewBox="0 0 72 72"><path d="M22 46C24 26 36 12 52 6M48 50C46 30 50 16 52 6" stroke="#4f8f2a" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="22" cy="52" r="16" fill="#c4122f"/><circle cx="48" cy="54" r="14" fill="#a80f28"/><circle cx="17" cy="46" r="4" fill="#fff" opacity=".45"/><circle cx="43" cy="49" r="3.5" fill="#fff" opacity=".45"/></svg>',
  mint: '<svg viewBox="0 0 64 64"><path d="M32 3C56 18 56 46 32 61 8 46 8 18 32 3z" fill="#4fd3a0"/><path d="M32 8v50M32 24l-10-8M32 34l12-9M32 44l-11-8" stroke="#1f9e73" stroke-width="2" fill="none"/></svg>',
  choc: '<svg viewBox="0 0 64 64"><rect x="6" y="6" width="52" height="52" rx="8" fill="#4a2618"/><path d="M32 6v52M6 32h52" stroke="#2f160d" stroke-width="3"/><rect x="10" y="10" width="18" height="18" rx="4" fill="#5e3220"/></svg>',
  orange: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#ff9f1c"/><circle cx="32" cy="32" r="25" fill="#ffd27a"/><path d="M32 7v50M7 32h50M14 14l36 36M50 14 14 50" stroke="#ff9f1c" stroke-width="2.5"/></svg>',
  blueberry: '<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="20" fill="#3f4fbf"/><path d="M24 14l4 5h-8z" fill="#2a3590"/><circle cx="17" cy="20" r="4" fill="#fff" opacity=".3"/></svg>',
  sprinkle: (c) => `<svg viewBox="0 0 12 36"><rect width="12" height="36" rx="6" fill="${c}"/></svg>`
};

function initHero() {
  const stage = $('#stage'), orbit = $('#orbit');
  const defs = [
    ['strawberry', 78, 250, 300, 0.55], ['strawberry', 58, 190, 260, -0.45],
    ['cherry', 66, 280, 340, 0.35], ['cherry', 50, 210, 300, -0.6],
    ['mint', 56, 230, 320, 0.5], ['mint', 44, 170, 240, -0.7],
    ['choc', 52, 260, 280, -0.35], ['choc', 40, 190, 330, 0.65],
    ['orange', 64, 300, 300, -0.3], ['blueberry', 36, 160, 280, 0.8], ['blueberry', 30, 240, 260, -0.55]
  ];
  const sCols = ['#ff5c8a', '#7fe0c3', '#ffd166', '#fff3e6', '#9b8cff'];
  for (let i = 0; i < 9; i++) defs.push(['sprinkle', 16, rand(150, 310), rand(220, 340), rand(-0.9, 0.9), sCols[i % 5]]);

  const orbiters = defs.map(([type, size, rx, ry, speed, color]) => {
    const el = document.createElement('div');
    el.className = 'fruit' + (type === 'sprinkle' ? ' sprk' : '');
    el.style.width = size + 'px';
    el.innerHTML = type === 'sprinkle' ? FRUIT.sprinkle(color) : FRUIT[type];
    orbit.appendChild(el);
    return { el, size, grabbable: type !== 'sprinkle', mode: 'orbit', rx, ry, speed, a: rand(0, 6.28), r: rand(0, 360), rs: rand(-60, 60), yOff: rand(-110, 70), lift: rand(80, 260), fall: -900, cx: 0, cy: 0, px: 0, py: 0, vx: 0, vy: 0, vr: 0, gx: 0, gy: 0, t: 0, blend: 0, bx: 0, by: 0 };
  });

  const prog = { v: 0 };
  let active = false;
  const kx = () => Math.min(1, stage.offsetWidth / 520);

  const heroEl = $('.hero');
  const ptr = { x: 0, y: 0 };
  let ax = 0, ay = 0;

  // Har frame: fruits ya to ghoomte hain (orbit), ya aap ne pakde hain (drag), ya phenke hue hain (free), ya wapas orbit mein ja rahe hain (back)
  gsap.ticker.add((time, dt) => {
    if (!active) return;
    const d = Math.min(dt, 50) / 1000, k = kx();
    const ob = orbit.getBoundingClientRect(), hr = heroEl.getBoundingClientRect();
    ax = ob.left + ob.width / 2; ay = ob.top + ob.height * 0.45;

    orbiters.forEach((o) => {
      o.a += o.speed * d;
      const s = Math.sin(o.a), c = Math.cos(o.a);
      const spread = 1 + prog.v * 0.8;
      const ox = c * o.rx * k * spread;
      const oy = s * o.ry * k * spread * 0.35 + o.yOff * k - prog.v * o.lift + o.fall;
      const osc = 0.72 + 0.38 * (s + 1) / 2;
      let x = ox, y = oy, sc = osc, z = s > 0 ? 4 : 1;

      if (o.mode === 'orbit') {
        o.r += o.rs * d;
      } else if (o.mode === 'drag') {
        const tx = ptr.x - ax - o.gx, ty = ptr.y - ay - o.gy;
        o.vx += ((tx - o.px) / d - o.vx) * 0.4;
        o.vy += ((ty - o.py) / d - o.vy) * 0.4;
        o.px = tx; o.py = ty;
        o.r += o.vx * 0.05 * d;
        x = o.px; y = o.py; sc = 1.15; z = 20;
      } else {
        if (o.mode === 'free') {
          o.vy += 1800 * d;
          o.vx *= 1 - 0.35 * d;
          o.px += o.vx * d; o.py += o.vy * d; o.r += o.vr * d;
          const half = o.size * 0.6;
          const left = -ax + half, right = innerWidth - ax - half;
          const ceil = hr.top - ay + half, floor = Math.min(hr.bottom, innerHeight) - ay - half;
          if (o.px < left) { o.px = left; o.vx = -o.vx * 0.7; o.vr = -o.vr; }
          if (o.px > right) { o.px = right; o.vx = -o.vx * 0.7; o.vr = -o.vr; }
          if (o.py < ceil) { o.py = ceil; o.vy = -o.vy * 0.6; }
          if (o.py > floor) {
            o.py = floor; o.vy = -o.vy * 0.62; o.vx *= 0.88; o.vr *= 0.85;
            if (Math.abs(o.vy) < 60) o.vy = 0;
          }
          o.t += d;
          if (o.t > 4.5) { o.mode = 'back'; o.blend = 0; o.bx = o.px; o.by = o.py; }
          x = o.px; y = o.py; sc = 1; z = 10;
        } else { // back
          o.blend += d / 1.1;
          const e = Math.min(1, o.blend); const ee = e * e * (3 - 2 * e);
          x = o.bx + (ox - o.bx) * ee; y = o.by + (oy - o.by) * ee; sc = 1 + (osc - 1) * ee; z = 10;
          o.r += o.rs * d;
          if (o.blend >= 1) o.mode = 'orbit';
        }
      }
      o.cx = x; o.cy = y;
      o.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${o.r.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      o.el.style.zIndex = z;
    });
  });

  // Fruits ko pakadna aur phenkna (mouse aur touch dono)
  let grabbed = null;
  orbiters.forEach((o) => {
    if (!o.grabbable) return;
    o.el.addEventListener('pointerdown', (e) => {
      if (!active) return;
      e.preventDefault();
      grabbed = o;
      ptr.x = e.clientX; ptr.y = e.clientY;
      o.mode = 'drag'; o.px = o.cx; o.py = o.cy; o.vx = 0; o.vy = 0;
      o.gx = (e.clientX - ax) - o.cx; o.gy = (e.clientY - ay) - o.cy;
      o.el.classList.add('drag');
      const hint = $('.grab-hint');
      if (hint) gsap.to(hint, { opacity: 0, duration: 0.4 });
    });
  });
  window.addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; });
  const release = () => {
    if (!grabbed) return;
    const o = grabbed; grabbed = null;
    o.el.classList.remove('drag');
    o.vx = Math.max(-2600, Math.min(2600, o.vx));
    o.vy = Math.max(-2600, Math.min(2600, o.vy));
    o.vr = o.vx * 0.25;
    o.mode = 'free'; o.t = 0;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // Intro: cone aur scoops upar se girte hain, phir fruits gir kar ghoomne lagte hain
  const tl = gsap.timeline({ delay: 0.1 });
  tl.from('.hero .eyebrow', { opacity: 0, y: 20, duration: 0.7 }, 0)
    .from('.hero-title .line span', { yPercent: 115, duration: 1.1, stagger: 0.15, ease: 'power4.out' }, 0.1)
    .from('.hero-sub, .hero-cta', { opacity: 0, y: 30, duration: 0.9, stagger: 0.15, ease: 'power3.out' }, 0.7)
    .from('#cone', { y: -900, duration: 1.1, ease: 'bounce.out' }, 0.2)
    .from('#scoop1', { y: -1000, duration: 1.2, ease: 'bounce.out' }, 0.8)
    .from('#scoop2', { y: -1000, duration: 1.2, ease: 'bounce.out' }, 1.3)
    .from('#scoop3', { y: -1000, duration: 1.2, ease: 'bounce.out' }, 1.8)
    .from('#cherry', { y: -1000, duration: 1.2, ease: 'bounce.out' }, 2.3)
    .add(() => {
      active = true;
      gsap.to(orbit, { opacity: 1, duration: 0.5 });
      orbiters.forEach((o, i) => gsap.to(o, { fall: 0, duration: 1.5, delay: i * 0.09, ease: 'bounce.out' }));
    }, 2.5);

  // Scroll par fruits phailte hain, ice cream halka sa jhukti hai
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (s) => { prog.v = s.progress; } });
  gsap.to('.icecream', { yPercent: -8, rotate: -5, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-text', { opacity: 0, y: -80, ease: 'none', scrollTrigger: { trigger: '.hero', start: '45% top', end: 'bottom top', scrub: true } });

  // Mouse ke saath halka parallax
  if (window.matchMedia('(hover: hover)').matches) {
    const mx = gsap.quickTo('.icecream', 'x', { duration: 0.8, ease: 'power3' });
    window.addEventListener('mousemove', (e) => mx((e.clientX / innerWidth - 0.5) * 30));
  }
}

// "Ek screen, ek flavor" section
function initFlavorStage() {
  const root = $('#flavorStage');
  if (!root) return;
  const items = FLAVORS.filter(f => f.video && !f.soldOut);
  const n = items.length;
  if (!n) { root.style.display = 'none'; return; }
  root.style.backgroundColor = items[0].color;
  root.innerHTML = `
    <div class="fs-bigs">${items.map(f => `<span>${f.name}</span>`).join('')}</div>
    <div class="fs-inner">
      <div class="fs-frame">${items.map((f, i) => `<video muted loop playsinline preload="${i === 0 ? 'auto' : 'metadata'}" poster="${f.img}"><source src="${f.video}" type="video/mp4"></video>`).join('')}</div>
      <div class="fs-text">${items.map((f, i) => `
        <div class="fs-step${i === 0 ? ' active' : ''}">
          <p class="eyebrow">${f.tag || 'Flavor'}</p>
          <h2>${f.name}</h2>
          <p class="fs-desc">${f.desc}</p>
          <div class="fs-buy"><strong>${priceHTML(f)}</strong><button class="btn" data-buy="${f.id}">Buy Now</button><a href="flavors.html" class="btn btn-ghost">See all</a></div>
        </div>`).join('')}
      </div>
    </div>
    <div class="fs-count"><b id="fsNum">01</b> / ${String(n).padStart(2, '0')}</div>`;

  const bigs = $$('.fs-bigs span'), vids = $$('.fs-frame video'), steps = $$('.fs-step');
  const num = $('#fsNum');
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: root, start: 'top top', end: () => '+=' + n * 900, pin: true, scrub: 1,
      onUpdate: () => {
        const idx = Math.max(0, Math.min(n - 1, Math.floor((tl.time() + 0.75) / 1.5)));
        steps.forEach((s, i) => s.classList.toggle('active', i === idx));
        num.textContent = String(idx + 1).padStart(2, '0');
      }
    }
  });
  for (let i = 1; i < n; i++) {
    const t = i * 1.5;
    tl.to(steps[i - 1], { opacity: 0, y: -40, duration: 0.5 }, t)
      .fromTo(steps[i], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5 }, t + 0.3)
      .to(vids[i - 1], { opacity: 0, scale: 0.88, rotate: -4, duration: 0.6 }, t)
      .fromTo(vids[i], { opacity: 0, scale: 1.12, rotate: 4 }, { opacity: 1, scale: 1, rotate: 0, duration: 0.6 }, t + 0.2)
      .to(bigs[i - 1], { opacity: 0, xPercent: -20, duration: 0.6 }, t)
      .fromTo(bigs[i], { opacity: 0, xPercent: 20 }, { opacity: 1, xPercent: 0, duration: 0.6 }, t + 0.2)
      .to(root, { backgroundColor: items[i].color, duration: 0.8 }, t);
  }
  tl.to({}, { duration: 0.8 });
  initVideos();
}

function initHome() {
  initHero();
  initSpecial();
  initFlavorStage();
  initQuiz();
  initReviews();
  const track = $('.strip-track');
  if (track) track.innerHTML += track.innerHTML;
}

/* =========================================================
   5. FLAVORS page
   ========================================================= */
function initFlavorsPage() {
  const grid = $('#grid');
  grid.innerHTML = FLAVORS.map(f => `
    <article class="pcard${f.soldOut ? ' sold' : ''}" data-cat="${f.cat}">
      <div class="pimg"><img src="${f.img}" alt="${f.name}" loading="lazy"><span class="ptag">${f.soldOut ? 'Sold out' : (f.tag || f.cat)}</span>${f.disc ? `<span class="pdisc">-${f.disc}%</span>` : ''}</div>
      <div class="pbody">
        <h3>${f.name}</h3>
        <p>${f.desc || ''}</p>
        <div class="prow"><strong>${priceHTML(f)}</strong>${f.soldOut ? '<button class="btn btn-small" disabled>Sold out</button>' : `<button class="btn btn-small" data-add="${f.id}">Add to Cart</button>`}</div>
      </div>
    </article>`).join('');
  const cards = $$('.pcard');
  cards.forEach(tilt);

  ScrollTrigger.batch(cards, {
    start: 'top 92%',
    onEnter: (b) => gsap.fromTo(b, { opacity: 0, y: 60 }, { opacity: 1, y: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' })
  });

  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('#filters button').forEach(x => x.classList.toggle('on', x === b));
    const f = b.dataset.f;
    const show = cards.filter(c => f === 'all' || c.dataset.cat === f);
    cards.forEach(c => { c.style.display = show.includes(c) ? '' : 'none'; });
    gsap.fromTo(show, { opacity: 0, y: 30, scale: 0.95 }, { opacity: 1, y: 0, scale: 1, stagger: 0.05, duration: 0.5, ease: 'power3.out' });
    ScrollTrigger.refresh();
  });
}

/* =========================================================
   6. ABOUT page
   ========================================================= */
function initAbout() {
  const p = $('#scrubText');
  if (p) {
    p.innerHTML = p.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
    gsap.fromTo($$('#scrubText span'), { opacity: 0.15 }, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 45%', scrub: true }
    });
  }
  $$('.proc-row').forEach((row) => {
    const frame = $('.proc-media', row);
    gsap.fromTo(frame, { yPercent: 8, rotate: row.classList.contains('flip') ? 3 : -3 }, {
      yPercent: -8, rotate: 0, ease: 'none',
      scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from($('.proc-text', row), { opacity: 0, x: row.classList.contains('flip') ? -70 : 70, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 75%' } });
  });
  initVideos();
}

/* =========================================================
   7. CONTACT page
   ========================================================= */
function initContact() {
  const form = $('#orderForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(form);
    $('#formMsg').textContent = 'Opening WhatsApp...';
    if (Cart.count()) {
      placeOrder({ name: String(d.get('name') || ''), phone: String(d.get('phone') || ''), address: String(d.get('address') || ''), note: String(d.get('note') || ''), pay: 'cod' }, 'wa');
      const box = $('#cartPreview'); if (box) box.textContent = 'Your cart is empty. Add some flavors from the Flavors page.';
      return;
    }
    let msg = `Hello ${SITE.name}!\nName: ${d.get('name')}\nPhone: ${d.get('phone')}\nAddress: ${d.get('address')}`;
    if (d.get('note')) msg += `\nNote: ${d.get('note')}`;
    sendWhatsApp(msg);
  });
  const cs = Cart.summary();
  const box = $('#cartPreview');
  if (box) box.textContent = cs ? cs : 'Your cart is empty. Add some flavors from the Flavors page.';
}

/* =========================================================
   7b. SPECIAL (countdown), QUIZ, REVIEWS  (home page)
   ========================================================= */
function initSpecial() {
  const box = $('#special');
  if (!box) return;
  const f = getItem(SITE.special);
  const endAt = SITE.specialEnds ? new Date(SITE.specialEnds) : null;
  if (!f || f.soldOut || (endAt && endAt <= new Date())) { box.style.display = 'none'; return; }
  box.innerHTML = `
    <div class="sp-in">
      <div class="sp-text">
        <span class="sp-badge">Flavor of the Month</span>
        <h2>${f.name}</h2>
        <p class="sp-desc">${f.desc} Our special for this month only. Grab it before the month ends.</p>
        <div class="cd" aria-label="Time left">
          <div><b id="cdD">00</b><span>Days</span></div>
          <div><b id="cdH">00</b><span>Hours</span></div>
          <div><b id="cdM">00</b><span>Mins</span></div>
          <div><b id="cdS">00</b><span>Secs</span></div>
        </div>
        <div class="fs-buy"><strong>${priceHTML(f)}</strong><button class="btn" data-buy="${f.id}">Buy Now</button><button class="btn btn-ghost" data-add="${f.id}">Add to Cart</button></div>
      </div>
      <div class="sp-img">${f.video ? `<video muted loop playsinline preload="metadata" poster="${f.img}"><source src="${f.video}" type="video/mp4"></video>` : `<img src="${f.img}" alt="${f.name}">`}</div>
    </div>`;
  const pad = (n) => String(n).padStart(2, '0');
  let lastS = -1;
  const tick = () => {
    const now = new Date();
    const end = endAt || new Date(now.getFullYear(), now.getMonth() + 1, 1); // admin ki di hui tareekh, warna mahine ka aakhir
    let s = Math.max(0, Math.floor((end - now) / 1000));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    $('#cdD').textContent = pad(d); $('#cdH').textContent = pad(h);
    $('#cdM').textContent = pad(m); $('#cdS').textContent = pad(s);
    if (s !== lastS) { lastS = s; gsap.fromTo('#cdS', { y: -8, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.35 }); }
  };
  tick(); setInterval(tick, 1000);
  gsap.from('.sp-text > *', { opacity: 0, y: 50, stagger: 0.12, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: box, start: 'top 75%' } });
  gsap.from('.sp-img', { opacity: 0, scale: 0.85, rotate: -6, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: box, start: 'top 75%' } });
}

const QUIZ = [
  { q: 'What is your mood today?', o: [['Happy and playful', 'fruity'], ['Calm and cozy', 'creamy'], ['I need a treat', 'chocolate'], ['Ready for adventure', 'fruity']] },
  { q: 'Pick your perfect moment', o: [['A hot day at the beach', 'fruity'], ['Movie night at home', 'chocolate'], ['A birthday party', 'creamy'], ['A rainy evening', 'chocolate']] },
  { q: 'How do you like your sweetness?', o: [['Fresh and fruity', 'fruity'], ['Rich and intense', 'chocolate'], ['Smooth and simple', 'creamy'], ['Extra sweet, please', 'creamy']] }
];
const QUIZ_PICKS = {
  chocolate: ['choco-crunch', 'dark-swirl', 'choco-splash'],
  fruity: ['strawberry-blast', 'cherry-swirl', 'berry-splash', 'berry-triple'],
  creamy: ['vanilla-classic', 'oreo-dream', 'cookie-crunch', 'banana-split']
};

function initQuiz() {
  const card = $('#quizCard');
  if (!card) return;
  let step = 0; const answers = [];

  const swap = (html, after) => {
    gsap.to(card.children, {
      opacity: 0, y: -20, duration: 0.25, onComplete: () => {
        card.innerHTML = html;
        gsap.from(card.children, { opacity: 0, y: 30, duration: 0.5, stagger: 0.08, ease: 'power3.out' });
        if (after) after();
      }
    });
  };

  const question = () => {
    const Q = QUIZ[step];
    return `<div class="qz-dots">${QUIZ.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <p class="eyebrow">Question ${step + 1} of ${QUIZ.length}</p>
      <h3>${Q.q}</h3>
      <div class="qz-opts">${Q.o.map((o, i) => `<button class="qz-opt" data-i="${i}">${o[0]}</button>`).join('')}</div>`;
  };

  const result = () => {
    const count = {}; let sum = 0;
    answers.forEach((a) => { count[a.cat] = (count[a.cat] || 0) + 1; sum += a.i; });
    let best = answers[0].cat;
    Object.keys(count).forEach((c) => { if (count[c] > count[best]) best = c; });
    let list = QUIZ_PICKS[best].map(getItem).filter(x => x && !x.soldOut);
    if (!list.length) list = FLAVORS.filter(x => x.cat === best && !x.soldOut);
    if (!list.length) list = FLAVORS.filter(x => !x.soldOut);
    const f = list[sum % list.length] || FLAVORS[0];
    return `<p class="eyebrow">Your match</p>
      <div class="qz-res">
        <img src="${f.img}" alt="${f.name}">
        <div>
          <h3>${f.name}</h3>
          <p>${f.desc}</p>
          <strong class="qz-price">${priceHTML(f)}</strong>
          <div class="qz-btns"><button class="btn" data-buy="${f.id}">Buy Now</button><button class="btn btn-ghost-dark" data-add="${f.id}">Add to Cart</button></div>
          <button class="qz-again" id="qzAgain">Retake the quiz</button>
        </div>
      </div>`;
  };

  card.innerHTML = `<div class="qz-start"><p class="eyebrow">Flavor Finder</p><h3>Not sure what to pick?</h3><p>Answer 3 quick questions and we will find your perfect scoop.</p><button class="btn" id="qzGo">Start the quiz</button></div>`;

  card.addEventListener('click', (e) => {
    if (e.target.closest('#qzGo')) { step = 0; answers.length = 0; swap(question()); return; }
    if (e.target.closest('#qzAgain')) { step = 0; answers.length = 0; swap(question()); return; }
    const opt = e.target.closest('.qz-opt');
    if (!opt) return;
    const i = parseInt(opt.dataset.i, 10);
    answers.push({ i, cat: QUIZ[step].o[i][1] });
    step++;
    swap(step < QUIZ.length ? question() : result());
  });
}

function initReviews() {
  const track = $('#rvTrack');
  if (!track) return;
  track.innerHTML = REVIEWS.map(r => `
    <article class="rv-card">
      <div class="stars" aria-label="${r.stars} out of 5 stars">${'&#9733;'.repeat(r.stars)}${'&#9734;'.repeat(5 - r.stars)}</div>
      <p>${r.text}</p>
      <div class="rv-who"><span>${r.name.charAt(0)}</span><div><b>${r.name}</b><small>${r.place}</small></div></div>
    </article>`).join('');
  const cards = $$('.rv-card', track);
  const dots = $('#rvDots');
  dots.innerHTML = cards.map((_, i) => `<button aria-label="Review ${i + 1}" data-i="${i}"></button>`).join('');
  let idx = 0, timer;
  const go = (i) => {
    idx = (i + cards.length) % cards.length;
    track.scrollTo({ left: cards[idx].offsetLeft - (track.clientWidth - cards[idx].offsetWidth) / 2, behavior: 'smooth' });
  };
  const mark = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let near = 0, best = 1e9;
    cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < best) { best = d; near = i; } });
    idx = near;
    $$('#rvDots button').forEach((b, i) => b.classList.toggle('on', i === near));
  };
  track.addEventListener('scroll', mark, { passive: true });
  const play = () => { clearInterval(timer); timer = setInterval(() => go(idx + 1), 4200); };
  const stop = () => clearInterval(timer);
  $('#rvNext').addEventListener('click', () => { go(idx + 1); play(); });
  $('#rvPrev').addEventListener('click', () => { go(idx - 1); play(); });
  dots.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { go(parseInt(b.dataset.i, 10)); play(); } });
  ['pointerenter', 'touchstart'].forEach(ev => track.addEventListener(ev, stop, { passive: true }));
  ['pointerleave', 'touchend'].forEach(ev => track.addEventListener(ev, play, { passive: true }));
  mark(); play();
  gsap.from(cards, { opacity: 0, y: 60, stagger: 0.1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: track, start: 'top 85%' } });
}

/* =========================================================
   7c. BUILD YOUR OWN SUNDAE  (real photo layers)
   ========================================================= */
const BDP = 'images/builder/';
const BD = {
  img: { vanilla: [640, 602], chocolate: [640, 609], strawberry: [640, 600], mango: [640, 617], blueberry: [640, 588], mint: [640, 604], cone: [480, 961], cup: [520, 447], sprinkles: [420, 235], nuts: [420, 247], oreo: [420, 263], chips: [420, 247], cherry: [260, 445] },
  maxTops: 3,
  sauceImg: {"sauce-chocolate": [640, 597], "sauce-strawberry": [640, 576], "sauce-caramel": [640, 583]},
  pieces: {"oreo": [[120, 90], [120, 109], [110, 102], [100, 97], [54, 36], [50, 51], [46, 45], [42, 37], [40, 38], [38, 39]], "nuts": [[100, 60], [92, 36], [84, 52], [80, 56], [76, 48]]},
  sizes: { 1: { name: 'Single', price: 150 }, 2: { name: 'Double', price: 280 }, 3: { name: 'Triple', price: 400 } },
  bases: { cone: { name: 'Waffle Cone', price: 60 }, cup: { name: 'Cup', price: 80 } },
  flavors: {
    vanilla: { name: 'Vanilla', color: '#f1e3b0' }, chocolate: { name: 'Chocolate', color: '#6b3b26' },
    strawberry: { name: 'Strawberry', color: '#f0728f' }, mint: { name: 'Mint Chocolate', color: '#9be0a0' },
    mango: { name: 'Mango', color: '#ffb22e' }, blueberry: { name: 'Blueberry', color: '#a68ad6' }
  },
  sauces: {
    none: { name: 'No sauce', price: 0 },
    chocolate: { name: 'Chocolate', price: 40, color: '#4a2412' },
    strawberry: { name: 'Strawberry', price: 40, color: '#e0244f' },
    caramel: { name: 'Caramel', price: 40, color: '#e39a2a' }
  },
  tops: {
    sprinkles: { name: 'Sprinkles', price: 30, kind: 'sprinkles' }, cherry: { name: 'Cherry', price: 30, kind: 'cherry' }, nuts: { name: 'Nuts', price: 30, kind: 'pieces' },
    oreo: { name: 'Oreo bits', price: 30, kind: 'pieces' }, chips: { name: 'Choco chips', price: 30, kind: 'chips' }
  },
  src: {}, sauceW: { chocolate: 0.9, strawberry: 0.9, caramel: 0.9 },
  occasions: ['Happy Birthday', 'Congratulations', 'Thank You', 'Just for You'],
  recipes: [
    { id: 'classic', name: 'Classic Sundae', emoji: '&#127848;', base: 'cup', size: 2, scoops: ['vanilla', 'chocolate'], sauce: 'chocolate', tops: ['cherry', 'nuts'] },
    { id: 'overload', name: 'Chocolate Overload', emoji: '&#127851;', base: 'cone', size: 2, scoops: ['chocolate', 'chocolate'], sauce: 'chocolate', tops: ['chips', 'oreo', 'cherry'] },
    { id: 'berry', name: 'Berry Dream', emoji: '&#127827;', base: 'cone', size: 2, scoops: ['strawberry', 'blueberry'], sauce: 'strawberry', tops: ['cherry', 'sprinkles'] }
  ]
};

const bdSrc = (key, def) => BD.src[key] || def;

// Admin ne database mein jo scoops/sauces/toppings/prices rakhe hain unhein builder mein lagana
function applyBuilderOptions(rows) {
  if (!Array.isArray(rows) || !rows.length) return;
  const of = (t) => rows.filter(r => r.type === t);
  const key = (r) => r.id.slice(r.id.indexOf('-') + 1);
  const bases = {}, sizes = {}, flavors = {}, sauces = { none: { name: 'No sauce', price: 0 } }, tops = {};
  of('base').forEach(r => { const k = key(r); bases[k] = { name: r.name, price: r.price, off: !r.in_stock }; });
  of('size').forEach(r => { sizes[key(r)] = { name: r.name, price: r.price }; });
  of('scoop').forEach(r => {
    const k = key(r), c = r.config || {};
    flavors[k] = { name: r.name, color: c.color || '#dddddd', extra: r.price, off: !r.in_stock };
    BD.img[k] = c.ratio || BD.img[k] || [640, 600]; if (r.image_url) BD.src[k] = r.image_url;
  });
  of('sauce').forEach(r => {
    const k = key(r), c = r.config || {};
    sauces[k] = { name: r.name, price: r.price, color: c.color, off: !r.in_stock };
    BD.sauceImg['sauce-' + k] = c.ratio || BD.sauceImg['sauce-' + k] || [640, 580]; BD.sauceW[k] = c.width || 0.9;
    if (r.image_url) BD.src['sauce-' + k] = r.image_url;
  });
  of('topping').forEach(r => {
    const k = key(r), c = r.config || {};
    tops[k] = { name: r.name, price: r.price, off: !r.in_stock, kind: c.kind || 'pieces', color: c.color, count: c.count, frac: c.frac, ratio: c.ratio, image: r.image_url || '' };
    if (c.ratio) BD.img[k] = c.ratio;
    if (r.image_url) BD.src['top-' + k] = r.image_url;
  });
  if (Object.keys(bases).length) BD.bases = bases;
  if (Object.keys(sizes).length) BD.sizes = sizes;
  if (Object.keys(flavors).length) BD.flavors = flavors;
  if (Object.keys(sauces).length > 1) BD.sauces = sauces;
  if (Object.keys(tops).length) BD.tops = tops;
  of('base').forEach(r => { const k = key(r); if (r.image_url) BD.src[k] = r.image_url; if ((r.config || {}).ratio) BD.img[k] = r.config.ratio; });
}

const rng = (seed) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const BW = 480, BH = 700, BCX = 240, BBASE = 690;

function sauceCap(cx, cy, r) {
  const x1 = cx - r * 0.94, x2 = cx + r * 0.94, y = cy - r * 0.30, w = (x2 - x1) / 6;
  let d = `M${x1} ${y}A${r} ${r} 0 0 1 ${x2} ${y}`, x = x2;
  for (let k = 0; k < 6; k++) { const nx = x - w; d += `Q${(x + nx) / 2} ${y + (k % 2 ? r * 0.28 : r * 0.7)} ${nx} ${y}`; x = nx; }
  return d + 'Z';
}

// Layers ka hisab: har cheez kahan lagni hai (world coordinates, px)
function bdLayers(st) {
  const M = BD.img, layers = [];
  const baseKey = BD.bases[st.base] ? st.base : 'cone';
  const isCone = baseKey === 'cone';
  const bw = isCone ? 170 : 250, bh = bw * M[baseKey][1] / M[baseKey][0];
  const btop = BBASE - bh, rimY = btop + bh * (isCone ? 0.13 : 0.17);
  const bx = BCX - bw / 2;
  layers.push({ type: 'img', id: 'base', src: bdSrc(baseKey, `${BDP}${baseKey}.webp`), x: bx, y: btop, w: bw, h: bh, z: 1 });
  if (!isCone) layers.push({ type: 'img', id: 'basefront', src: bdSrc(baseKey, `${BDP}cup.webp`), x: bx, y: btop, w: bw, h: bh, z: 11, clipTop: bh * 0.17 });

  const widths = [236, 218, 200], jit = [0, 7, -6];
  let prev = null, top = null;
  st.scoops.filter(f => BD.flavors[f] && M[f]).forEach((f, i) => {
    const w = widths[i], h = w * M[f][1] / M[f][0];
    const cy = i === 0 ? rimY - h * (isCone ? 0.27 : 0.22) : prev.cy - 0.66 * (prev.h + h) / 2;
    layers.push({ type: 'img', id: 'scoop-' + i, src: bdSrc(f, `${BDP}${f}.webp`), x: BCX + jit[i] - w / 2, y: cy - h / 2, w, h, z: 10 + 2 * i });
    prev = { cy, h }; top = { cx: BCX + jit[i], cy, w, h };
  });

  if (top) {
    const R = top.w / 2, scoopTop = top.cy - top.h / 2;
    if (st.sauce !== 'none' && BD.sauceImg['sauce-' + st.sauce]) {
      const key = 'sauce-' + st.sauce, sw = BD.sauceW[st.sauce] || 0.9;
      const w = top.w * sw, h = w * BD.sauceImg[key][1] / BD.sauceImg[key][0];
      layers.push({ type: 'img', id: 'sauce', src: bdSrc(key, `${BDP}${key}.webp`), x: top.cx - w / 2, y: scoopTop - h * 0.04, w, h, z: 30 });
    }
    // Toppings: chhote chhote tukde scoop par bikhre hue
    const spots = (n, rnd) => {
      const pts = [];
      while (pts.length < n) {
        const a = (rnd() < 0.85 ? 195 + rnd() * 150 : rnd() * 360) * Math.PI / 180, rr = R * 0.86 * Math.sqrt(rnd());
        pts.push([top.cx + rr * Math.cos(a), top.cy - top.h * 0.02 + rr * Math.sin(a) * 0.95]);
      }
      return pts;
    };
    const spec = { oreo: [13, 0.11], nuts: [26, 0.13] };
    st.tops.forEach((k) => {
      const T = BD.tops[k];
      if (!T || T.kind === 'cherry') return;
      const rnd = rng(k.length * 131 + k.charCodeAt(0) * 7), items = [];
      if (T.kind === 'piece' && (T.image || BD.src['top-' + k]) && (T.ratio || BD.img[k])) {
        const rt = T.ratio || BD.img[k], fr = T.frac || 0.1;
        spots(T.count || 22, rnd).forEach((p) => {
          const pw = top.w * fr * (0.8 + rnd() * 0.4), ph = pw * rt[1] / rt[0];
          items.push({ kind: 'img', src: BD.src['top-' + k] || T.image, x: p[0] - pw / 2, y: p[1] - ph / 2, w: pw, h: ph, rot: Math.round(rnd() * 360), flip: rnd() < 0.5 });
        });
      } else if (T.kind === 'strands' || T.kind === 'dots') {
        const c = T.color || '#ff5c8a';
        spots(T.kind === 'dots' ? 50 : 70, rnd).forEach((p, i) => items.push({ kind: T.kind === 'dots' ? 'dot' : 'spr', x: p[0], y: p[1], len: top.w * 0.052, th: top.w * 0.015, s: top.w * (0.022 + rnd() * 0.012), rot: Math.round(rnd() * 180), color: c, shade: i % 3 === 0 }));
      } else if (T.kind === 'sprinkles') {
        const cols = ['#ff5c8a', '#ffd166', '#7fe0c3', '#ffffff', '#9b8cff', '#ff9f43', '#4dabf7'];
        spots(70, rnd).forEach((p, i) => items.push({ kind: 'spr', x: p[0], y: p[1], len: top.w * 0.052, th: top.w * 0.015, rot: Math.round(rnd() * 180), color: cols[i % cols.length] }));
      } else if (T.kind === 'chips') {
        spots(32, rnd).forEach((p) => items.push({ kind: 'chip', x: p[0], y: p[1], s: top.w * (0.045 + rnd() * 0.025), rot: Math.round(rnd() * 360) }));
      } else if (T.kind === 'pieces' && BD.pieces[k]) {
        const [count, frac] = spec[k] || [16, 0.12], list = BD.pieces[k], f = frac * top.w / 64;
        spots(count, rnd).forEach((p, i) => {
          const idx = k === 'oreo' ? (i < 3 ? i : 4 + (i % (list.length - 4))) : i % list.length;
          const pw = list[idx][0] * f, ph = list[idx][1] * f;
          items.push({ kind: 'img', src: `${BDP}pieces/${k}-${idx + 1}.webp`, x: p[0] - pw / 2, y: p[1] - ph / 2, w: pw, h: ph, rot: Math.round(rnd() * 360), flip: rnd() < 0.5 });
        });
      }
      if (items.length) layers.push({ type: 'group', id: 'top-' + k, z: 40, items });
    });
    st.tops.filter(k => BD.tops[k] && BD.tops[k].kind === 'cherry').forEach((k) => {
      const rt = BD.tops[k].ratio || M[k] || M.cherry, w = top.w * 0.27, h = w * rt[1] / rt[0];
      layers.push({ type: 'img', id: 'top-' + k, src: bdSrc('top-' + k, `${BDP}cherry.webp`), x: top.cx - w / 2 + 4, y: scoopTop - h + h * 0.22, w, h, z: 50 });
    });
  }
  let minY = BBASE;
  layers.forEach(l => { if (l.type === 'img') minY = Math.min(minY, l.y); });
  const scale = Math.min(1, (BBASE - 14) / (BBASE - minY));
  return { layers, scale };
}

function layersHTML(L) {
  return L.layers.map((l) => {
    if (l.type === 'img') {
      const clip = l.clipTop ? `clip-path:inset(${l.clipTop.toFixed(1)}px 0 0 0);` : '';
      return `<div class="bd-layer" data-layer="${l.id}" style="left:${l.x.toFixed(1)}px;top:${l.y.toFixed(1)}px;width:${l.w.toFixed(1)}px;height:${l.h.toFixed(1)}px;z-index:${l.z}"><img src="${l.src}" alt="" draggable="false" style="${clip}"></div>`;
    }
    if (l.type === 'svg') return `<div class="bd-layer bd-full" data-layer="${l.id}" style="z-index:${l.z}">${l.html}</div>`;
    return `<div class="bd-layer bd-full" data-layer="${l.id}" style="z-index:${l.z}">${l.items.map((it) => {
      if (it.kind === 'img') return `<img src="${it.src}" alt="" draggable="false" style="position:absolute;left:${it.x.toFixed(1)}px;top:${it.y.toFixed(1)}px;width:${it.w.toFixed(1)}px;height:${it.h.toFixed(1)}px;transform:rotate(${it.rot}deg)${it.flip ? ' scaleX(-1)' : ''};filter:drop-shadow(0 1.5px 1.5px rgba(0,0,0,.45))">`;
      if (it.kind === 'spr') return `<i class="bd-spr" style="left:${(it.x - it.th / 2).toFixed(1)}px;top:${(it.y - it.len / 2).toFixed(1)}px;width:${it.th.toFixed(1)}px;height:${it.len.toFixed(1)}px;background:${it.color};transform:rotate(${it.rot}deg)${it.shade ? ';filter:brightness(.82)' : ''}"></i>`;
      if (it.kind === 'dot') return `<i class="bd-dot" style="left:${(it.x - it.s / 2).toFixed(1)}px;top:${(it.y - it.s / 2).toFixed(1)}px;width:${it.s.toFixed(1)}px;height:${it.s.toFixed(1)}px;background:${it.color}${it.shade ? ';filter:brightness(.82)' : ''}"></i>`;
      return `<i class="bd-chip" style="left:${(it.x - it.s / 2).toFixed(1)}px;top:${(it.y - it.s / 2).toFixed(1)}px;width:${it.s.toFixed(1)}px;height:${(it.s * 1.1).toFixed(1)}px;transform:rotate(${it.rot}deg)"></i>`;
    }).join('')}</div>`;
  }).join('');
}

function confetti(x, y) {
  const cols = ['#ff5c8a', '#7fe0c3', '#ffd166', '#fff3e6', '#9b8cff'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = cols[i % cols.length];
    document.body.appendChild(p);
    gsap.to(p, { x: rand(-200, 200), y: rand(-240, 140), rotate: rand(-360, 360), opacity: 0, duration: rand(0.9, 1.6), ease: 'power2.out', onComplete: () => p.remove() });
  }
}

function initBuilder() {
  const STEPS = ['Base', 'Scoops', 'Sauce', 'Toppings', 'Finish'];
  const DKEY = 'scoopia-designs';
  const st = { base: 'cone', size: 1, scoops: [], sauce: 'none', tops: [], name: '', gift: false, occasion: BD.occasions[0], msg: '' };
  let step = 0, slot = 0;

  const stage = $('#bdStage'), fit = $('#bdFit'), world = $('#bdWorld'), panel = $('#bdBody');
  Object.keys(BD.img).forEach(k => { const im = new Image(); im.src = bdSrc(k, bdSrc('top-' + k, `${BDP}${k}.webp`)); }); // pehle se load

  const total = () => (BD.bases[st.base] ? BD.bases[st.base].price : 0) + (BD.sizes[st.size] ? BD.sizes[st.size].price : 0)
    + st.scoops.reduce((s, k) => s + ((BD.flavors[k] && BD.flavors[k].extra) || 0), 0)
    + (BD.sauces[st.sauce] ? BD.sauces[st.sauce].price : 0) + st.tops.reduce((s, k) => s + ((BD.tops[k] && BD.tops[k].price) || 0), 0);
  const topThumb = (k, v) => (v.kind === 'strands' || v.kind === 'dots') ? `<i class="dot big" style="background:${v.color || '#ff5c8a'}"></i>` : `<img src="${bdSrc('top-' + k, `${BDP}${k}.webp`)}" alt="${v.name}">`;
  const title = () => (st.name.trim() || 'My Creation');
  const describe = () => {
    const parts = [`${BD.sizes[st.size].name}: ${st.scoops.map(k => (BD.flavors[k] || {}).name || k).join(' + ')} in ${(BD.bases[st.base] || {}).name || st.base}`];
    if (st.sauce !== 'none') parts.push(`${BD.sauces[st.sauce].name} sauce`);
    if (st.tops.length) parts.push(st.tops.map(k => BD.tops[k].name).join(', '));
    if (st.gift) parts.push(`Gift card: ${st.occasion}${st.msg.trim() ? ' - ' + st.msg.trim() : ''}`);
    return parts.join(' | ');
  };

  // Preview ko stage ki chaudai ke hisaab se fit karna
  const fitStage = () => {
    const card = stage.parentElement, cs = getComputedStyle(card);
    const avail = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const maxH = window.innerWidth <= 860 ? Math.max(190, window.innerHeight * 0.29) : Infinity; // mobile par preview chhota, taake neeche ke options saath dikhein
    const k = Math.min(1, avail / BW, maxH / BH);
    fit.style.transform = `scale(${k})`;
    stage.style.width = (BW * k) + 'px';
    stage.style.height = (BH * k) + 'px';
  };
  window.addEventListener('resize', fitStage);

  /* ---------- Preview ---------- */
  const renderPreview = (last) => {
    const L = bdLayers(st);
    world.innerHTML = layersHTML(L);
    world.style.transform = `scale(${L.scale})`;
    $('#bdHint').style.display = st.scoops.length ? 'none' : 'block';
    $('#bdName').textContent = title();
    $('#bdTotal').textContent = money(total());
    if (last) {
      const el = world.querySelector(`[data-layer="${last}"]`);
      if (!el) return;
      if (last.startsWith('scoop')) gsap.from(el, { y: -460, opacity: 0, duration: 0.95, ease: 'bounce.out' });
      else if (last === 'base') gsap.from(el, { y: 60, opacity: 0, duration: 0.6, ease: 'power3.out' });
      else if (last === 'sauce') gsap.from(el, { y: -30, opacity: 0, duration: 0.7, ease: 'power2.out' });
      else gsap.from(el, { y: -120, opacity: 0, duration: 0.8, ease: 'bounce.out' });
    }
  };

  /* ---------- Panel (wizard steps) ---------- */
  const saved = () => { try { return JSON.parse(localStorage.getItem(DKEY)) || []; } catch (e) { return []; } };
  const putSaved = (a) => { try { localStorage.setItem(DKEY, JSON.stringify(a)); } catch (e) {} };

  const stepHTML = () => {
    if (step === 0) return `<h3>Choose your base</h3><div class="bd-cards two">
      ${Object.entries(BD.bases).map(([k, v]) => `<button class="bd-card${st.base === k ? ' on' : ''}"${v.off ? ' disabled' : ''} data-act="base" data-val="${k}"><img src="${bdSrc(k, `${BDP}${k}.webp`)}" alt="${v.name}"><b>${v.name}</b><small>${money(v.price)}</small></button>`).join('')}</div>`;
    if (step === 1) return `<h3>Pick your size</h3><div class="bd-sizes">
      ${Object.entries(BD.sizes).map(([k, v]) => `<button class="bd-size${st.size === +k ? ' on' : ''}" data-act="size" data-val="${k}"><b>${v.name}</b><span>${k} scoop${k > 1 ? 's' : ''}</span><small>${money(v.price)}</small></button>`).join('')}</div>
      <h3 class="sub">Choose the flavors</h3>
      <div class="bd-slots">${Array.from({ length: st.size }, (_, i) => `<button class="slot${slot === i ? ' on' : ''}" data-act="slot" data-val="${i}">Scoop ${i + 1}<small>${st.scoops[i] && BD.flavors[st.scoops[i]] ? BD.flavors[st.scoops[i]].name : 'Pick one'}</small></button>`).join('')}</div>
      <div class="fl-grid">${Object.entries(BD.flavors).map(([k, v]) => `<button class="fl${st.scoops[slot] === k ? ' on' : ''}"${v.off ? ' disabled' : ''} data-act="flavor" data-val="${k}"><img src="${bdSrc(k, `${BDP}${k}.webp`)}" alt="${v.name}"><span>${v.name}${v.off ? ' (sold out)' : (v.extra ? ` +${money(v.extra)}` : '')}</span></button>`).join('')}</div>`;
    if (step === 2) return `<h3>Add a sauce</h3><div class="chips">
      ${Object.entries(BD.sauces).map(([k, v]) => `<button class="chip${st.sauce === k ? ' on' : ''}"${v.off ? ' disabled' : ''} data-act="sauce" data-val="${k}">${v.color ? `<i class="dot" style="background:${v.color}"></i>` : ''}${v.name}${v.off ? ' <small>(sold out)</small>' : (v.price ? ` <small>${money(v.price)}</small>` : '')}</button>`).join('')}</div>`;
    if (step === 3) return `<h3>Top it off <em class="cnt">${st.tops.length}/${BD.maxTops}</em></h3><div class="bd-cards five">
      ${Object.entries(BD.tops).map(([k, v]) => `<button class="bd-card small${st.tops.includes(k) ? ' on' : ''}"${v.off ? ' disabled' : ''} data-act="top" data-val="${k}">${topThumb(k, v)}<b>${v.name}</b><small>${v.off ? 'Sold out' : money(v.price)}</small></button>`).join('')}</div>`;
    const list = saved();
    return `<h3>Name it and finish</h3>
      <input class="bd-input" id="bdNameIn" type="text" maxlength="28" placeholder="Name your creation (e.g. Hasan's Special)" value="${st.name.replace(/"/g, '&quot;')}">
      <label class="bd-check"><input type="checkbox" id="bdGift" ${st.gift ? 'checked' : ''}> Add a gift card message</label>
      ${st.gift ? `<div class="chips" style="margin:.6rem 0">${BD.occasions.map(o => `<button class="chip${st.occasion === o ? ' on' : ''}" data-act="occ" data-val="${o}">${o}</button>`).join('')}</div>
        <textarea class="bd-input" id="bdMsg" rows="2" maxlength="80" placeholder="Write a short message (optional)">${st.msg}</textarea>` : ''}
      <div class="bd-summary"><b>${title()}</b><p>${st.scoops.length === st.size ? describe() : 'Choose all your scoops first.'}</p><strong>${money(total())}</strong></div>
      <div class="bd-actions"><button class="btn btn-ghost-dark" id="bdAdd">Add to Cart</button><button class="btn" id="bdBuy">Buy Now</button></div>
      <div class="bd-mini"><button class="link-btn" data-act="save">Save this design</button><button class="link-btn" data-act="reset">Start over</button></div>
      ${list.length ? `<div class="bd-saved"><small>Your saved designs</small><div class="chips">${list.map((d, i) => `<span class="chip saved"><button data-act="load" data-val="${i}">${d.name}</button><button class="x" data-act="del" data-val="${i}" aria-label="Delete">&times;</button></span>`).join('')}</div></div>` : ''}`;
  };

  const renderPanel = () => {
    $('#bdBar').style.width = ((step + 1) / STEPS.length * 100) + '%';
    $('#bdTabs').innerHTML = STEPS.map((s, i) => `<button class="${i === step ? 'on' : ''}${i < step ? ' done' : ''}" data-act="goto" data-val="${i}"><b>${i + 1}</b>${s}</button>`).join('');
    panel.innerHTML = stepHTML();
    $('#bdBack').style.visibility = step === 0 ? 'hidden' : 'visible';
    $('#bdNext').style.display = step === STEPS.length - 1 ? 'none' : '';
    const on = $('#bdTabs .on'); if (on) $('#bdTabs').scrollLeft = on.offsetLeft - 16;
  };

  const render = (last, anim = false) => {
    renderPreview(last);
    renderPanel();
    if (anim) gsap.from('#bdBody > *', { opacity: 0, y: 24, duration: 0.45, stagger: 0.05, ease: 'power2.out' });
  };

  const needScoops = () => {
    if (st.scoops.length === st.size) return false;
    slot = st.scoops.length; step = 1;
    toast(`Pick a flavor for scoop ${slot + 1}`);
    render(null, true);
    return true;
  };
  const go = (n) => { if (n > 1 && needScoops()) return; step = Math.max(0, Math.min(STEPS.length - 1, n)); render(null, true); };

  /* ---------- Recipes, surprise, cart ---------- */
  const apply = (r) => {
    st.base = r.base; st.size = r.size; st.scoops = [...r.scoops]; st.sauce = r.sauce; st.tops = [...r.tops];
    if (r.name) st.name = r.name;
    slot = 0; step = 4; render('scoop-' + (st.scoops.length - 1), true);
    toast(`${r.name || 'Your design'} is ready`);
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const surprise = () => {
    const keys = Object.keys(BD.flavors), tk = Object.keys(BD.tops);
    const size = 1 + Math.floor(Math.random() * 3);
    const tops = tk.sort(() => Math.random() - 0.5).slice(0, Math.floor(Math.random() * 4));
    apply({ base: pick(['cone', 'cup']), size, scoops: Array.from({ length: size }, () => pick(keys)), sauce: pick(Object.keys(BD.sauces)), tops, name: 'Surprise Creation' });
  };
  const addToCart = (btn) => {
    if (needScoops()) return false;
    const top = st.scoops[st.scoops.length - 1];
    const it = { id: 'custom-' + Date.now().toString(36), custom: true, name: title(), desc: describe(), price: total(), img: `${BDP}${top}.webp`, design: JSON.parse(JSON.stringify(st)) };
    Custom.map[it.id] = it; Custom.save();
    Cart.add(it.id);
    toast('Added to your cart');
    gsap.fromTo('#cartBtn', { scale: 1.3 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.4)' });
    if (btn) { const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2); }
    return true;
  };

  /* ---------- Events ---------- */
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act, v = b.dataset.val;
    let last = null;
    if (a === 'base') { st.base = v; last = 'base'; }
    if (a === 'size') { st.size = +v; st.scoops = st.scoops.slice(0, st.size); slot = Math.min(slot, st.size - 1); }
    if (a === 'slot') slot = +v;
    if (a === 'flavor') {
      if (slot > st.scoops.length) slot = st.scoops.length;
      st.scoops[slot] = v; last = 'scoop-' + slot;
      if (slot < st.size - 1) slot++;
    }
    if (a === 'sauce') { st.sauce = v; last = v === 'none' ? null : 'sauce'; }
    if (a === 'top') {
      if (st.tops.includes(v)) st.tops = st.tops.filter(x => x !== v);
      else if (st.tops.length >= BD.maxTops) return toast(`Maximum ${BD.maxTops} toppings`);
      else { st.tops.push(v); last = 'top-' + v; }
    }
    if (a === 'occ') st.occasion = v;
    if (a === 'goto') return go(+v);
    if (a === 'reset') { Object.assign(st, { base: 'cone', size: 1, scoops: [], sauce: 'none', tops: [], name: '', gift: false, msg: '' }); slot = 0; step = 0; }
    if (a === 'save') {
      if (needScoops()) return;
      const list = saved(); list.unshift({ name: title(), st: JSON.parse(JSON.stringify(st)) });
      putSaved(list.slice(0, 6)); toast('Design saved');
    }
    if (a === 'load') {
      const d = saved()[+v];
      const ok = d && BD.bases[d.st.base] && d.st.scoops.every(k => BD.flavors[k]) && (d.st.sauce === 'none' || BD.sauces[d.st.sauce]) && d.st.tops.every(k => BD.tops[k]);
      if (!ok) return toast('This design uses an option that is not available anymore');
      Object.assign(st, d.st); slot = 0; step = 4; render('scoop-0', true); return;
    }
    if (a === 'del') { const list = saved(); list.splice(+v, 1); putSaved(list); }
    render(last, a === 'base' || a === 'reset');
  });
  panel.addEventListener('input', (e) => {
    if (e.target.id === 'bdNameIn') { st.name = e.target.value; $('#bdName').textContent = title(); }
    if (e.target.id === 'bdMsg') st.msg = e.target.value;
  });
  panel.addEventListener('change', (e) => { if (e.target.id === 'bdGift') { st.gift = e.target.checked; renderPanel(); } });
  panel.addEventListener('click', (e) => {
    if (e.target.id === 'bdAdd') addToCart(e.target);
    if (e.target.id === 'bdBuy') { if (addToCart(e.target)) openCheckout(true); }
  });
  $('#bdTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-act="goto"]'); if (b) go(+b.dataset.val); });
  $('#bdBack').addEventListener('click', () => go(step - 1));
  $('#bdNext').addEventListener('click', () => go(step + 1));
  $('#bdSurprise').addEventListener('click', surprise);
  $('#bdRecipes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (b) apply(BD.recipes.find(r => r.id === b.dataset.r));
  });
  $('#bdRecipes').innerHTML = BD.recipes.filter(r => BD.bases[r.base] && !BD.bases[r.base].off && r.scoops.every(k => BD.flavors[k] && !BD.flavors[k].off) && BD.sauces[r.sauce] && r.tops.every(k => BD.tops[k] && !BD.tops[k].off)).map(r => `<button class="rec" data-r="${r.id}"><span>${r.emoji}</span>${r.name}</button>`).join('');

  fitStage(); render();
  gsap.from('.bd-top > *', { opacity: 0, y: 30, stagger: 0.1, duration: 0.7, ease: 'power3.out' });
}


/* =========================================================
   8. Start
   ========================================================= */
/* =========================================================
   9. Database se flavors/settings (Supabase), order ka tasveer wala page
   ========================================================= */
const deepMerge = (a, b) => { Object.keys(b || {}).forEach(k => { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]); else a[k] = b[k]; }); return a; };

async function loadRemoteData() {
  if (!sbReady()) return;
  try {
    const needBuilder = ['build', 'order', 'thanks', 'track'].includes(page);
    const [rows, settings, bopts] = await Promise.all([
      SB.get('flavors?select=*&order=sort_order.asc,created_at.asc'),
      SB.get('settings?select=key,value').catch(() => []),
      needBuilder ? SB.get('builder_options?select=*&order=sort_order.asc,created_at.asc').catch(() => []) : Promise.resolve([])
    ]);
    if (Array.isArray(rows) && rows.length) {
      FLAVORS.splice(0, FLAVORS.length, ...rows.map(r => ({
        id: r.id, name: r.name, desc: r.description || '', price: r.price, cat: r.category || 'creamy',
        tag: r.tag || undefined, img: r.image_url || 'images/poster-1.jpg', video: r.video_url || undefined,
        color: r.color || '#5a0f2c', soldOut: r.in_stock === false, disc: r.discount_percent || 0
      })));
    }
    (settings || []).forEach(s => {
      if (!s || !s.value) return;
      if (s.key === 'special') { if (s.value.flavor_id) SITE.special = s.value.flavor_id; SITE.specialEnds = s.value.ends_at || null; }
      if (['offers', 'delivery', 'payment'].includes(s.key)) deepMerge(SITE.cfg[s.key], s.value);
    });
    applyBuilderOptions(bopts);
  } catch (e) { /* database na mile to data.js ke purane flavors dikhte rahenge */ }
}

// Upar ki offer wali patti (admin se on/off)
function applyOfferBar() {
  const o = SITE.cfg.offers || {}, parts = [];
  if (!o.bar_on) return;
  if (o.bar_text) parts.push(SB.esc(o.bar_text));
  if (o.free_delivery && o.free_delivery.on) parts.push(o.free_delivery.min > 0 ? `Free delivery over ${money(o.free_delivery.min)}` : 'Free delivery on all orders');
  if (o.sitewide && o.sitewide.on && o.sitewide.percent > 0) parts.push(SB.esc(o.sitewide.label || `${o.sitewide.percent}% off everything`));
  if (!parts.length) return;
  const bar = document.createElement('div');
  bar.className = 'offerbar';
  bar.innerHTML = parts.map(p => `<span>${p}</span>`).join('<i>&bull;</i>');
  document.body.prepend(bar);
  document.body.classList.add('has-bar');
}

function miniSundae(el, st) {
  const L = bdLayers(st), k = 0.5;
  el.style.width = (BW * k) + 'px'; el.style.height = (BH * k) + 'px';
  el.innerHTML = `<div class="bd-fit" style="transform:scale(${k})"><div class="bd-shadow"></div><div class="bd-world" style="transform:scale(${L.scale});transform-origin:${BCX}px ${BBASE}px">${layersHTML(L)}</div></div>`;
}

async function initOrderView() {
  const box = $('#orderView');
  const id = new URLSearchParams(location.search).get('id');
  const msg = (t) => { box.innerHTML = `<p class="ov-msg">${t}</p>`; };
  if (!id || !sbReady()) return msg('Order not found.');
  let o = null;
  try { o = await SB.rpc('get_order_summary', { p_id: id }); } catch (e) {}
  if (!o) return msg('We could not find this order.');
  const items = Array.isArray(o.items) ? o.items : [];
  const E = SB.esc;
  box.innerHTML = `<div class="ov-head"><p class="eyebrow">Order ${o.order_no ? E(orderCode(o.order_no)) : '#' + E(String(o.id).slice(0, 8).toUpperCase())}</p><h2>${E(o.customer_name)}</h2>
    <p>${E(new Date(o.created_at).toLocaleString())} &bull; Total <b>${money(o.total)}</b></p>${o.note ? `<p class="ov-note">Note: ${E(o.note)}</p>` : ''}</div>
    <div class="ov-grid">${items.map((it, i) => {
      const f = FLAVORS.find(x => x.id === it.id);
      const pic = it.design ? `<div class="ov-stage" id="ovs${i}"></div>` : (f ? `<img class="ov-img" src="${E(f.img)}" alt="${E(it.name)}">` : '');
      return `<article class="ov-card">${pic}<h3>${E(it.name)} <span>&times; ${E(it.qty)}</span></h3>${it.desc ? `<p>${E(it.desc)}</p>` : ''}<strong>${money((it.price || 0) * (it.qty || 1))}</strong></article>`;
    }).join('')}</div>`;
  items.forEach((it, i) => { if (it.design) { try { miniSundae($('#ovs' + i), it.design); } catch (e) {} } });
}

const STATUS_STEPS = [['new', 'Order placed'], ['confirmed', 'Confirmed'], ['preparing', 'Preparing'], ['on_the_way', 'On the way'], ['delivered', 'Delivered']];

function statusHTML(o) {
  const E = SB.esc, hist = Array.isArray(o.status_history) ? o.status_history : [];
  const at = (s) => { const h = hist.filter(x => x.status === s).pop(); return h ? new Date(h.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''; };
  let line;
  if (o.status === 'cancelled') {
    line = `<div class="tk-cancel"><b>This order was cancelled.</b>${o.cancel_reason ? `<p>${E(o.cancel_reason)}</p>` : ''}<p>If you have a question, please contact us.</p></div>`;
  } else {
    const cur = STATUS_STEPS.findIndex(s => s[0] === o.status);
    line = `<ol class="tk-line">${STATUS_STEPS.map((s, i) => `<li class="${i < cur ? 'done' : ''}${i === cur ? ' now' : ''}"><span></span><b>${s[1]}</b><small>${E(at(s[0]))}</small></li>`).join('')}</ol>`;
  }
  const items = Array.isArray(o.items) ? o.items : [];
  const rows = items.map((it, i) => `<div class="tk-item">${it.design ? `<div class="tk-pic" id="tkp${i}"></div>` : ''}<div><b>${E(it.qty)} &times; ${E(it.name)}</b>${it.desc && it.custom ? `<small>${E(it.desc)}</small>` : ''}</div><span>${money((it.price || 0) * (it.qty || 1))}</span></div>`).join('');
  const sub = o.subtotal != null ? o.subtotal : o.total;
  const sums = (o.discount || o.delivery_fee ? `<div class="tk-row"><span>Subtotal</span><b>${money(sub)}</b></div>` : '')
    + (o.discount ? `<div class="tk-row save"><span>Discount${o.offer_label ? ' (' + E(o.offer_label) + ')' : ''}</span><b>-${money(o.discount)}</b></div>` : '')
    + (o.delivery_fee ? `<div class="tk-row"><span>Delivery</span><b>${money(o.delivery_fee)}</b></div>` : '')
    + `<div class="tk-row tot"><span>Total</span><b>${money(o.total)}</b></div>`;
  const method = PAY_NAMES[o.payment_method] || 'Cash on Delivery';
  let pay = `<b>${E(method)}</b>`;
  if (o.payment_method === 'cod') pay += ' &middot; pay when your order arrives';
  else pay += o.payment_status === 'paid' ? ' &middot; <span class="ok">Payment received</span>' : ` &middot; <span class="wait">Waiting for payment verification</span>${o.payment_ref ? ` (TID: ${E(o.payment_ref)})` : ''}`;
  return `<div class="tk-card"><div class="tk-top"><div><p class="eyebrow">Order</p><h2>${E(orderCode(o.order_no))}</h2></div><span class="tk-badge s-${E(o.status)}">${E((STATUS_STEPS.find(s => s[0] === o.status) || ['', o.status === 'cancelled' ? 'Cancelled' : o.status])[1])}</span></div>
    <p class="tk-meta">${E(o.customer_name)} &bull; ${E(new Date(o.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</p>
    ${line}<div class="tk-items">${rows}</div><div class="tk-sums">${sums}</div><p class="tk-pay">${pay}</p>
    ${o.note ? `<p class="tk-note">Note: ${E(o.note)}</p>` : ''}</div>`;
}
function paintOrderPics(o) {
  (Array.isArray(o.items) ? o.items : []).forEach((it, i) => { const el = $('#tkp' + i); if (it.design && el) { try { miniSundae(el, it.design); } catch (e) {} } });
}

async function initThanks() {
  const box = $('#thanksView');
  const id = new URLSearchParams(location.search).get('id');
  let o = null, timer;
  const load = async () => { try { o = await SB.rpc('get_order_summary', { p_id: id }); } catch (e) {} return o; };
  if (!id || !sbReady() || !(await load())) { box.innerHTML = '<p class="ov-msg">We could not find this order.</p>'; return; }
  const paint = () => {
    const p = SITE.cfg.payment || {}, a = p[o.payment_method] || {};
    const payBox = o.payment_method !== 'cod' && o.payment_status !== 'paid' && o.status !== 'cancelled'
      ? `<div class="th-pay"><h3>Complete your payment</h3>${o.payment_method === 'bank'
        ? `<p>Transfer <b>${money(o.total)}</b> to:<br>Bank: <b>${SB.esc(a.bank || '')}</b><br>Account title: <b>${SB.esc(a.title || '')}</b><br>Account / IBAN: <b>${SB.esc(a.account || '')}</b></p>`
        : `<p>Send <b>${money(o.total)}</b> to <b>${SB.esc(a.number || '')}</b> (${SB.esc(a.title || '')}) using ${PAY_NAMES[o.payment_method]}.</p>`}
        <p class="muted">We confirm your order as soon as we verify your payment.</p></div>` : '';
    box.innerHTML = `<div class="th-hero"><div class="th-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg></div>
      <h2>Your order has been placed!</h2><p>Thank you, ${SB.esc(o.customer_name)}. Your order number is</p>
      <div class="th-code" id="thCode">${SB.esc(orderCode(o.order_no))}</div>
      <p class="muted">Keep this number. You can use it with your phone number to track your order.</p>
      <div class="th-btns"><a class="btn" href="track.html?no=${o.order_no}">Track my order</a><a class="btn btn-ghost-dark" href="flavors.html">Order more</a></div></div>
      ${payBox}${statusHTML(o)}
      <div class="th-next"><h3>What happens next?</h3><ol><li>We check your order and confirm it.</li><li>We prepare your ice cream fresh.</li><li>We deliver it to your door.</li></ol></div>`;
    paintOrderPics(o);
  };
  paint();
  gsap.from('.th-hero > *', { opacity: 0, y: 30, stagger: 0.1, duration: 0.7, ease: 'power3.out' });
  gsap.fromTo('.th-check circle', { strokeDashoffset: 160 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.out' });
  gsap.fromTo('.th-check path', { strokeDashoffset: 50 }, { strokeDashoffset: 0, duration: 0.6, delay: 0.6, ease: 'power2.out' });
  timer = setInterval(async () => { const prev = o && o.status; if (await load() && o.status !== prev) paint(); }, 25000);
}

async function initTrack() {
  const box = $('#trackResult'), form = $('#trackForm'), qs = new URLSearchParams(location.search);
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('scoopia-customer')) || {}; } catch (e) {}
  if (qs.get('no')) form.elements.no.value = qs.get('no').replace(/\D/g, '');
  if (!form.elements.no.value) { try { const l = JSON.parse(localStorage.getItem('scoopia-last-order')); if (l && l.no) form.elements.no.value = l.no; } catch (e) {} }
  if (saved.phone) form.elements.phone.value = saved.phone;
  let timer, cur = null;
  const show = (o) => { cur = o; box.innerHTML = statusHTML(o); paintOrderPics(o); };
  const look = async (quiet) => {
    const no = parseInt(String(form.elements.no.value).replace(/\D/g, ''), 10), phone = form.elements.phone.value.trim();
    if (!no || !phone) return;
    if (!quiet) box.innerHTML = '<p class="ov-msg">Looking for your order...</p>';
    try {
      const o = await SB.rpc('track_order', { p_no: no, p_phone: phone });
      if (o) { show(o); clearInterval(timer); timer = setInterval(() => look(true), 30000); }
      else if (!quiet) box.innerHTML = '<p class="ov-msg">We could not find an order with this number and phone. Please check both and try again.</p>';
    } catch (e) { if (!quiet) box.innerHTML = '<p class="ov-msg">Something went wrong. Please try again.</p>'; }
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); look(false); });
  if (form.elements.no.value && form.elements.phone.value) look(false);
}

async function start() {
  buildChrome();
  initCart();
  initDrips();

  if (fromVeil) {
    gsap.set(veil, { autoAlpha: 1, yPercent: 0 });
    gsap.to(veil, { yPercent: -100, duration: 0.8, ease: 'power4.inOut', delay: 0.1, onComplete: () => gsap.set(veil, { autoAlpha: 0 }) });
  }
  await Promise.all([runLoader(), loadRemoteData()]);
  applyOfferBar();
  Cart.render();

  $$('.page-hero .sprinkles').forEach(sprinkles);
  if (page === 'home') initHome();
  if (page === 'flavors') initFlavorsPage();
  if (page === 'about') initAbout();
  if (page === 'contact') initContact();
  if (page === 'build') initBuilder();
  if (page === 'order') initOrderView();
  if (page === 'thanks') initThanks();
  if (page === 'track') initTrack();
  initReveals();
  if (page !== 'home') initVideos();
  window.addEventListener('load', () => ScrollTrigger.refresh());
}
start();
