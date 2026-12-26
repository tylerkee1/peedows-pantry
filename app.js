import * as S from './store.js';
import { openCamera, lookup, normal } from './barcode.js';
import { esc, scene, inside, place, pic, bar, full, safeImg } from './scene.js';
import { parseOrder } from './order.js';
import { basics, search } from './foods.js';
const $ = id => document.getElementById(id);
const LOCS = { fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry', liquor: 'Liquor' };
const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
let view = 'kitchen', where = 'all', state = 'local', mode = 'in', cam = null, edit = null;

const me = () => ls('stocked-me') || '';
const have = i => Math.max(0, i.qty || 0), needs = i => !(i.coming > 0) && (i.low || (!have(i) && !i.skip));
const byName = (a, b) => a.name.localeCompare(b.name);
const daysTo = d => { const [y, m, n] = d.split('-').map(Number), t = new Date(); return Math.round((new Date(y, m - 1, n) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); };
const useBy = d => { const n = daysTo(d); return n < -1 ? `${-n} days past its date` : n === -1 ? 'Date was yesterday' : n === 0 ? 'Use today' : n === 1 ? 'Use by tomorrow' : n < 8 ? `Use within ${n} days` : `Use by ${new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`; };
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };

// ---- changes ----
let toastT;
function toast(msg, undo) {
  const t = $('toast'), b = t.querySelector('button'); t.firstElementChild.textContent = msg; b.hidden = !undo;
  b.onclick = () => { undo?.(); t.classList.remove('on'); }; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 5000);
}
const old = (i, ...k) => Object.fromEntries(k.map(x => [x, i[x] ?? ({ exp: '', full: 100, coming: 0 }[x] ?? false)]));
function addStock(i, n = 1) {
  // A count that slipped below zero (both phones at once) starts again from zero.
  S.patch(i.id, { qty: i.qty < 0 ? n : S.inc(n), low: false, skip: false, cart: false, coming: Math.max(0, (i.coming || 0) - n), by: me(), ...(have(i) ? {} : { full: 100 }) });
  return () => S.patch(i.id, { qty: S.inc(-n), ...old(i, 'low', 'skip', 'cart', 'coming', 'full') });
}
function useOne(i) {
  if (!have(i)) return null;
  const last = have(i) === 1;
  S.patch(i.id, { qty: S.inc(-1), full: 100, by: me(), ...(last ? { exp: '', skip: false } : {}) });
  return () => S.patch(i.id, { qty: S.inc(1), ...old(i, 'exp', 'skip', 'full') });
}
const usedMsg = i => have(i) === 1 ? `${i.name} is out. It's on the shopping list.` : `${i.name}: ${have(i) - 1} left`;

