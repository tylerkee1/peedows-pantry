// Camera scanning and product lookup.
import { guess } from './order.js';
const LIB = 'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.min.js';
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
let det;
export const checkOk = c => { const d = [...c].map(Number), k = d.pop(); return (10 - d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0) % 10) % 10 === k; };
function expandE(c) { // the short UPC on small packages, back to its full 12 digits
  const s = c[0], b = c.slice(1, 7), k = c[7], l = b[5];
  const m = '012'.includes(l) ? b.slice(0, 2) + l + '0000' + b.slice(2, 5) : l === '3' ? b.slice(0, 3) + '00000' + b.slice(3, 5) : l === '4' ? b.slice(0, 4) + '00000' + b[4] : b.slice(0, 5) + '0000' + l;
  return s + m + k;
}
// The same package can read as 12 or 13 digits depending on the phone, so everything is stored one way.
export function normal(raw, format) {
  let c = String(raw).replace(/\D/g, '');
  if (format === 'upc_e' && c.length === 8) c = expandE(c);
  if (c.length === 8) { if (checkOk(c)) return c; if (!format && '01'.includes(c[0])) c = expandE(c); }
  return (c.length === 12 || c.length === 13) && checkOk(c) ? c.padStart(13, '0') : '';
}
export async function detector() {
  if (det) return det;
  if ('BarcodeDetector' in window) try {
    const f = await BarcodeDetector.getSupportedFormats();
    if (f.includes('ean_13') && f.includes('upc_e')) return det = new BarcodeDetector({ formats: FORMATS.filter(x => f.includes(x)) });
  } catch {}
  if (!window.BarcodeDetectionAPI) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('scanner-load')); }; document.head.append(s); });
  return det = new BarcodeDetectionAPI.BarcodeDetector({ formats: FORMATS });
}
export async function openCamera(video, onCode, onError) {
  let live = true, last = '', hits = 0, held = '', seen = 0;
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  const track = stream.getVideoTracks()[0];
  const stop = () => { live = false; stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  try { video.srcObject = stream; await video.play(); } catch (e) { stop(); throw e; }
  let paused = false, d;
  const tick = async () => {
    if (!live) return;
    if (!paused && video.readyState >= 2) try {
      const r = (await d.detect(video)).map(b => normal(b.rawValue, b.format)).find(Boolean), now = Date.now();
      if (live && !paused) {
        if (r) { hits = r === last ? hits + 1 : 1; last = r; }
        if (held && r === held) seen = now; else if (held && now - seen > 1200) held = ''; // take it away, then scan again to count another
        if (r && hits >= 2 && r !== held) { held = r; seen = now; onCode(r); }
      }
    } catch (e) { console.warn(e); }
    setTimeout(tick, 90);
  };
  detector().then(x => { d = x; tick(); }).catch(e => { if (live) onError(e); });
  return { stop, pause: v => { paused = v; seen = Date.now(); }, torch: track.getCapabilities?.().torch ? on => track.applyConstraints({ advanced: [{ torch: on }] }) : null };
}
export function locFrom(c, name) { // Open Food Facts categories when it has them, otherwise the name
  if (!c) return guess(name);
  if (/en:(wines|red-wines|white-wines|rose-wines|sparkling-wines|champagnes|spirits|hard-liquors|distilled-beverages|liqueurs|whisk(y|ies|ey|eys)|vodkas?|rums?|gins?|tequilas?|brandies|cognacs|vermouths)\b/.test(c) && !/vinegar|sauces/.test(c)) return 'liquor';
  return /frozen|ice-cream/.test(c) ? 'freezer'
    : /canned|uht|powder|dried|shelf-stable/.test(c) ? 'pantry'
    : /milks|yogurt|cheeses|butters|creams|eggs|meats|sausage|hams|fresh|refrigerated|tofu|hummus|juices|deli|salad-dressings/.test(c) && !/plant-based-milks|cookies|chocolate|nut-butters|peanut-butters|creamers/.test(c) ? 'fridge' : guess(name);
}
export const title = s => s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase()) : s;
export async function lookup(code) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 7000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,product_name_en,brands,quantity,categories_tags,image_front_small_url`, { signal: ac.signal });
    if (r.status === 404) return { found: false };
    if (!r.ok) return { found: false, error: true };
    const p = (await r.json()).product; if (!p) return { found: false };
    const name = title((p.product_name || p.product_name_en || '').trim()), loc = locFrom((p.categories_tags || []).join(' '), name);
    return { found: !!name, name, brand: (p.brands || '').split(',')[0].trim(), size: (p.quantity || '').trim(), img: p.image_front_small_url || '', loc };
  } catch { return { found: false, error: true }; } finally { clearTimeout(t); }
}
