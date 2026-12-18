// Packs assets/price-model/*.csv into lib/priceModelCsv.ts. Run: node scripts/generate-price-model.js
// The standard products' names and prices are looked up by EAN in the cashier's
// export (nutid-external-API), so that repo must sit next to this one.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const CASHIER_EXPORT = path.join(
  root,
  '../nutid-external-API/output/json/con-store/cykel_o_natur_alla_artiklar.json'
);
const FILES = {
  parts: 'parts',
  actions: 'actions',
  prices: 'prices',
  standardProducts: 'standard_products',
  packages: 'packages',
  addOns: 'add_ons',
  conditions: 'conditions',
  requirements: 'requirements',
};

const csv = Object.fromEntries(
  Object.entries(FILES).map(([key, file]) => [
    key,
    fs.readFileSync(path.join(root, 'assets/price-model', `${file}.csv`), 'utf8').trim(),
  ])
);

const [header, ...rows] = csv.standardProducts.split('\n');
const eanColumn = header.split(',').indexOf('ean');
const eans = new Set(rows.map((row) => row.split(',')[eanColumn].trim()));

const cashierProducts = {};
for (const item of JSON.parse(fs.readFileSync(CASHIER_EXPORT, 'utf8')).mappedItems) {
  if (!eans.has(item.ean)) continue;
  cashierProducts[item.ean] = {
    name: item.name.replace(/\s+/g, ' ').replace(/,\s*$/, '').trim(),
    price: item.sellPrice,
    articleNumber: item.articleNumber,
  };
}
const missing = [...eans].filter((ean) => !cashierProducts[ean]);
if (missing.length > 0) throw new Error(`Not in the cashier's export: ${missing.join(', ')}`);

const body = Object.entries(csv)
  .map(([key, text]) => `  ${key}: \`${text}\`,`)
  .join('\n');
fs.writeFileSync(
  path.join(root, 'lib/priceModelCsv.ts'),
  `// Auto-generated from assets/price-model/*.csv and the cashier's export — run node scripts/generate-price-model.js
export const PRICE_MODEL_CSV = {
${body}
};

/** The standard products in the cashier, by EAN. */
export const CASHIER_PRODUCTS: Record<
  string,
  { name: string; price: number; articleNumber: string }
> = ${JSON.stringify(cashierProducts, null, 2)};
`
);
