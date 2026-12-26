// Turns a pasted grocery cart or order email into a list of items to check.
const UNIT = '(?:fl\\.? ?oz|oz|ounces?|lbs?|pounds?|ct|count|gal(?:lon)?s?|qt|pt|pk|pack|ml|l|liters?|g|kg|each|ea|bunch|dozen)';
const SIZE = new RegExp(`(?:^|[\\s,(-]+)((?:\\d+ ?x ?)?\\d+(?:\\.\\d+)? ?-?${UNIT}(?:\\.)?(?: ?(?:x|/) ?\\d+ ?${UNIT}?)?)\\)?\\s*$`, 'i');
const JUNK = /^(sub ?total|total|tax|taxes|tip|delivery|pickup|shipping|service fee|bag fee|fees?|savings?|you saved?|discount|coupon|promo|add to|remove|save for|sold by|shipped|arriv|estimated|order|checkout|continue|view|edit|replace|substitut|allow|no substitut|best match|find |shop |qty|quantity|price|was |now |rollback|reduced|final cost|weight|multipack|size:|flavor|color|each\b|per |items?\b|\d+ items?|cart|your |hi |hello|thank|payment|visa|mastercard|address|deliver|free |snap|ebt|in stock|out of stock|low stock|actual|current price|return|unavailable|shopped|review|buy again|gift|nutrition|write a|help|contact|unsubscribe|https?:|www\.)/i;
const NUMQ = /^(?:(?:qty|quantity|count)\s*:?\s*(\d{1,2})|(\d{1,2})\s*[x×]?|[x×]\s*(\d{1,2})|(\d{1,2})\s*[x×]\s*\$?[\d.,]+.*)$/i;
export function guess(name) {
  const s = name.toLowerCase();
  if (/\b(vodka|gin|tequila|mezcal|rum|bourbon|whiske?y|scotch|brandy|cognac|liqueur|vermouth|triple sec|cointreau|kahlua|baileys|aperol|campari|amaretto|schnapps|absinthe|bitters|sake|soju|wine|champagne|prosecco|cava|cabernet|merlot|pinot|chardonnay|sauvignon|riesling|zinfandel|malbec|moscato|sangria)\b/.test(s) && !/vinegar|sauce|ice cream|gelato|cake|vanilla|marinade|glaze|chips|jerky|chicken|salmon|pork|cheese|cookies?|glasses|cooking wine|gummies|raisin|extract|candy|chocolate/.test(s)) return 'liquor';
  if (/\bfrozen\b|ice cream|popsicle|gelato|sorbet|ice pops?|tater tots|pizza rolls|uncrustables|eggo|\bice\b/.test(s)) return 'freezer';
  if (/peanut butter|almond butter|nut butter|broth|stock\b|soup|canned|\bcans?\b|crackers?|macaroni|\bmac (?:&|and|n)|chips|cookies?|cereal|granola|\bbars?\b|powder|dried|\bmix\b|seasoning|noodles|pasta|rice|beans|flour|sugar|\boil\b|vinegar|coconut milk|evaporated|condensed|tuna|spice|coffee beans|syrup|candy|chocolate|paper|soap|detergent|foil|garlic powder|onion powder/.test(s) && !/chocolate milk|green beans/.test(s)) return 'pantry';
  if (/milk|cheese|yogurt|butter|cream|eggs?\b|chicken|beef|pork|turkey|bacon|sausage|ham\b|steak|salmon|shrimp|fish|deli|hummus|tofu|juice|lettuce|spinach|kale|salad|berries|strawberr|blueberr|raspberr|grapes|apples?\b|lemons?|limes?|oranges?|carrots?|celery|broccoli|cauliflower|peppers?\b|cucumber|zucchini|mushroom|cilantro|parsley|basil|herbs|green beans|asparagus|avocado|tomato(es)?\b(?! (sauce|paste))|salsa|kombucha|creamer|ranch|mayo|tortillas|dough|guacamole/.test(s)) return 'fridge';
  return 'pantry';
}
export function parseOrder(text) {
  const out = []; let last = null, next = 0;
  for (let line of String(text).split(/\r?\n/)) {
    line = line.replace(/^[\s•*·\-–☐✓]+/, '').replace(/\s+/g, ' ').trim(); if (!line) continue;
    let loc = ''; const at = line.match(/\s*\|\s*(fridge|freezer|pantry|liquor)\s*$/i); if (at) { loc = at[1].toLowerCase(); line = line.slice(0, at.index).trim(); }
    const q = line.match(NUMQ);
    if (q) { const n = +(q[1] || q[2] || q[3] || q[4]); if (n > 0) { if (last && !last.set) { last.qty = n; last.set = true; } else next = n; } continue; }
    if (JUNK.test(line)) continue;
    line = line.replace(/(?:\s|^)[-–@]?\s*\$\s?\d[\d,]*(?:\.\d+)?(?:\s?\/\s?\w+| ?(?:each|ea))?/gi, ' ').replace(/\s\d+(?:\.\d+)?\s?¢(?:\/\S+(?: oz)?)?/g, ' ').trim();
    let qty = 0, m;
    if (m = line.match(/^(\d{1,2})\s*[x×]\s+(.+)/i) || line.match(/^(\d{1,2})\s+(?!(?:ct|oz|lb|pk|pack|count|gal|%)\b)([A-Za-z].+)/)) { qty = +m[1]; line = m[2]; }
    else if (m = line.match(/^(.+?)[\s,(]+(?:qty:?\s*|[x×]\s?)(\d{1,2})\)?$/i)) { qty = +m[2]; line = m[1]; }
    let size = ''; if (m = line.match(SIZE)) { size = m[1].trim(); line = line.slice(0, m.index); }
    const name = line.replace(/[\s,;:(–-]+$/, '').trim();
    if (name.length < 3 || name.length > 160 || !/[a-z]{3}/i.test(name)) continue;
    last = { name: name.slice(0, 80), size: size.slice(0, 40), qty: Math.min(99, qty || next || 1), loc: loc || guess(name), set: !!(qty || next) }; next = 0;
    out.push(last);
  }
  const by = new Map(); // the same line twice (a photo caption and the title, say) is one item
  for (const { set, ...i } of out) { const k = `${i.name}|${i.size}`.toLowerCase(), h = by.get(k); if (!h) by.set(k, i); else h.qty = Math.max(h.qty, i.qty); }
  return [...by.values()];
}
