// The drawn kitchen on the home screen, and the shelves behind each door.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const R = (x, y, w, h, f, r = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${o}/>`;
const mug = (x, y, c, h = 19) => `<path d="M${x + 1} ${y - h + 5}h-4q-3 0-3 4t3 5h4" fill="none" stroke="${c}" stroke-width="2.6"/>` + R(x, y - h, 17, h, c, 3) + R(x + 12, y - h, 5, h, '#0002', 2);
const rose = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#c8232c"/><path d="M${x - 4} ${y}q4-6 8 0q-4 5-6 0" fill="none" stroke="#86101a" stroke-width="1.4"/>`;
const cup = (x, w) => R(x, 6, w, 48, '#1b5672', 2) + R(x + 7, 13, w - 14, 34, '#144459', 1) + R(x + 9, 15, w - 18, 30, '#22637f', 1);
const SCENE = `<svg viewBox="0 0 390 430" aria-hidden="true"><defs>
<linearGradient id="st" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#a3a19e"/><stop offset=".3" stop-color="#d3d0cb"/><stop offset=".52" stop-color="#96938f"/><stop offset="1" stop-color="#c9b79f"/></linearGradient>
<linearGradient id="hd"><stop offset="0" stop-color="#f1efeb"/><stop offset="1" stop-color="#aaa59d"/></linearGradient>
<pattern id="ra" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#cfa468"/><path d="M0 1h5M1 0v5" stroke="#e6c48c" stroke-width="1.3"/><rect x="2.6" y="2.6" width="1.6" height="1.6" fill="#8a6234"/></pattern></defs>
${R(0, 0, 390, 372, '#ece3d2')}${R(0, 362, 390, 10, '#fbf7ee')}${R(0, 372, 390, 58, '#a37348')}<path d="M0 391h390M0 411h390M70 372v19M250 372v19M150 391v20M330 391v20M40 411v19M220 411v19" stroke="#835733" stroke-width="1.4"/>
${R(8, 0, 188, 60, '#164a63')}${R(12, 6, 180, 48, '#0f3344', 2)}${[[20, '#7a3b1d'], [36, '#cfe0df'], [52, '#b9772c'], [68, '#2f5b3a'], [112, '#5b1a26'], [128, '#d9b25a'], [144, '#2f5b3a'], [160, '#cfe0df'], [176, '#7a3b1d']].map(([x, c]) => R(x, 26, 10, 26, c, 2) + R(x + 3, 14, 4, 14, c, 1) + R(x, 35, 10, 9, '#fbf4e6')).join('')}<g class="door" id="d-liq-l">${cup(12, 88)}${R(91, 18, 3.5, 24, '#d8aa4e', 2)}</g><g class="door" id="d-liq-r">${cup(104, 88)}${R(109, 18, 3.5, 24, '#d8aa4e', 2)}</g>
<ellipse cx="102" cy="386" rx="92" ry="6" fill="#0003"/>${R(18, 70, 168, 314, '#24262a', 4)}
${R(23, 75, 66, 292, '#cfe4f1')}<path d="M23 135h66M23 195h66M23 255h66M23 315h66" stroke="#8fb4cb" stroke-width="3"/>
${R(94, 75, 87, 292, '#fdfbf2')}<path d="M94 135h87M94 195h87M94 255h87" stroke="#b9cdd2" stroke-width="3"/>${R(98, 320, 79, 42, '#d9e8ea', 3)}
<g class="door" id="d-freezer">${R(19, 71, 71, 298, 'url(#st)', 4)}${R(28, 184, 47, 68, '#17181b', 3)}${R(33, 189, 37, 20, '#2f3238', 2)}${R(33, 213, 37, 34, '#050506', 2)}${R(38, 216, 10, 12, '#4a4e55', 2)}${R(55, 216, 10, 12, '#4a4e55', 2)}<circle cx="42" cy="199" r="1.6" fill="#ff5a4a"/>${R(80, 128, 6, 180, 'url(#hd)', 3)}</g>
<g class="door" id="d-fridge">${R(92, 71, 93, 298, 'url(#st)', 4)}${R(96, 128, 6, 180, 'url(#hd)', 3)}${R(166, 80, 12, 12, '#d9d9d9', 3)}</g>
${R(24, 371, 156, 10, '#111')}<path d="M28 374h148M28 378h148" stroke="#3a3a3a"/>
${R(207, 84, 52, 74, '#b98a35', 2)}${R(211, 88, 44, 66, '#fffdf6')}<g fill="#1b1b1b" font-family="Gabarito,sans-serif" font-weight="700" text-anchor="middle"><text x="233" y="103" font-size="10.5">BRUNCH</text><text x="233" y="114" font-size="11" font-style="italic">Club</text></g><path d="M224 146l3-14h11l3 14zM226 131l3-7h7l3 7zM241 128q6 2 3 12" fill="#1b1b1b"/>
<path d="M280 72v84M378 72v84" stroke="#fff" stroke-width="3"/>${R(278, 109, 102, 5, '#d9b98a')}${R(278, 151, 102, 5, '#d9b98a')}
${mug(286, 109, '#8f7a4a', 23)}${mug(306, 109, '#fbfaf6')}${mug(325, 109, '#264a86')}${mug(343, 109, '#ef8f82', 26)}${mug(361, 109, '#6e3b22', 26)}${mug(288, 151, '#8076a3')}${mug(311, 151, '#f3c531')}${mug(334, 151, '#fbfaf6')}<path d="M339 143l4-5 4 5-4 5z" fill="#c8232c"/>${mug(357, 151, '#e9612c')}
<ellipse cx="292" cy="386" rx="96" ry="5" fill="#0003"/>${R(203, 232, 8, 154, '#d9b483')}${R(373, 232, 8, 154, '#c69c69')}${R(210, 236, 164, 124, '#6d4a2a')}${R(210, 294, 164, 5, '#e3c08d')}
<g class="door" id="d-left">${R(210, 236, 84, 122, '#ddb986')}${R(214, 240, 76, 114, 'url(#ra)')}${R(212, 290, 4, 13, '#b98a35', 1)}</g>
<g class="door" id="d-pantry">${R(290, 236, 84, 122, '#ebca9a')}${R(295, 241, 74, 112, 'url(#ra)')}${R(367, 290, 4, 13, '#b98a35', 1)}</g>
${R(203, 356, 178, 6, '#e3c08d')}${R(199, 225, 186, 11, '#ecCd9f', 1)}${R(199, 233, 186, 3, '#b98f5c')}
<path d="M217 200q-4 12 7 25h16q11-13 7-25q-15-7-30 0z" fill="#d0252d"/><path d="M216 201q16-16 32 0l-7 1-3 6-6-6-6 6-4-6z" fill="#58612c"/><path d="M232 194q-2-8 4-7" stroke="#58612c" stroke-width="3" fill="none"/><path d="M224 211v2M232 214v2M240 211v2M228 220v2M236 220v2" stroke="#ffd0b8" stroke-width="1.6"/>
<ellipse cx="288" cy="222" rx="30" ry="5" fill="#1f7a43"/><ellipse cx="288" cy="220" rx="28" ry="3.6" fill="#efe9da"/>${R(268, 188, 11, 32, '#b9bcc0', 3)}${R(297, 188, 11, 32, '#8e9196', 3)}${R(279, 186, 18, 34, '#18191c', 2)}<path d="M277 192v-8q11-16 22 0v8z" fill="#c9ccd1"/><path d="M280 184q5-8 9-8" stroke="#fff" stroke-width="2" fill="none"/>${R(322, 199, 13, 26, '#1d1e21', 2)}${R(322, 196, 13, 6, '#b9bcc0', 2)}
<path d="M352 202l-3-16M358 202v-20M364 202l5-15" stroke="#2f6137" stroke-width="2"/>${rose(348, 184)}${rose(358, 176)}${rose(369, 184)}${rose(355, 189)}${rose(364, 190)}<path d="M345 201h26q-3 4 1 9v15h-28v-15q4-5 1-9z" fill="#f1e8d7"/><path d="M366 201h5q-3 4 1 9v15h-7z" fill="#d4c6ac"/></svg>`;
export const place = k => k === 'liquor' ? 'liquor cabinet' : k;
export const scene = n => `<div class="scene" id="scene">${SCENE}${Object.entries({ liquor: 'Liquor', freezer: 'Freezer', fridge: 'Fridge', pantry: 'Pantry' }).map(([k, v]) => `<button class="open-${k}" data-open="${k}" aria-label="Open the ${place(k)}, ${n[k]} ${n[k] === 1 ? 'item' : 'items'}"><span>${v}<b>${n[k]}</b></span></button>`).join('')}</div>`;

