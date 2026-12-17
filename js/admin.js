/* Scoopia Admin panel v2 */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = SB.esc;
  const money = (n) => 'Rs ' + Number(n || 0).toLocaleString();
  const STATUS = { new: 'New', confirmed: 'Confirmed', preparing: 'Preparing', on_the_way: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
  const NEXT = { new: ['confirmed', 'Confirm order'], confirmed: ['preparing', 'Start preparing'], preparing: ['on_the_way', 'Out for delivery'], on_the_way: ['delivered', 'Mark delivered'] };
  const PAY = { cod: 'Cash on Delivery', easypaisa: 'Easypaisa', jazzcash: 'JazzCash', bank: 'Bank transfer' };
  const state = { tab: 'orders', flavors: [], orders: [], bopts: [], filter: 'all', q: '', lastNew: null, settings: {} };
  let poll = null, tt, actx;

  /* ---------- helpers ---------- */
  const toast = (msg, err = false) => { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); };
  const fail = (e) => { if (/log in|session/i.test(e.message)) showLogin('Please log in again.'); else toast(e.message || 'Something went wrong', true); };
  const imgSrc = (u) => u || '';
  const waNumber = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '92' + d.slice(1); return d; };
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'item';
  const code = (o) => 'SC-' + (o.order_no || String(o.id).slice(0, 6).toUpperCase());
  const beep = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.connect(g); g.connect(actx.destination); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.25, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.7); o.start(); o.stop(actx.currentTime + 0.7); } catch (e) {} };
  const loadSettings = async () => { const rows = await SB.get('settings?select=key,value', true); state.settings = {}; rows.forEach(r => { state.settings[r.key] = r.value; }); return state.settings; };
  const saveSetting = (key, value) => SB.upsert('settings', { key, value, updated_at: new Date().toISOString() }, 'key');

  /* ---------- login ---------- */
  function showLogin(msg = '') { clearInterval(poll); SB.signOut(); $('#app').hidden = true; $('#login').hidden = false; $('#lMsg').textContent = msg; }
  async function showApp() {
    $('#login').hidden = true; $('#app').hidden = false;
    await go(state.tab);
    clearInterval(poll);
    poll = setInterval(async () => { if (!$('#modal').classList.contains('open')) { try { await loadOrders(true); } catch (e) {} } }, 30000);
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('#lBtn'); b.disabled = true; $('#lMsg').textContent = '';
    try {
      await SB.signIn($('#lEmail').value.trim(), $('#lPass').value);
      if ((await SB.rpc('is_admin', {}, true)) !== true) { SB.signOut(); throw new Error('This account is not allowed to manage the shop.'); }
      $('#lPass').value = ''; await showApp();
    } catch (err) { $('#lMsg').textContent = /invalid login/i.test(err.message) ? 'Wrong email or password.' : err.message; }
    finally { b.disabled = false; }
  });
  $('#logout').addEventListener('click', () => showLogin());

  /* ---------- tabs ---------- */
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
  async function go(tab) {
    state.tab = tab;
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('#view').innerHTML = '<p class="empty">Loading...</p>';
    try {
      if (tab === 'orders') await loadOrders();
      if (tab === 'flavors') await loadFlavors();
      if (tab === 'builder') await loadBuilder();
      if (tab === 'offers') await renderOffers();
      if (tab === 'settings') await renderSettings();
      if (tab === 'special') await loadSpecial();
    } catch (e) { fail(e); $('#view').innerHTML = '<p class="empty">Could not load. Check your internet and try again.</p>'; }
  }

  /* ---------- image helper: chhoti, halki (aur chahein to transparent kinare kaat kar) ---------- */
  function prepImage(file, { max = 900, trim = false } = {}) {
    return new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        let s = Math.min(1, max / Math.max(img.width, img.height));
        let c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        if (trim) {
          const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
          for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 > x0 && y1 > y0 && (x1 - x0 < c.width - 2 || y1 - y0 < c.height - 2)) {
            const c2 = document.createElement('canvas'); c2.width = x1 - x0 + 1; c2.height = y1 - y0 + 1;
            c2.getContext('2d').drawImage(c, x0, y0, c2.width, c2.height, 0, 0, c2.width, c2.height); c = c2;
          }
        }
        c.toBlob((b) => { URL.revokeObjectURL(u); b ? res({ blob: b, w: c.width, h: c.height }) : rej(new Error('Could not process the picture')); }, 'image/webp', 0.88);
      };
      img.onerror = () => rej(new Error('Could not read this picture. Try a PNG or JPG.'));
      img.src = u;
    });
  }
  const extOf = (b) => (b.type === 'image/webp' ? 'webp' : b.type === 'image/jpeg' ? 'jpg' : 'png');
  const uploadImage = async (pre, prefix) => { const path = `${prefix}-${Date.now()}.${extOf(pre.blob)}`; await SB.upload(pre.blob, path); return SB.publicUrl(path); };

  /* =============== ORDERS =============== */
  async function loadOrders(quiet = false) {
    state.orders = await SB.get('orders?select=*&order=created_at.desc&limit=200', true);
    const n = state.orders.filter(o => o.status === 'new').length;
    const nb = $('#newCount'); nb.hidden = !n; nb.textContent = n;
    document.title = n ? `(${n}) Scoopia Admin` : 'Scoopia Admin';
    if (state.lastNew !== null && n > state.lastNew) { beep(); toast('New order received!'); }
    state.lastNew = n;
    if (state.tab === 'orders') renderOrders();
  }
  function renderOrders() {
    const q = state.q.trim().toLowerCase();
    const list = state.orders.filter(o => (state.filter === 'all' || o.status === state.filter) && (!q || [code(o), o.customer_name, o.phone].join(' ').toLowerCase().includes(q)));
    const chip = (k, t) => `<button class="chip${state.filter === k ? ' on' : ''}" data-f="${k}">${t}</button>`;
    const keep = $('#orderSearch') && document.activeElement === $('#orderSearch');
    $('#view').innerHTML = `<div class="bar"><h2>Orders</h2><div class="chips"><input class="search" id="orderSearch" placeholder="Search number, name, phone" value="${E(state.q)}"><button class="btn-ghost" id="refresh">Refresh</button></div></div>
      <div class="chips" style="margin-bottom:1rem">${chip('all', 'All')}${Object.entries(STATUS).map(([k, v]) => chip(k, v)).join('')}</div>` +
      (list.length ? list.map(orderHTML).join('') : '<p class="empty">No orders here yet.</p>');
    if (keep) { const s = $('#orderSearch'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  }
  function waText(o, status) {
    const c = code(o), n = o.customer_name;
    const t = { new: `Hello ${n}, we received your order ${c}. We will confirm it shortly.`,
      confirmed: `Hello ${n}, your order ${c} is confirmed! Total: ${money(o.total)}. We will update you when it is on the way.`,
      preparing: `Hello ${n}, your order ${c} is being prepared fresh right now.`,
      on_the_way: `Hello ${n}, good news! Your order ${c} is on the way to you.`,
      delivered: `Hello ${n}, your order ${c} has been delivered. Thank you, enjoy your ice cream!`,
      cancelled: `Hello ${n}, sorry, your order ${c} has been cancelled.${o.cancel_reason ? ' Reason: ' + o.cancel_reason : ''}` };
    return t[status] || t.new;
  }
  function orderHTML(o) {
    const items = Array.isArray(o.items) ? o.items : [], wa = waNumber(o.phone), nx = NEXT[o.status];
    const sub = o.subtotal != null ? o.subtotal : o.total;
    return `<article class="ord s-${E(o.status)}" data-id="${E(o.id)}">
      <div class="ord-top"><b>${E(code(o))}</b><span class="st st-${E(o.status)}">${E(STATUS[o.status] || o.status)}</span><span class="src${o.source === 'whatsapp' ? ' wa' : ''}">${o.source === 'whatsapp' ? 'WhatsApp' : 'Website'}</span><time>${E(new Date(o.created_at).toLocaleString())}</time></div>
      <div class="ord-who"><b>${E(o.customer_name)}</b><a href="tel:${E(o.phone)}">${E(o.phone)}</a>${wa ? `<a href="https://wa.me/${E(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
      <p class="ord-addr">${E(o.address)}</p>
      <ul class="ord-items">${items.map(it => `<li><b>${E(it.qty)} &times; ${E(it.name)}</b> &middot; ${money((it.price || 0) * (it.qty || 1))}${it.desc && it.custom ? `<small>${E(it.desc)}</small>` : ''}</li>`).join('')}</ul>
      <div class="ord-sum">${o.discount || o.delivery_fee ? `<div><span>Subtotal</span><span>${money(sub)}</span></div>` : ''}${o.discount ? `<div class="save"><span>Discount${o.offer_label ? ' (' + E(o.offer_label) + ')' : ''}</span><span>-${money(o.discount)}</span></div>` : ''}${o.delivery_fee ? `<div><span>Delivery</span><span>${money(o.delivery_fee)}</span></div>` : ''}<div class="tot"><span>Total</span><span>${money(o.total)}</span></div></div>
      <div class="ord-pay"><b>${E(PAY[o.payment_method] || o.payment_method)}</b><span class="pay-st pay-${E(o.payment_status)}">${o.payment_status === 'paid' ? 'Paid' : o.payment_status === 'pending' ? 'Waiting for verification' : 'To collect'}</span>${o.payment_ref ? `<span>TID: <b>${E(o.payment_ref)}</b></span>` : ''}${o.payment_status !== 'paid' ? '<button class="btn-ghost" data-act="paid">Mark as paid</button>' : ''}</div>
      ${o.note ? `<p class="ord-note">Note: ${E(o.note)}</p>` : ''}
      ${o.cancel_reason ? `<p class="ord-note">Cancel reason: ${E(o.cancel_reason)}</p>` : ''}
      <div class="ord-act">${nx ? `<button class="btn sm" data-act="next" data-to="${nx[0]}">${nx[1]}</button>` : ''}${o.status !== 'cancelled' && o.status !== 'delivered' ? '<button class="btn-danger" data-act="cancel">Cancel</button>' : ''}
        ${wa ? `<a class="btn-ghost" href="https://wa.me/${E(wa)}?text=${encodeURIComponent(waText(o, o.status))}" target="_blank" rel="noopener">Message customer</a>` : ''}
        <a class="btn-ghost" href="order.html?id=${E(o.id)}" target="_blank" rel="noopener">View picture</a>
        <select data-act="status" aria-label="Change status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${o.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
        <button class="btn-danger" data-act="delorder">Delete</button></div>
    </article>`;
  }
  async function setStatus(id, status, reason) {
    const o = state.orders.find(x => x.id === id), body = { status };
    if (reason !== undefined) body.cancel_reason = reason || null;
    if (status === 'delivered' && o && o.payment_method === 'cod') body.payment_status = 'paid';
    await SB.patch('orders', `id=eq.${encodeURIComponent(id)}`, body);
    toast('Status: ' + STATUS[status]); await loadOrders();
  }

  /* =============== FLAVORS =============== */
  async function loadFlavors() { state.flavors = await SB.get('flavors?select=*&order=sort_order.asc,created_at.asc', true); renderFlavors(); }
  function renderFlavors() {
    $('#view').innerHTML = `<div class="bar"><h2>Flavors <span class="muted">(${state.flavors.length})</span></h2><button class="btn" data-act="addflavor">+ Add new flavor</button></div>
      <div class="grid">${state.flavors.map(f => `<article class="fcard${f.in_stock ? '' : ' off'}" data-id="${E(f.id)}">
        <img src="${E(imgSrc(f.image_url))}" alt="${E(f.name)}">
        <div class="fbody"><h3>${E(f.name)}</h3><span class="price">${money(f.price)}${f.discount_percent ? ` &middot; <b style="color:#c4252a">-${f.discount_percent}%</b>` : ''}</span><span class="cat">${E(f.category)}${f.tag ? ' &middot; ' + E(f.tag) : ''}</span>
          <label class="switch"><input type="checkbox" data-act="stock"${f.in_stock ? ' checked' : ''}>${f.in_stock ? 'In stock' : 'Sold out'}</label>
          <div class="frow"><button class="btn-ghost" data-act="editflavor">Edit</button><button class="btn-danger" data-act="delflavor">Delete</button></div></div></article>`).join('')}</div>`;
  }
  function flavorForm(f) {
    const isNew = !f, v = f || { name: '', description: '', price: '', category: 'creamy', tag: '', image_url: '', discount_percent: 0 };
    openModal(`<form class="mbox" id="fForm"><h3>${isNew ? 'Add a new flavor' : 'Edit flavor'}</h3>
      <img class="preview${v.image_url ? ' show' : ''}" id="fPrev" src="${E(imgSrc(v.image_url))}" alt="">
      <label>Picture${isNew ? ' *' : ''}<input type="file" id="fFile" accept="image/*"></label>
      <label>Name *<input id="fName" required maxlength="40" value="${E(v.name)}"></label>
      <div class="row2"><label>Price (Rs) *<input id="fPrice" type="number" min="0" step="10" required value="${E(v.price)}"></label>
        <label>Discount % <span class="help">(0 = none)</span><input id="fDisc" type="number" min="0" max="90" value="${E(v.discount_percent || 0)}"></label></div>
      <div class="row2"><label>Category<select id="fCat">${['chocolate', 'fruity', 'creamy'].map(c => `<option value="${c}"${v.category === c ? ' selected' : ''}>${c[0].toUpperCase() + c.slice(1)}</option>`).join('')}</select></label>
        <label>Badge text <span class="help">(New, Bestseller...)</span><input id="fTag" maxlength="20" value="${E(v.tag || '')}"></label></div>
      <label>Description<textarea id="fDesc" rows="3" maxlength="160">${E(v.description || '')}</textarea></label>
      <p class="msg" id="fMsg"></p>
      <div class="mact"><button type="button" class="btn-ghost" id="fCancel">Cancel</button><button class="btn" type="submit" id="fSave">Save</button></div></form>`);
    $('#fFile').addEventListener('change', () => { const file = $('#fFile').files[0]; if (!file) return; const p = $('#fPrev'); p.src = URL.createObjectURL(file); p.classList.add('show'); });
    $('#fCancel').addEventListener('click', closeModal);
    $('#fForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#fSave'), msg = $('#fMsg'); msg.textContent = '';
      const file = $('#fFile').files[0];
      if (isNew && !file) { msg.textContent = 'Please choose a picture.'; return; }
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        const id = isNew ? `${slug($('#fName').value)}-${Math.random().toString(36).slice(2, 6)}` : f.id;
        let image_url = v.image_url;
        if (file) image_url = await uploadImage(await prepImage(file, { max: 900 }), id);
        const row = { name: $('#fName').value.trim(), description: $('#fDesc').value.trim(), price: Math.round(Number($('#fPrice').value)), discount_percent: Math.max(0, Math.min(90, Math.round(Number($('#fDisc').value) || 0))), category: $('#fCat').value, tag: $('#fTag').value.trim() || null, image_url };
        if (isNew) await SB.post('flavors', { id, ...row, in_stock: true, sort_order: Math.max(0, ...state.flavors.map(x => x.sort_order || 0)) + 1 });
        else await SB.patch('flavors', `id=eq.${encodeURIComponent(f.id)}`, row);
        closeModal(); toast(isNew ? 'Flavor added' : 'Flavor saved'); await loadFlavors();
      } catch (err) { msg.textContent = err.message; btn.disabled = false; btn.textContent = 'Save'; if (/log in|session/i.test(err.message)) fail(err); }
    });
  }

  /* =============== BUILDER =============== */
  async function loadBuilder() { state.bopts = await SB.get('builder_options?select=*&order=sort_order.asc,created_at.asc', true); renderBuilder(); }
  const optThumb = (o) => {
    const c = o.config || {};
    if (o.image_url && !(o.type === 'topping' && (c.kind === 'strands' || c.kind === 'dots'))) return `<img src="${E(imgSrc(o.image_url))}" alt="${E(o.name)}">`;
    const col = c.color || '#ccc';
    return `<div class="swatch"><i style="background:${E(col)}"></i></div>`;
  };
  function renderBuilder() {
    const of = (t) => state.bopts.filter(o => o.type === t);
    const sect = (t, title, addLabel) => `<div class="sec"><h3>${title}</h3><button class="btn sm" data-act="addopt" data-type="${t}">+ ${addLabel}</button></div>
      <div class="grid">${of(t).map(o => `<article class="fcard opt${o.in_stock ? '' : ' off'}" data-id="${E(o.id)}">${optThumb(o)}
        <div class="fbody"><h3>${E(o.name)}</h3><span class="price">${t === 'scoop' ? (o.price ? '+' + money(o.price) : 'Included') : money(o.price)}</span>${t === 'topping' ? `<span class="cat">${E(({ sprinkles: 'sprinkles', chips: 'chips', pieces: 'pieces', cherry: 'on top', piece: 'scattered pieces', strands: 'colour strands', dots: 'colour dots' })[(o.config || {}).kind] || '')}</span>` : ''}
          <label class="switch"><input type="checkbox" data-act="optstock"${o.in_stock ? ' checked' : ''}>${o.in_stock ? 'Available' : 'Hidden'}</label>
          <div class="frow"><button class="btn-ghost" data-act="editopt">Edit</button><button class="btn-danger" data-act="delopt">Delete</button></div></div></article>`).join('') || '<p class="empty">Nothing here yet.</p>'}</div>`;
    const priceRow = (o) => `<label>${E(o.name)}<input type="number" min="0" step="10" data-price="${E(o.id)}" value="${o.price}"></label>`;
    $('#view').innerHTML = `<div class="bar"><h2>Builder</h2></div><p class="muted">Everything customers can pick on the "Build a Sundae" page.</p>
      <div class="card wide" style="margin-top:1rem"><h3>Prices</h3><p class="help">Bases and sizes. The total is: base + size + scoop extras + sauce + toppings.</p>
        <div class="price-grid">${of('base').map(priceRow).join('')}${of('size').map(o => priceRow({ ...o, name: o.name + ' size' })).join('')}</div>
        <button class="btn sm" data-act="saveprices" style="justify-self:start">Save prices</button></div>
      ${sect('scoop', 'Scoop flavors', 'Add flavor')}${sect('sauce', 'Sauces', 'Add sauce')}${sect('topping', 'Toppings', 'Add topping')}`;
  }
  function optForm(type, o) {
    const isNew = !o, cfg = (o && o.config) || {};
    const kind = type === 'topping' ? (cfg.kind || 'piece') : '';
    const hasKindChoice = type === 'topping' && (isNew || ['piece', 'strands', 'dots'].includes(kind));
    const fixed = type === 'topping' && !isNew && ['sprinkles', 'chips', 'pieces'].includes(kind);
    const title = { scoop: 'scoop flavor', sauce: 'sauce', topping: 'topping' }[type];
    openModal(`<form class="mbox" id="oForm"><h3>${isNew ? 'Add ' + title : 'Edit ' + title}</h3>
      <label>Name *<input id="oName" required maxlength="30" value="${E(o ? o.name : '')}"></label>
      <label>${type === 'scoop' ? 'Extra price (Rs)' : 'Price (Rs)'} <span class="help">${type === 'scoop' ? '(0 = included in the size price)' : ''}</span><input id="oPrice" type="number" min="0" step="5" required value="${o ? o.price : (type === 'scoop' ? 0 : 30)}"></label>
      ${hasKindChoice ? `<label>Type<select id="oKind"><option value="piece"${kind === 'piece' ? ' selected' : ''}>Picture of a small piece (scattered on top)</option><option value="strands"${kind === 'strands' ? ' selected' : ''}>Colour strands (like sprinkles)</option><option value="dots"${kind === 'dots' ? ' selected' : ''}>Colour dots</option></select></label>` : ''}
      <label id="oColorWrap">Colour<input id="oColor" type="color" value="${E(cfg.color || '#ff5c8a')}"></label>
      <div id="oImgWrap"><label>Picture ${isNew ? '*' : '(choose only to replace)'}<input type="file" id="oFile" accept="image/*"></label>
        <p class="help">${type === 'topping' ? 'A transparent PNG of ONE small piece (for example one almond piece). It is scattered automatically.' : type === 'sauce' ? 'A transparent PNG of the sauce poured over a scoop (dome shape with drips), like the existing ones.' : 'A transparent PNG, front view, same light and angle as the other scoops.'}</p>
        <img class="preview" id="oPrev" alt="" style="background:#eee;object-fit:contain"></div>
      <p class="msg" id="oMsg"></p>
      <div class="mact"><button type="button" class="btn-ghost" id="oCancel">Cancel</button><button class="btn" type="submit" id="oSave">Save</button></div></form>`);
    const sync = () => {
      const k = hasKindChoice ? $('#oKind').value : kind;
      const needsImg = type === 'scoop' || type === 'sauce' || (type === 'topping' && (k === 'piece' || k === 'cherry'));
      const needsColor = type === 'scoop' || type === 'sauce' || (type === 'topping' && (k === 'strands' || k === 'dots'));
      $('#oImgWrap').hidden = !needsImg || fixed; $('#oColorWrap').hidden = !needsColor || fixed;
    };
    if (hasKindChoice) $('#oKind').addEventListener('change', sync); sync();
    $('#oFile').addEventListener('change', () => { const f = $('#oFile').files[0]; if (!f) return; const p = $('#oPrev'); p.src = URL.createObjectURL(f); p.classList.add('show'); });
    $('#oCancel').addEventListener('click', closeModal);
    $('#oForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#oSave'), msg = $('#oMsg'); msg.textContent = '';
      const k = hasKindChoice ? $('#oKind').value : kind, file = $('#oFile').files[0];
      const needsImg = type === 'scoop' || type === 'sauce' || (type === 'topping' && (k === 'piece'));
      if (isNew && needsImg && !file) { msg.textContent = 'Please choose a picture.'; return; }
      btn.disabled = true; btn.textContent = 'Saving...';
      try {
        const name = $('#oName').value.trim(), id = o ? o.id : `${type}-${slug(name)}`;
        if (isNew && state.bopts.some(x => x.id === id)) throw new Error('An option with this name already exists. Use another name.');
        let image_url = o ? o.image_url : null, config = { ...cfg };
        if (file) {
          const pre = await prepImage(file, { max: type === 'topping' ? 220 : 700, trim: true });
          image_url = await uploadImage(pre, `builder/${id}`); config.ratio = [pre.w, pre.h];
        }
        if (type === 'scoop') config.color = $('#oColor').value;
        if (type === 'sauce') { config.color = $('#oColor').value; config.width = config.width || 0.9; }
        if (type === 'topping' && !fixed) {
          config.kind = k;
          if (k === 'piece') { config.frac = config.frac || 0.1; config.count = config.count || 22; }
          if (k === 'strands' || k === 'dots') config.color = $('#oColor').value;
        }
        const row = { name, price: Math.max(0, Math.round(Number($('#oPrice').value) || 0)), image_url, config };
        if (isNew) await SB.post('builder_options', { id, type, ...row, in_stock: true, sort_order: Math.max(0, ...state.bopts.map(x => x.sort_order || 0)) + 1 });
        else await SB.patch('builder_options', `id=eq.${encodeURIComponent(id)}`, row);
        closeModal(); toast('Saved'); await loadBuilder();
      } catch (err) { msg.textContent = err.message; btn.disabled = false; btn.textContent = 'Save'; if (/log in|session/i.test(err.message)) fail(err); }
    });
  }

  /* =============== OFFERS =============== */
  async function renderOffers() {
    await loadSettings();
    const o = Object.assign({ bar_on: false, bar_text: '', free_delivery: { on: false, min: 0 }, sitewide: { on: false, percent: 10, label: '' } }, state.settings.offers || {});
    $('#view').innerHTML = `<div class="bar"><h2>Offers and badges</h2></div>
      <form class="stack" id="offForm">
        <fieldset><legend>Top bar on every page</legend>
          <label class="check"><input type="checkbox" id="oBar"${o.bar_on ? ' checked' : ''}> Show the offer bar</label>
          <label>Your message <span class="help">(for example: Eid special, order today!)</span><input id="oText" maxlength="80" value="${E(o.bar_text)}"></label></fieldset>
        <fieldset><legend>Free delivery</legend>
          <label class="check"><input type="checkbox" id="oFree"${o.free_delivery.on ? ' checked' : ''}> Free delivery</label>
          <label>On orders over (Rs) <span class="help">(0 = every order)</span><input id="oFreeMin" type="number" min="0" step="50" value="${o.free_delivery.min || 0}"></label>
          <p class="help">Needs a delivery fee under Settings, otherwise delivery is already free.</p></fieldset>
        <fieldset><legend>Discount on the whole order</legend>
          <label class="check"><input type="checkbox" id="oSite"${o.sitewide.on ? ' checked' : ''}> Give a discount on every order</label>
          <div class="row2"><label>Percent<input id="oPct" type="number" min="1" max="90" value="${o.sitewide.percent || 10}"></label><label>Name <span class="help">(shown to customers)</span><input id="oLabel" maxlength="30" value="${E(o.sitewide.label || '')}" placeholder="Eid sale"></label></div></fieldset>
        <p class="help">To put a "-10%" badge on one flavor only, edit that flavor in the Flavors tab and set its discount.</p>
        <button class="btn" type="submit" style="justify-self:start">Save offers</button></form>`;
  }

  /* =============== SETTINGS (delivery + payments) =============== */
  async function renderSettings() {
    await loadSettings();
    const d = Object.assign({ fee: 0, min_order: 0 }, state.settings.delivery || {});
    const p = Object.assign({ cod: true, easypaisa: { on: false, number: '', title: '' }, jazzcash: { on: false, number: '', title: '' }, bank: { on: false, bank: '', title: '', account: '' }, note: '' }, state.settings.payment || {});
    const wallet = (k, label) => `<fieldset><legend>${label}</legend><label class="check"><input type="checkbox" id="p_${k}_on"${p[k].on ? ' checked' : ''}> Accept ${label}</label>
      <div class="row2"><label>Number<input id="p_${k}_num" value="${E(p[k].number)}" placeholder="03xx xxxxxxx"></label><label>Account title<input id="p_${k}_title" value="${E(p[k].title)}"></label></div></fieldset>`;
    $('#view').innerHTML = `<div class="bar"><h2>Settings</h2></div>
      <form class="stack" id="setForm">
        <fieldset><legend>Delivery</legend><div class="row2"><label>Delivery fee (Rs) <span class="help">(0 = free)</span><input id="dFee" type="number" min="0" step="10" value="${d.fee}"></label>
          <label>Minimum order (Rs) <span class="help">(0 = none)</span><input id="dMin" type="number" min="0" step="50" value="${d.min_order}"></label></div></fieldset>
        <fieldset><legend>Payment methods</legend><label class="check"><input type="checkbox" id="p_cod"${p.cod !== false ? ' checked' : ''}> Cash on Delivery</label></fieldset>
        ${wallet('easypaisa', 'Easypaisa')}${wallet('jazzcash', 'JazzCash')}
        <fieldset><legend>Bank transfer</legend><label class="check"><input type="checkbox" id="p_bank_on"${p.bank.on ? ' checked' : ''}> Accept bank transfer</label>
          <div class="row2"><label>Bank name<input id="p_bank_name" value="${E(p.bank.bank)}"></label><label>Account title<input id="p_bank_title" value="${E(p.bank.title)}"></label></div>
          <label>Account number / IBAN<input id="p_bank_acc" value="${E(p.bank.account)}"></label></fieldset>
        <label>Note shown to customers who pay online <span class="help">(optional)</span><input id="p_note" maxlength="140" value="${E(p.note || '')}"></label>
        <p class="msg" id="setMsg"></p><button class="btn" type="submit" style="justify-self:start">Save settings</button></form>`;
  }

  /* =============== SPECIAL =============== */
  const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  async function loadSpecial() {
    const [fl] = await Promise.all([SB.get('flavors?select=id,name,in_stock&order=sort_order.asc', true), loadSettings()]);
    const sp = state.settings.special || { flavor_id: '', ends_at: null };
    $('#view').innerHTML = `<div class="bar"><h2>Flavor of the Month</h2></div>
      <form class="card" id="spForm"><p class="muted">This flavor is shown on the home page with a countdown timer.</p>
        <label>Special flavor<select id="spFlavor">${fl.filter(x => x.in_stock).map(x => `<option value="${E(x.id)}"${x.id === sp.flavor_id ? ' selected' : ''}>${E(x.name)}</option>`).join('')}</select></label>
        <label>Offer ends on (leave empty = end of this month)<input type="datetime-local" id="spEnd" value="${E(toLocalInput(sp.ends_at))}"></label>
        <button class="btn" type="submit">Save</button></form>`;
  }

  /* ---------- modal ---------- */
  function openModal(html) { const m = $('#modal'); m.innerHTML = html; m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); }
  function closeModal() { const m = $('#modal'); m.classList.remove('open'); m.innerHTML = ''; m.setAttribute('aria-hidden', 'true'); }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

  /* ---------- events ---------- */
  $('#view').addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-f]');
    if (chip) { state.filter = chip.dataset.f; return renderOrders(); }
    if (e.target.id === 'refresh') { try { await loadOrders(); toast('Updated'); } catch (er) { fail(er); } return; }
    const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT' || b.type === 'checkbox') return;
    const a = b.dataset.act, card = b.closest('[data-id]'), id = card && card.dataset.id;
    try {
      if (a === 'next') return setStatus(id, b.dataset.to);
      if (a === 'cancel') { const r = prompt('Reason for cancelling (the customer will see this):', ''); if (r === null) return; return setStatus(id, 'cancelled', r.trim()); }
      if (a === 'paid') { await SB.patch('orders', `id=eq.${encodeURIComponent(id)}`, { payment_status: 'paid' }); toast('Marked as paid'); return loadOrders(); }
      if (a === 'delorder') { if (!confirm('Delete this order for good?')) return; await SB.del('orders', `id=eq.${encodeURIComponent(id)}`); toast('Order deleted'); return loadOrders(); }
      if (a === 'addflavor') return flavorForm(null);
      if (a === 'editflavor') return flavorForm(state.flavors.find(x => x.id === id));
      if (a === 'delflavor') { const f = state.flavors.find(x => x.id === id); if (!confirm(`Delete "${f.name}" for good?\nTip: use the Sold out switch if you only want to hide it.`)) return; await SB.del('flavors', `id=eq.${encodeURIComponent(id)}`); toast('Deleted'); return loadFlavors(); }
      if (a === 'addopt') return optForm(b.dataset.type, null);
      if (a === 'editopt') { const o = state.bopts.find(x => x.id === id); return optForm(o.type, o); }
      if (a === 'delopt') { const o = state.bopts.find(x => x.id === id); if (!confirm(`Delete "${o.name}"?\nTip: use the Hidden switch to just hide it.`)) return; await SB.del('builder_options', `id=eq.${encodeURIComponent(id)}`); toast('Deleted'); return loadBuilder(); }
      if (a === 'saveprices') {
        const jobs = $$('[data-price]').map(i => { const o = state.bopts.find(x => x.id === i.dataset.price), v = Math.max(0, Math.round(Number(i.value) || 0)); return o && o.price !== v ? SB.patch('builder_options', `id=eq.${encodeURIComponent(o.id)}`, { price: v }) : null; }).filter(Boolean);
        await Promise.all(jobs); toast(jobs.length ? 'Prices saved' : 'No changes'); return loadBuilder();
      }
    } catch (er) { fail(er); }
  });
  $('#view').addEventListener('input', (e) => { if (e.target.id === 'orderSearch') { state.q = e.target.value; renderOrders(); } });
  $('#view').addEventListener('change', async (e) => {
    const a = e.target.dataset.act, card = e.target.closest('[data-id]'), id = card && card.dataset.id;
    try {
      if (a === 'stock') { await SB.patch('flavors', `id=eq.${encodeURIComponent(id)}`, { in_stock: e.target.checked }); toast(e.target.checked ? 'Back in stock' : 'Marked as sold out'); await loadFlavors(); }
      if (a === 'optstock') { await SB.patch('builder_options', `id=eq.${encodeURIComponent(id)}`, { in_stock: e.target.checked }); toast(e.target.checked ? 'Available again' : 'Hidden from customers'); await loadBuilder(); }
      if (a === 'status') {
        if (e.target.value === 'cancelled') { const r = prompt('Reason for cancelling (the customer will see this):', ''); if (r === null) return go('orders'); await setStatus(id, 'cancelled', r.trim()); }
        else await setStatus(id, e.target.value, null);
      }
    } catch (er) { fail(er); await go(state.tab); }
  });
  $('#view').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (id) => $('#' + id).value, chk = (id) => $('#' + id).checked, num = (id) => Math.max(0, Math.round(Number(val(id)) || 0));
    try {
      if (e.target.id === 'spForm') {
        const end = val('spEnd');
        await saveSetting('special', { flavor_id: val('spFlavor'), ends_at: end ? new Date(end).toISOString() : null }); toast('Saved. The home page is updated.');
      }
      if (e.target.id === 'offForm') {
        await saveSetting('offers', { bar_on: chk('oBar'), bar_text: val('oText').trim(), free_delivery: { on: chk('oFree'), min: num('oFreeMin') }, sitewide: { on: chk('oSite'), percent: Math.min(90, num('oPct')), label: val('oLabel').trim() } });
        toast('Offers saved. Customers see them now.');
      }
      if (e.target.id === 'setForm') {
        const w = (k) => ({ on: chk(`p_${k}_on`), number: val(`p_${k}_num`).trim(), title: val(`p_${k}_title`).trim() });
        const pay = { cod: chk('p_cod'), easypaisa: w('easypaisa'), jazzcash: w('jazzcash'), bank: { on: chk('p_bank_on'), bank: val('p_bank_name').trim(), title: val('p_bank_title').trim(), account: val('p_bank_acc').trim() }, note: val('p_note').trim() };
        const bad = ['easypaisa', 'jazzcash'].find(k => pay[k].on && !pay[k].number) || (pay.bank.on && !pay.bank.account ? 'bank' : '');
        if (bad) { $('#setMsg').textContent = `Please fill in the ${bad === 'bank' ? 'bank account number' : bad + ' number'}, or turn it off.`; return; }
        if (!pay.cod && !pay.easypaisa.on && !pay.jazzcash.on && !pay.bank.on) { $('#setMsg').textContent = 'Keep at least one payment method on.'; return; }
        $('#setMsg').textContent = '';
        await saveSetting('delivery', { fee: num('dFee'), min_order: num('dMin') }); await saveSetting('payment', pay);
        toast('Settings saved');
      }
    } catch (er) { fail(er); }
  });

  /* ---------- start ---------- */
  (async function boot() {
    if (!SB.ready) return showLogin('Supabase keys are missing in js/config.js');
    if (SB.loggedIn()) { try { if ((await SB.rpc('is_admin', {}, true)) === true) return showApp(); } catch (e) {} }
    showLogin();
  })();
})();