// ---- lists ----
function row(i) {
  const n = have(i), sub = [n ? '' : 'Out', i.low && n ? 'Running low' : '', i.brand !== i.name && i.brand, i.size].filter(Boolean).map(esc).join(', '), w = i.exp && n ? `<span class="${daysTo(i.exp) < 4 ? 'warn' : ''}">${esc(useBy(i.exp))}</span>` : '';
  return `<div class="it ${n ? '' : 'out'}" data-id="${esc(i.id)}"><span class="th">${pic(i)}</span><button class="nm" data-do="edit"><strong>${esc(i.name)}</strong><small>${[w, sub].filter(Boolean).join(', ')}</small>${n ? `<span class="lvl">${bar(i)}</span>` : ''}</button><div class="step"><button data-do="less" aria-label="Use one ${esc(i.name)}" ${n ? '' : 'disabled'}>−</button><output>${n}</output><button data-do="more" aria-label="Add one ${esc(i.name)}">+</button></div></div>`;
}
function shopRow(i) {
  return `<div class="it ${i.cart ? 'carted' : ''}" data-id="${esc(i.id)}"><button class="tick" role="checkbox" aria-checked="${!!i.cart}" aria-label="Got ${esc(i.name)}" data-do="cart"><i></i></button><span class="th">${pic(i)}</span><button class="nm" data-do="edit"><strong>${esc(i.name)}</strong><small>${[have(i) ? `${have(i)} left` : '', i.brand !== i.name && i.brand, i.size].filter(Boolean).map(esc).join(', ')}</small></button><button class="x" data-do="skip">Remove</button></div>`;
}
const group = (h, l, r) => l.length ? `<h3>${h}<span>${l.length}</span></h3>${l.map(r).join('')}` : '';
const warn = i => i.exp && daysTo(i.exp) < 4 ? `<span class="warn">${esc(useBy(i.exp))}</span>` : '';
const wayRow = i => `<div class="it" data-id="${esc(i.id)}"><span class="th">${pic(i)}</span><button class="nm" data-do="edit"><strong>${esc(i.name)}</strong><small>${i.coming} on the way, ${esc(place(i.loc || 'pantry'))}</small></button><button class="x" data-do="nocome">Didn't come</button><button class="soft" data-do="came">Put away</button></div>`;
const orderBtn = '<button class="soft" data-do="order">Add a grocery order</button>';
function home(items) {
  const inn = items.filter(have), way = items.filter(i => i.coming > 0), n = Object.fromEntries(Object.keys(LOCS).map(k => [k, inn.filter(i => i.loc === k).length]));
  const soon = inn.filter(i => i.exp && daysTo(i.exp) < 4).sort((a, b) => a.exp.localeCompare(b.exp));
  return scene(n) + (items.length ? '' : '<p class="lead">Nothing in here yet. Scan a barcode, paste a grocery order, or tap the plus button.</p>')
    + `<div id="quick">${items.length ? '<button class="soft" data-do="list">See it as a list</button>' : ''}${orderBtn}<button class="soft" data-do="recipes">Copy list for recipes</button></div>`
    + (way.length ? '<button class="wide away" data-do="allcame">Order’s here, put it all away</button>' + group('On the way', way.sort(byName), wayRow) : '') + group('Use soon', soon, row);
}
function openView(items) {
  const l = items.filter(i => i.loc === where).sort(byName), inn = l.filter(have);
  return inside(where, inn, warn) + (inn.length ? '' : `<p class="lead">The ${place(where)} is empty. Add something with the plus button.</p>`) + group('Out', l.filter(i => !have(i)), row);
}
function kitchen(items) {
  const q = $('search').value.trim().toLowerCase();
  if (!items.length) return `<div class="empty"><h2>Nothing in here yet</h2><p>Scan the barcodes on what you have, or add things by hand with the plus button.</p><button class="go" data-do="scan">Scan the first item</button></div>`;
  const l = items.filter(i => (where === 'all' || i.loc === where) && (!q || `${i.name} ${i.brand || ''}`.toLowerCase().includes(q))).sort(byName);
  if (!l.length) return `<div class="empty"><h2>${q ? 'No match' : 'Empty'}</h2><p>${q ? `Nothing called “${esc(q)}” in here.` : 'Nothing is kept here yet.'}</p>${q ? '<button class="go" data-do="find">Look it up to add it</button>' : ''}</div>`;
  const inn = l.filter(have), soon = q ? [] : inn.filter(i => i.exp && daysTo(i.exp) < 4).sort((a, b) => a.exp.localeCompare(b.exp)), rest = inn.filter(i => !soon.includes(i));
  return group('Use soon', soon, row) + Object.keys(LOCS).map(k => group(LOCS[k], rest.filter(i => i.loc === k), row)).join('') + group('Out', l.filter(i => !have(i)), row);
}
function shopping(items) {
  const l = items.filter(needs).sort(byName), c = l.filter(i => i.cart);
  return (l.length ? group('To buy', l.filter(i => !i.cart), shopRow) + group('In the cart', c, shopRow) + (c.length ? `<button class="wide away" data-do="away">Put ${c.length === 1 ? 'it' : `all ${c.length}`} away in the kitchen</button><p class="note">Or scan them in at home instead. Each scan adds one and clears it from here.</p>` : '')
    : `<div class="empty"><h2>Nothing to buy</h2><p>Things land here when they run out or you mark them running low.</p></div>`);
}
function drawTabs() {
  const on = !$('scanner').hidden ? 'scan' : view === 'shop' ? 'tab-shop' : 'tab-kitchen';
  for (const k of ['tab-kitchen', 'scan', 'tab-shop']) k === on ? $(k).setAttribute('aria-current', 'page') : $(k).removeAttribute('aria-current');
}
function render() {
  const items = S.all(), n = items.filter(i => needs(i) && !i.cart).length;
  const list = view === 'list' || (view === 'kitchen' && $('search').value.trim());
  $('title').textContent = { kitchen: "Peedow's Pantry", list: 'Everything', open: where === 'liquor' ? 'Liquor cabinet' : LOCS[where], shop: 'Shopping' }[view];
  $('tools').hidden = view === 'shop' || view === 'open'; $('chips').hidden = !list; $('back').hidden = view === 'kitchen' || view === 'shop';
  drawTabs();
  $('badge').hidden = !n; $('badge').textContent = n; $('add').setAttribute('aria-label', view === 'shop' ? 'Add to the shopping list' : 'Add an item by hand');
  $('chips').innerHTML = Object.entries({ all: 'All', ...LOCS }).map(([k, v]) => `<button data-loc="${k}" aria-pressed="${k === where}">${v}</button>`).join('');
  $('main').innerHTML = view === 'shop' ? shopping(items) : view === 'open' ? openView(items) : list ? kitchen(items) : home(items);
}
const go = (v, w) => { if (!$('scanner').hidden) stopScan(); view = v; if (w) where = w; $('search').value = ''; render(); scrollTo(0, 0); };
let opening = 0;
$('main').onclick = e => {
  const door = e.target.closest('[data-open]');
  if (door) { if (Date.now() - opening < 700) return; opening = Date.now(); const k = door.dataset.open; $('scene').classList.add('go-' + k); setTimeout(() => { if (view === 'kitchen') go('open', k); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 520); return; }
  const b = e.target.closest('[data-do]'); if (!b) return; const a = b.dataset.do;
  if (a === 'scan') return startScan();
  if (a === 'list') return go('list', 'all');
  if (a === 'order') return openOrder();
  if (a === 'recipes') return openRecipes();
  if (a === 'find') return openFind($('search').value.trim());
  if (a === 'allcame') { const u = S.all().filter(i => i.coming > 0).map(i => addStock(i, i.coming)); return toast(`Put away ${u.length}`, () => u.forEach(f => f())); }
  if (a === 'away') { const u = S.all().filter(i => needs(i) && i.cart).map(i => addStock(i)); return toast(`Put away ${u.length}`, () => u.forEach(f => f())); }
  const i = S.one(b.closest('[data-id]').dataset.id); if (!i) return;
  if (a === 'edit') openItem(i);
  if (a === 'came') toast(`${i.name} put away`, addStock(i, i.coming));
  if (a === 'nocome') { S.patch(i.id, { coming: 0 }); toast(have(i) ? `${i.name} taken off the order` : `${i.name} is on the shopping list`, () => S.patch(i.id, { coming: i.coming })); }
  if (a === 'more') { const u = addStock(i); if (!have(i)) toast(`${i.name} is back in stock`, u); }
  if (a === 'less') { const u = useOne(i); if (have(i) === 1) toast(usedMsg(i), u); }
  if (a === 'cart') S.patch(i.id, { cart: !i.cart });
  if (a === 'skip') { S.patch(i.id, { low: false, cart: false, skip: true }); toast(`${i.name} removed from the list`, () => S.patch(i.id, old(i, 'low', 'cart', 'skip'))); }
};
$('chips').onclick = e => { const b = e.target.closest('button'); if (b) { where = b.dataset.loc; render(); } };
$('search').oninput = render;
$('tab-kitchen').onclick = $('back').onclick = () => go('kitchen', 'all'); $('tab-shop').onclick = () => go('shop');
$('add').onclick = () => openFind(view === 'shop' ? '' : $('search').value.trim());
$('scan').onclick = () => { if ($('scanner').hidden) startScan(); };

// ---- look up a food by name ----
let hits = [], findT, findAc;
const here = () => view === 'open' || (view === 'list' && where !== 'all') ? where : '';
function openFind(q = '') {
  $('find-title').textContent = view === 'shop' ? 'Add to the shopping list' : here() ? `Add to the ${place(here())}` : 'Add food';
  $('find-q').value = q; $('find').showModal(); $('find-q').focus(); find();
}
function drawFind(base, online) {
  hits = [...base, ...online];
  const li = (f, k) => `<button type="button" class="hit-row" data-k="${k}"><span class="th">${pic(f)}</span><span><strong>${esc(f.name)}</strong><small>${[f.brand !== f.name && f.brand, f.size].filter(Boolean).map(esc).join(', ')}</small></span></button>`;
  $('find-list').innerHTML = (base.length ? `<h3>Basics</h3>${base.map(li).join('')}` : '') + (online.length ? `<h3>Brands</h3>${online.map((f, k) => li(f, k + base.length)).join('')}` : '');
}
function find() {
  clearTimeout(findT); findAc?.abort(); const q = $('find-q').value.trim(), b = basics(q), msg = m => { $('find-msg').textContent = m; };
  drawFind(b, []); if (q.length < 3) return msg(q ? 'Keep typing to search brands.' : here() === 'liquor' ? 'Try “bourbon” or “red wine”.' : 'Try “ranch” or “Cheerios”.');
  msg('Searching brands'); const a = findAc = new AbortController();
  findT = setTimeout(async () => {
    try { const r = await search(q, a.signal); if (a.signal.aborted) return; drawFind(b, r); msg(r.length ? 'Product names and photos come from Open Food Facts.' : b.length ? 'No brands found.' : 'Nothing found. You can type it in yourself.'); }
    catch { if (!a.signal.aborted) msg("Couldn't search brands right now. Check your connection, or type it in yourself."); }
  }, 400);
}
$('find-q').oninput = find; $('find-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
$('find').onclose = () => { if ($('find').open) return; clearTimeout(findT); findAc?.abort(); }; $('find-cancel').onclick = () => $('find').close();
const start = f => { const want = view === 'shop', at = here(); $('find').close(); openItem({ qty: want ? 0 : 1, want, ...f, loc: at || f.loc || 'pantry' }); };
$('find-hand').onclick = () => start({ name: $('find-q').value.trim() });
$('find-list').onclick = e => {
  const b = e.target.closest('[data-k]'); if (!b) return; const { score, code, ...f } = hits[b.dataset.k];
  const mine = code && S.all().find(i => i.codes?.includes(code)); // already have this exact product
  start(mine ? { ...f, name: mine.name, loc: mine.loc } : { ...f, ...(code ? { codes: [code] } : {}) });
};

// ---- add and edit ----
let qty = 1, loc = 'pantry';
let img = '';
const drawFull = () => { $('f-full-out').textContent = $('f-full').value + '%'; $('f-full').style.setProperty('--v', $('f-full').value + '%'); };
$('f-full').oninput = drawFull;
const drawPic = () => { $('f-pic').innerHTML = pic({ name: $('f-name').value || '?', img }); $('pic-pick').textContent = safeImg(img) ? 'Change photo' : 'Add a photo'; $('pic-clear').hidden = !safeImg(img); };
$('pic-pick').onclick = () => $('f-file').click(); $('pic-clear').onclick = () => { img = ''; drawPic(); };
$('f-file').onchange = async e => {
  const f = e.target.files[0], u = f && URL.createObjectURL(f), mine = edit; e.target.value = ''; if (!f) return;
  try { // kept small so it syncs fast
    const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, im.naturalWidth * k); c.height = Math.max(1, im.naturalHeight * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    if (mine === edit) { img = c.toDataURL('image/jpeg', .72); drawPic(); }
  } catch { $('item-note').textContent = "That photo couldn't be opened. Try another one."; } finally { URL.revokeObjectURL(u); }
};
$('f-name').oninput = () => { if (!safeImg(img)) drawPic(); };
const words = s => new Set(String(s || '').toLowerCase().match(/[a-z]{3,}/g) || []);
$('f-same').onchange = () => { const s = S.one($('f-same').value); if (s) { $('f-name').value = s.name; loc = s.loc; drawLoc(); if (!edit.want && have(s) && !(s.coming > 0) && !s.codes?.length) { qty = 0; drawQty(); $('item-note').textContent = `Your ${s.name} is already counted, so this only links the barcode and photo. Raise the number if this is another one.`; } } };
const drawQty = () => { $('f-qty').textContent = qty; $('full-box').hidden = !qty; $('full-lab').textContent = qty > 1 ? 'How full is the open one?' : 'How full is it?'; }, drawLoc = () => { $('f-loc').innerHTML = Object.entries(LOCS).map(([k, v]) => `<button type="button" data-loc="${k}" aria-pressed="${k === loc}">${v}</button>`).join(''); };
$('f-loc').onclick = e => { const b = e.target.closest('button'); if (b) { loc = b.dataset.loc; drawLoc(); } };
$('q-less').onclick = () => { qty = Math.max(0, qty - 1); drawQty(); }; $('q-more').onclick = () => { qty++; drawQty(); };
function openItem(i, note = '') {
  edit = i; img = i.img || ''; $('f-full').value = full(i); drawFull(); qty = have(i); loc = i.loc || 'pantry'; drawQty(); drawLoc();
  $('item-title').textContent = i.id ? 'Edit item' : 'Add item'; $('item-note').textContent = note;
  $('f-name').value = i.name || ''; $('f-brand').value = i.brand || ''; $('f-size').value = i.size || ''; $('f-exp').value = i.exp || ''; $('f-low').checked = !!i.low;
  drawPic(); $('same-box').hidden = !!i.id || !i.codes || !S.all().length;
  if (!$('same-box').hidden) { const w = words(`${i.name} ${i.brand}`), sc = x => [...words(`${x.name} ${x.brand || ''}`)].filter(k => w.has(k)).length; $('f-same').innerHTML = '<option value="">No, it\'s new</option>' + S.all().sort((a, b) => sc(b) - sc(a) || byName(a, b)).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join(''); }
  $('names').innerHTML = i.id ? '' : S.all().map(x => `<option value="${esc(x.name)}">`).join('');
  $('item-delete').hidden = !i.id; $('item-by').textContent = i.id && i.updated ? `Last changed ${i.by ? `by ${i.by} ` : ''}${ago(i.updated)}` : '';
  cam?.pause(true); $('item').showModal(); if (!i.name) $('f-name').focus(); else document.activeElement?.blur();
}
$('item-form').onsubmit = e => {
  e.preventDefault(); const name = $('f-name').value.trim(); if (!name) return;
  const f = { name, loc, brand: $('f-brand').value.trim(), size: $('f-size').value.trim(), exp: $('f-exp').value, low: $('f-low').checked, img: safeImg(img), full: qty ? +$('f-full').value : 100, by: me() }, codes = edit.codes || [], want = edit.want || !codes.length;
  const same = !edit.id && ((!$('same-box').hidden && S.one($('f-same').value)) || S.all().find(x => x.name.toLowerCase() === name.toLowerCase()));
  if (edit.id) { const was = have(edit); S.patch(edit.id, { ...f, ...(qty !== was ? { qty: edit.qty < 0 ? qty : S.inc(qty - was), skip: false } : {}) }); }
  else if (same) { // same name: count it with what's there, and remember this barcode for it too
    S.patch(same.id, { qty: same.qty < 0 ? qty : S.inc(qty), low: f.low || (!qty && (want ? have(same) > 0 : !!same.low)), skip: false, cart: false, by: me(), codes: [...new Set([...(same.codes || []), ...codes])], ...(f.exp ? { exp: f.exp } : {}), ...(f.img && !safeImg(same.img) ? { img: f.img } : {}), ...(have(same) ? {} : { full: f.full }), coming: Math.max(0, (same.coming || 0) - qty) });
    toast(qty ? `Added to the ${same.name} you already had` : want ? `${same.name} is on the shopping list` : `Barcode linked to ${same.name}`);
  } else { S.add({ ...f, qty, codes, skip: false, cart: false, updated: Date.now() }); if (!qty) toast(`${name} is on the shopping list`); }
  if (cam) say(`${name} saved. Scan the next one.`); $('item').close();
};
$('item-cancel').onclick = () => $('item').close(); $('item').onclose = () => { cam?.pause(false); if (cam && $('scan-msg').textContent.startsWith('Looking')) say(hint()); };
$('item-delete').onclick = () => { const { id, ...d } = edit; S.remove(id); $('item').close(); toast(`${d.name} deleted`, () => S.set(id, d)); };

// ---- scanning ----
const say = m => { $('scan-msg').textContent = m; }, hint = () => mode === 'in' ? 'Point at a barcode to add it' : 'Point at a barcode to use one up';
let ac;
function beep(ok = true) {
  navigator.vibrate?.(ok ? 60 : [60, 60, 60]); $('scanner').classList.add('hit'); setTimeout(() => $('scanner').classList.remove('hit'), 250);
  try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 1100 : 320; g.gain.setValueAtTime(.12, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .15); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .15); } catch {}
}
let session = 0;
async function startScan() {
  const my = ++session; $('scanner').hidden = false; drawTabs(); $('torch').hidden = true; say('Starting the camera');
  try { ac ??= new (window.AudioContext || webkitAudioContext)(); ac.resume(); } catch {}
  try {
    if (!navigator.mediaDevices) throw new Error('none');
    const c = await openCamera($('scanner').querySelector('video'), onCode, () => say('The scanner needs internet the first time. Type the number for now.'));
    if (my !== session) return c.stop();
    cam = c; say(hint());
    if (c.torch) { let on = false; $('torch').hidden = false; $('torch').onclick = () => c.torch(on = !on).catch(() => {}); }
  } catch (e) { if (my === session) say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in your phone settings, or type the number.' : 'No camera here. Type the number under the barcode.'); }
}
function stopScan() { session++; cam?.stop(); cam = null; $('scanner').hidden = true; drawTabs(); }
$('scan-done').onclick = stopScan;
document.addEventListener('visibilitychange', () => { if (document.hidden && !$('scanner').hidden && !$('item').open) stopScan(); });
for (const m of ['in', 'out']) $('mode-' + m).onclick = () => { mode = m; $('mode-in').setAttribute('aria-pressed', m === 'in'); $('mode-out').setAttribute('aria-pressed', m === 'out'); say(hint()); };
let busy = false;
async function onCode(code) {
  if (busy || $('item').open) return;
  const i = S.all().find(x => x.codes?.includes(code));
  if (i && mode === 'in') { const u = addStock(i); beep(); say(`${i.name}: ${have(i) + 1} now`); if (!safeImg(i.img)) lookup(code).then(p => { if (safeImg(p.img) && S.one(i.id)) S.patch(i.id, { img: p.img }); }); return toast(`Added ${i.name}`, () => { u(); say(hint()); }); }
  if (mode === 'out') { const u = i && useOne(i); beep(!!u); say(u ? usedMsg(i) : i ? `${i.name} is already at zero` : "That one isn't in your kitchen yet"); if (u) toast(`Used one ${i.name}`, () => { u(); say(hint()); }); return; }
  beep(); busy = true; cam?.pause(true); const my = session; say('Looking it up');
  const p = await lookup(code); busy = false;
  if (my !== session) return;
  openItem({ name: p.name, brand: p.brand, size: p.size, img: p.img, loc: here() === 'liquor' ? 'liquor' : (p.found && p.loc) || here() || 'pantry', qty: 1, codes: [code] }, p.found ? 'Check the name, then save. Next time it adds in one scan.' : p.error ? "Couldn't look this one up right now. Name it once and it's remembered." : "This barcode isn't in the product database. Name it once and it's remembered.");
}
$('typed').onsubmit = e => { e.preventDefault(); const c = normal($('typed-code').value); if (!c) return say("That number doesn't check out. Try all the digits under the barcode."); $('typed-code').value = ''; $('typed-code').blur(); onCode(c); };

// ---- grocery orders ----
let found = [], way = true;
const drawWay = () => { $('o-way').setAttribute('aria-pressed', way); $('o-home').setAttribute('aria-pressed', !way); };
$('o-way').onclick = () => { way = true; drawWay(); }; $('o-home').onclick = () => { way = false; drawWay(); };
const step = check => { $('order-paste').hidden = check; $('order-check').hidden = !check; $('order-title').textContent = check ? 'Check the list' : 'Add a grocery order'; $('o-cancel').textContent = check ? 'Back' : 'Cancel'; $('o-go').textContent = check ? `Add ${found.length} ${found.length === 1 ? 'item' : 'items'}` : 'Read the list'; $('o-err').textContent = ''; };
function openOrder() { found = []; way = true; drawWay(); step(false); $('order').showModal(); }
const drawRows = () => { $('o-rows').innerHTML = found.map((i, k) => `<div class="or" data-k="${k}"><input data-f="name" aria-label="Name" maxlength="80" value="${esc(i.name)}"><button type="button" class="x" aria-label="Leave out ${esc(i.name)}">Leave out</button><input data-f="qty" aria-label="How many" type="number" inputmode="numeric" min="1" max="99" value="${i.qty}"><select data-f="loc" aria-label="Where it goes">${Object.entries(LOCS).map(([v, t]) => `<option value="${v}" ${v === i.loc ? 'selected' : ''}>${t}</option>`).join('')}</select><small>${esc(i.size)}</small></div>`).join(''); };
$('o-rows').oninput = e => { const i = found[e.target.closest('.or').dataset.k], f = e.target.dataset.f; i[f] = f === 'qty' ? Math.max(1, Math.min(99, parseInt(e.target.value) || 1)) : e.target.value; };
$('o-rows').onclick = e => { const b = e.target.closest('button'); if (!b) return; found.splice(b.closest('.or').dataset.k, 1); if (!found.length) return step(false); drawRows(); step(true); };
$('o-cancel').onclick = () => $('order-check').hidden ? $('order').close() : step(false);
$('o-go').onclick = () => {
  if ($('order-check').hidden) { found = parseOrder($('o-text').value); if (!found.length) return $('o-err').textContent = "No items found in that. Try one item per line."; drawRows(); return step(true); }
  const undo = [], seen = new Map(S.all().map(i => [i.name.toLowerCase(), i.id]));
  for (const f of found) {
    const name = f.name.trim(); if (!name) continue; const i = S.one(seen.get(name.toLowerCase()));
    if (!i) { const id = S.add({ name, brand: '', size: f.size, loc: f.loc, exp: '', img: '', full: 100, low: false, skip: false, cart: false, codes: [], qty: way ? 0 : f.qty, coming: way ? f.qty : 0, by: me(), updated: Date.now() }); seen.set(name.toLowerCase(), id); undo.push(() => S.remove(id)); }
    else if (way) { S.patch(i.id, { coming: (i.coming || 0) + f.qty, low: false, cart: false }); undo.push(() => S.patch(i.id, old(i, 'coming', 'low', 'cart'))); }
    else undo.push(addStock(i, f.qty));
  }
  $('o-text').value = ''; $('order').close(); go('kitchen', 'all'); toast(`${undo.length} added${way ? ' as on the way' : ''}`, () => undo.reverse().forEach(f => f()));
};

// ---- copy the list for an AI chat ----
const ASK = 'Here is what I have at home. What can I make with it? Suggest 5 recipes, use up anything that is about to go bad first, and tell me if a recipe needs something I don\'t have.';
function listText() {
  const items = S.all().filter(have).sort(byName), places = Object.keys(LOCS).filter(k => k !== 'liquor' || $('r-liquor').checked);
  const line = i => { const n = have(i), more = [n > 1 && `have ${n}`, full(i) < 100 && `${n > 1 ? 'open one ' : ''}${full(i)}% full`, i.exp && useBy(i.exp).replace(/^./, c => c.toLowerCase())].filter(Boolean).join(', '); return '- ' + [i.name, i.brand !== i.name && i.brand, i.size].filter(Boolean).join(', ') + (more ? ` (${more})` : ''); };
  return places.map(k => [k, items.filter(i => (LOCS[i.loc] ? i.loc : 'pantry') === k)]).filter(([, l]) => l.length).map(([k, l]) => `${place(k).toUpperCase()}\n${l.map(line).join('\n')}`).join('\n\n');
}
const drawList = () => { const t = listText(); $('r-list').value = t || 'Nothing here yet. Add some food first and it will show up in this box.'; $('r-copy').disabled = $('r-share').disabled = !t; }, recipeText = () => [$('r-ask').value.trim(), listText()].filter(Boolean).join('\n\n');
function openRecipes() {
  $('r-ask').value = ls('stocked-ask') ?? ASK; $('r-liquor').checked = false; $('r-liquor-box').hidden = !S.all().some(i => have(i) && i.loc === 'liquor');
  $('r-err').textContent = ''; $('r-copy').textContent = 'Copy'; $('r-share').hidden = !navigator.share; drawList(); $('recipes').showModal(); document.activeElement?.blur();
}
$('r-liquor').onchange = drawList; $('r-ask').oninput = () => ls('stocked-ask', $('r-ask').value);
$('r-reset').onclick = () => { $('r-ask').value = ASK; ls('stocked-ask', ASK); };
$('r-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(recipeText()); $('r-err').textContent = ''; $('r-copy').textContent = 'Copied'; setTimeout(() => $('r-copy').textContent = 'Copy', 2500); }
  catch { $('r-list').value = recipeText(); $('r-list').focus(); $('r-list').select(); $('r-err').textContent = "Your phone didn't allow copying. The text is selected above, so copy it by hand."; }
};
$('r-share').onclick = () => navigator.share({ text: recipeText() }).catch(() => {});
$('r-close').onclick = () => $('recipes').close();

// ---- sharing ----
const WORDS = { full: 'Storage full', local: 'Not shared', connecting: 'Connecting', synced: 'Shared', offline: 'Offline', denied: 'Wrong invite', error: 'Sync problem' };
const LONG = { full: 'This phone has no room left for the list, so the last change may not be saved. Remove some photos.', local: S.canSync ? 'Your list is only on this phone. Paste an invite link to share one kitchen.' : 'Your list is only on this phone. Sharing isn’t set up yet.', connecting: 'Connecting to your shared kitchen.', synced: 'Everyone with the invite link sees the same kitchen, and changes show up right away.', offline: 'No connection. Changes are saved on this phone and sent when you’re back online.', denied: 'The invite link wasn’t accepted. Paste it again.', error: 'Couldn’t reach the shared kitchen. Close and reopen the app to try again.' };
function setStatus(s) { state = s; $('status').textContent = WORDS[s]; $('dot').className = s === 'synced' ? 'on' : s === 'denied' || s === 'error' ? 'bad' : ''; $('share-text').textContent = LONG[s]; }
$('open-settings').onclick = () => { $('s-name').value = me(); $('s-err').textContent = ''; $('s-code').value = ''; $('joined').hidden = !S.house() || state === 'denied'; $('join-box').hidden = !S.canSync || (!!S.house() && state !== 'denied'); $('settings').showModal(); };
$('settings').querySelector('form').onsubmit = e => { e.preventDefault(); $('s-save').click(); };
$('s-save').onclick = () => {
  ls('stocked-me', $('s-name').value.trim()); const v = $('s-code').value.trim();
  if (v) { const c = S.codeFrom(v); if (!c) return $('s-err').textContent = "That doesn't look like an invite link."; S.setHouse(c); return location.reload(); }
  $('settings').close();
};
$('copy-invite').onclick = async () => { const l = `${location.origin}${location.pathname}#join=${S.house()}`; try { await navigator.clipboard.writeText(l); $('copy-invite').textContent = 'Copied'; setTimeout(() => $('copy-invite').textContent = 'Copy invite link', 2000); } catch { $('s-err').textContent = l; } };
function joinFromLink() { const m = location.hash.match(/^#join=([A-Za-z0-9]{20,64})$/); if (!m) return false; const fresh = m[1] !== S.house(); S.setHouse(m[1]); history.replaceState(null, '', location.pathname); return fresh; }
addEventListener('hashchange', () => { if (joinFromLink()) location.reload(); });
joinFromLink();
S.start(render, setStatus);
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');
