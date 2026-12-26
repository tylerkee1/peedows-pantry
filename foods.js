// Finding a food by name: everyday basics built in, brands from Open Food Facts (the same source as Kettle).
// Only the search words are sent.
import { normal, locFrom, title } from './barcode.js';
const RAW = {
  fridge: 'Milk, whole|Milk, 2%|Milk, skim|Chocolate milk|Half and half|Heavy cream|Coffee creamer|Eggs|Egg whites|Butter|Cream cheese|Sour cream|Greek yogurt|Yogurt|Cottage cheese|Cheddar cheese|Shredded cheese|Mozzarella|Parmesan|Feta|American cheese|String cheese|Chicken breast|Chicken thighs|Ground beef|Ground turkey|Steak|Pork chops|Salmon|Tilapia|Bacon|Sausage|Deli turkey|Ham|Hot dogs|Tofu|Hummus|Guacamole|Salsa|Lettuce|Salad greens|Spinach|Kale|Broccoli|Cauliflower|Green beans|Asparagus|Brussels sprouts|Carrots|Celery|Cucumber|Bell peppers|Mushrooms|Zucchini|Cabbage|Corn on the cob|Green onions|Cilantro|Parsley|Basil|Ginger|Jalapeños|Apples|Oranges|Lemons|Limes|Grapes|Strawberries|Blueberries|Raspberries|Orange juice|Apple juice|Ranch dressing|Ketchup|Mustard|Mayonnaise|Barbecue sauce|Hot sauce|Soy sauce|Pickles|Jam|Maple syrup|Tortillas|Soda|Sparkling water|Beer|Leftovers',
  freezer: 'Ice cream|Frozen peas|Frozen corn|Frozen broccoli|Frozen berries|Frozen fries|Frozen pizza|Frozen waffles|Frozen chicken nuggets|Frozen shrimp|Frozen vegetables|Frozen burritos|Popsicles|Ice',
  pantry: 'Bananas|Avocados|Tomatoes|Potatoes|Sweet potatoes|Onions|Garlic|White rice|Brown rice|Quinoa|Oats|Pasta|Spaghetti|Mac & cheese|Ramen|Bread|Whole wheat bread|Bagels|English muffins|Hamburger buns|Cereal|Cheerios|Granola|Granola bars|Protein bars|Pancake mix|Flour|Sugar|Brown sugar|Baking powder|Baking soda|Vanilla extract|Chocolate chips|Honey|Peanut butter|Almond butter|Almonds|Peanuts|Cashews|Walnuts|Trail mix|Raisins|Chia seeds|Black beans|Chickpeas|Kidney beans|Lentils|Canned corn|Canned tomatoes|Tomato paste|Tomato sauce|Pasta sauce|Canned tuna|Chicken broth|Beef broth|Canned soup|Coconut milk|Olive oil|Vegetable oil|Cooking spray|Vinegar|Balsamic vinegar|Salt|Black pepper|Garlic powder|Onion powder|Paprika|Chili powder|Cumin|Cinnamon|Italian seasoning|Taco seasoning|Coffee|Coffee pods|Tea|Hot chocolate|Protein powder|Protein shakes|Gatorade|Bottled water|Tonic water|Club soda|Tortilla chips|Potato chips|Crackers|Pretzels|Popcorn|Rice cakes|Beef jerky|Cookies|Dark chocolate|Candy|Paper towels|Foil|Trash bags|Dish soap',
  liquor: 'Vodka|Gin|Tequila|Mezcal|White rum|Dark rum|Spiced rum|Bourbon|Whiskey|Rye whiskey|Scotch|Brandy|Cognac|Triple sec|Cointreau|Amaretto|Coffee liqueur|Irish cream|Elderflower liqueur|Aperol|Campari|Sweet vermouth|Dry vermouth|Bitters|Simple syrup|Grenadine|Red wine|White wine|Rosé wine|Sparkling wine|Champagne|Prosecco|Port wine|Sake',
};
const BASICS = Object.entries(RAW).flatMap(([loc, s]) => s.split('|').map(name => ({ name, loc })));
const wordsOf = q => q.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}%&]+/gu) || [];
export function basics(q) {
  const w = wordsOf(q); if (!w.length) return [];
  const rank = n => n.startsWith(w[0]) ? 0 : 1;
  return BASICS.filter(f => { const p = wordsOf(f.name); return w.every(x => p.some(y => y.startsWith(x))); }).sort((a, b) => rank(a.name.toLowerCase()) - rank(b.name.toLowerCase()) || a.name.length - b.name.length).slice(0, 6);
}
const FIELDS = 'code,product_name,brands,quantity,categories_tags,image_front_small_url,completeness,unique_scans_n', cache = new Map();
async function json(url, signal) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 9000), stop = () => ac.abort(); signal.addEventListener('abort', stop);
  try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); signal.removeEventListener('abort', stop); }
}
async function products(q, signal) {
  const e = encodeURIComponent(q);
  try { return (await json(`https://search.openfoodfacts.org/search?q=${e}&page_size=40&langs=en&fields=${FIELDS}`, signal)).hits || []; }
  catch (x) { if (signal.aborted) throw x; return (await json(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${e}&json=1&page_size=30&fields=${FIELDS}`, signal)).products || []; }
}
export async function search(q, signal) {
  const key = wordsOf(q).join(' '), w = key.split(' '); if (cache.has(key)) return cache.get(key);
  let list = await products(key, signal);
  if (list.length < 8 && w.length > 2) list = list.concat(await products(w.slice(0, -1).join(' '), signal).catch(() => []));
  const best = new Map(); // many people upload the same product: keep the most complete copy
  list.forEach((p, i) => {
    let name = title(String(p.product_name || '').replace(/\s+/g, ' ').trim()).slice(0, 80); if (!name) return;
    const brand = title(String((Array.isArray(p.brands) ? p.brands[0] : (p.brands || '').split(',')[0]) || '').replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').replace(/(\w{2,}) s\b/gi, "$1's").trim()).slice(0, 60), text = `${brand} ${name}`.toLowerCase();
    const f = { name, brand, size: String(p.quantity || '').trim().slice(0, 40), img: p.image_front_small_url || '', code: normal(p.code), loc: locFrom((p.categories_tags || []).join(' '), name) };
    f.score = w.filter(x => text.includes(x)).length * 10 + (f.img ? 2 : 0) + (f.size ? .5 : 0) + (/^0\d{12}$/.test(f.code) ? 1.5 : 0) + (+p.completeness || 0) + Math.log10(1 + (+p.unique_scans_n || 0)) - i * .03;
    const k = text.replace(/[^\p{L}\p{N}]+/gu, ' '), c = best.get(k); if (!c || f.score > c.score) best.set(k, f);
  });
  const out = [...best.values()].sort((a, b) => b.score - a.score).slice(0, 25); cache.set(key, out); return out;
}