export const safeImg = s => /^(https:\/\/images\.openfoodfacts\.org\/[\w./%-]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(s || '') ? s : '';
const HUES = ['#b9442f', '#1b5672', '#c08a45', '#5d7f5f', '#3d8291', '#c46a42'];
export function pic(i) {
  const s = safeImg(i.img); if (s) return `<img src="${esc(s)}" alt="" loading="lazy">`;
  let h = 0; for (const c of i.name || '?') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<i class="pack k${h % 3}" style="background:${HUES[h % 6]}"><em>${esc((i.name || '?').trim().slice(0, 1).toUpperCase())}</em></i>`;
}
export const full = i => Math.min(100, Math.max(1, i.full || 100));
export const bar = i => full(i) < 100 ? `<span class="fill" role="img" aria-label="${full(i)}% full"><i style="width:${full(i)}%"></i></span><span class="pct">${full(i)}%</span>` : '';
export function inside(loc, items, warn) {
  const cols = innerWidth > 640 ? 5 : 3, min = { fridge: 4, freezer: 4, pantry: 2, liquor: 2 }[loc], n = Math.max(min, Math.ceil(items.length / cols));
  const cell = i => i ? `<button class="p" data-id="${esc(i.id)}" data-do="edit"><span class="pic">${pic(i)}${i.qty > 1 ? `<b class="n">×${i.qty}</b>` : ''}</span><span class="tag"><strong>${esc(i.name)}</strong>${warn(i)}<span class="lvl">${bar(i)}</span></span></button>` : '<div class="p"><span class="pic"></span><span class="tag"></span></div>';
  return `<div class="inside ${loc}" style="--c:${cols}">${Array.from({ length: n * cols }, (_, k) => cell(items[k])).join('')}</div>`;
}
