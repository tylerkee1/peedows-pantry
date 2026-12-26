// One place for reading and writing items. Works on this phone alone until Firebase is configured
// and a household code is entered; after that every phone with the code sees the same items.
import { firebaseConfig } from './config.js';
const FB = 'https://www.gstatic.com/firebasejs/12.6.0/';
const K = 'stocked-items-v1', HK = 'stocked-house', MK = 'stocked-moved';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export const inc = n => ({ __inc: n });
const isInc = v => typeof v?.__inc === 'number';
export const canSync = !!firebaseConfig;
export const house = () => get(HK) || '';
export const codeFrom = s => { const m = String(s).trim().match(/(?:join=)?([A-Za-z0-9]{20,64})\/?$/); return m ? m[1] : ''; };
export const setHouse = c => put(HK, c);

let items = new Map(), remote = null, changed = () => {}, status = () => {};
export const all = () => [...items].map(([id, d]) => ({ id, ...d }));
export const one = id => items.has(id) ? { id, ...items.get(id) } : null;
const loadLocal = () => { try { return new Map(JSON.parse(get(K) || '[]')); } catch { return new Map(); } };
const saveLocal = () => { try { localStorage.setItem(K, JSON.stringify([...items])); } catch { status('full'); } };
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(36).padStart(2, '0')).join('');
const applyTo = (cur, f) => { const o = { ...cur }; for (const [k, v] of Object.entries(f)) o[k] = isInc(v) ? (o[k] || 0) + v.__inc : v; return o; };

export async function start(onChange, onStatus) {
  changed = onChange; status = onStatus;
  if (!canSync || !house()) { items = loadLocal(); status('local'); changed(); return; }
  status('connecting');
  try {
    const [{ initializeApp }, fs] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-firestore.js')]);
    const app = initializeApp(firebaseConfig);
    const db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
    const col = fs.collection(db, 'households', house(), 'items');
    remote = { fs, col };
    fs.onSnapshot(col, { includeMetadataChanges: true }, s => {
      items = new Map(s.docs.map(d => [d.id, d.data()]));
      status(s.metadata.fromCache ? 'offline' : 'synced');
      if (!s.metadata.fromCache) moveLocal();
      changed();
    }, e => status(e.code === 'permission-denied' ? 'denied' : 'error'));
  } catch (e) { console.error(e); items = loadLocal(); remote = null; status('error'); changed(); }
}
// Things added on this phone before it joined are copied up once, skipping what the household already has.
function moveLocal() {
  if (get(MK) === house()) return; put(MK, house());
  const have = [...items.values()], names = new Set(have.map(i => i.name.toLowerCase())), codes = new Set(have.flatMap(i => i.codes || []));
  for (const [id, d] of loadLocal()) if (!names.has(d.name.toLowerCase()) && !(d.codes || []).some(c => codes.has(c))) set(id, d);
}
const fail = e => { console.error(e); status(e.code === 'permission-denied' ? 'denied' : 'error'); };
export function set(id, data) {
  const { id: _, ...d } = data;
  if (remote) remote.fs.setDoc(remote.fs.doc(remote.col, id), d).catch(fail);
  else { items.set(id, d); saveLocal(); changed(); }
}
export function add(data) { const id = newId(); set(id, data); return id; }
export function patch(id, f) {
  f = { ...f, updated: Date.now() };
  if (remote) {
    const o = {}; for (const [k, v] of Object.entries(f)) o[k] = isInc(v) ? remote.fs.increment(v.__inc) : v;
    remote.fs.updateDoc(remote.fs.doc(remote.col, id), o).catch(fail);
  } else if (items.has(id)) { items.set(id, applyTo(items.get(id), f)); saveLocal(); changed(); }
}
export function remove(id) {
  if (remote) remote.fs.deleteDoc(remote.fs.doc(remote.col, id)).catch(fail);
  else { items.delete(id); saveLocal(); changed(); }
}
