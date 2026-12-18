import { BikeData } from './bikeAnalysis';
import { bikeLabel } from './bikeLabels';
import { CASHIER_PRODUCTS, PRICE_MODEL_CSV } from './priceModelCsv';
import { ItemKind, PriceItem, Product, Side, StandardProduct, Task, uid } from './types';

// The price model lives in assets/price-model/*.csv (see README). No field is quoted.

type CsvRow = Record<string, string>;

function parseCsv(csv: string): CsvRow[] {
  const [header, ...lines] = csv.split('\n');
  const columns = header.split(',').map((column) => column.trim());
  return lines
    .filter((line) => line.trim())
    .map((line) => {
      const cells = line.split(',');
      return Object.fromEntries(columns.map((column, i) => [column, (cells[i] ?? '').trim()]));
    });
}

/** "gears=hub;electric=yes" → { gears: 'hub', electric: 'yes' }. */
function parseConditions(text: string): Record<string, string> {
  return Object.fromEntries(
    text
      .split(';')
      .filter(Boolean)
      .map((pair) => pair.split('=').map((part) => part.trim()) as [string, string])
  );
}

export type PricePart = {
  id: string;
  parentId: string | null;
  name: string;
  /** "front:front-rim|rear:rear-rim" → side-tagged inspection checklist ids. */
  inspectionItems: { side: string | null; id: string }[];
  /** Product search groups (Bidex category codes) the part's products are in; empty = any group. */
  bidexCodes: string[];
  /** Other words staff search for; an actionId limits one to that action's rows. */
  nicknames: { actionId: string | null; name: string }[];
};

export const PARTS: PricePart[] = parseCsv(PRICE_MODEL_CSV.parts).map((row) => ({
  id: row.part_id,
  parentId: row.parent_id || null,
  name: row.name,
  inspectionItems: row.inspection_items
    .split('|')
    .filter(Boolean)
    .map((item) => {
      const [side, id] = item.includes(':') ? item.split(':') : [null, item];
      return { side, id };
    }),
  bidexCodes: row.bidex_codes.split('|').filter(Boolean),
  nicknames: row.nicknames
    .split('|')
    .filter(Boolean)
    .map((nickname) => {
      const [actionId, name] = nickname.includes(':') ? nickname.split(':') : [null, nickname];
      return { actionId, name };
    }),
}));

const PART_BY_ID = new Map(PARTS.map((part) => [part.id, part]));

/** The part, when its products have a group of their own in the product search. */
export function searchPart(partId: string | undefined): PricePart | undefined {
  const part = partId ? PART_BY_ID.get(partId) : undefined;
  return part?.bidexCodes.length ? part : undefined;
}

export const ACTION_NAMES = new Map(
  parseCsv(PRICE_MODEL_CSV.actions).map((row) => [row.action_id, row.name])
);

/** "brake_type=disc" → "skivbroms". */
const CONDITION_LABELS = new Map(
  parseCsv(PRICE_MODEL_CSV.conditions).map((row) => [row.condition, row.label])
);

/** The part's top-level ancestor (or the part itself). */
export function topPart(partId: string): PricePart | undefined {
  let part = PART_BY_ID.get(partId);
  while (part?.parentId) part = PART_BY_ID.get(part.parentId);
  return part;
}

/** { gears: 'hub|none' } → ["navväxel/oväxlad"]. */
export function conditionLabels(conditions: Record<string, string>): string[] {
  return Object.entries(conditions).map(([key, value]) =>
    value
      .split('|')
      .map((option) => CONDITION_LABELS.get(`${key}=${option}`) ?? `${key}=${option}`)
      .join('/')
  );
}

/** Conditions that describe the whole bike; a known bike hides rows that don't fit. */
const BIKE_CONDITIONS = ['gears', 'electric', 'bike_type'];

/** Standard products belong to part + action and apply to all its rows their conditions fit. */
const STANDARD_PRODUCTS = new Map<string, StandardProduct[]>();
parseCsv(PRICE_MODEL_CSV.standardProducts).forEach((row) => {
  const key = `${row.part_id}|${row.action_id}`;
  const list = STANDARD_PRODUCTS.get(key) ?? [];
  list.push({
    ean: row.ean,
    ...CASHIER_PRODUCTS[row.ean],
    quantity: Number(row.quantity) || 1,
    auto: row.auto === 'true',
    conditions: parseConditions(row.conditions),
  });
  STANDARD_PRODUCTS.set(key, list);
});

/** The part (or nearest ancestor) whose inspection items place a row. */
function inspectionPart(partId: string | undefined): PricePart | undefined {
  let part = partId ? PART_BY_ID.get(partId) : undefined;
  while (part && part.inspectionItems.length === 0 && part.parentId) {
    part = PART_BY_ID.get(part.parentId);
  }
  return part;
}

/**
 * A row has sides when its part has front/rear inspection items and the row
 * doesn't name a side itself. A loose wheel or loose part is just one piece.
 */
function hasSides(item: PriceItem): boolean {
  const { position, mounting, item: kind } = item.conditions;
  if (position || mounting === 'loose' || kind === 'part') return false;
  return !!inspectionPart(item.partId)?.inspectionItems.some(({ side }) => side);
}

const withoutPosition = (conditions: Record<string, string>) =>
  Object.entries(conditions)
    .filter(([key]) => key !== 'position')
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join(';');

const rowKey = (item: PriceItem, conditions = item.conditions) =>
  `${item.partId}|${item.actionId}|${withoutPosition(conditions)}`;

const ALL_JOB_ITEMS: PriceItem[] = parseCsv(PRICE_MODEL_CSV.prices).map((row) => {
  const part = PART_BY_ID.get(row.part_id);
  const partName = part?.name ?? row.part_id;
  const conditions = parseConditions(row.conditions);
  // A label already in the part's name ("Navväxel (navväxel)") is left out.
  const extras = [
    ...conditionLabels(conditions).filter((label) => !partName.toLowerCase().includes(label)),
    ...(row.label ? [row.label] : []),
  ];
  const action = ACTION_NAMES.get(row.action_id) ?? row.action_id;
  return {
    kind: 'job',
    category: topPart(row.part_id)?.name ?? '',
    title: `${action} ${partName.toLowerCase()}${extras.length ? ` (${extras.join(', ')})` : ''}`,
    price: Number(row.price),
    partId: row.part_id,
    actionId: row.action_id,
    conditions,
    label: row.label || undefined,
    hasProduct: row.has_product === 'true',
    // Bike conditions are checked per bike (forBike), the others against the row's own.
    standardProducts: (STANDARD_PRODUCTS.get(`${row.part_id}|${row.action_id}`) ?? []).filter(
      (product) =>
        Object.entries(product.conditions).every(
          ([key, value]) => BIKE_CONDITIONS.includes(key) || conditions[key] === value
        )
    ),
  };
});

/**
 * Sided rows get a fram+bak price: twice the price, unless a position=both row
 * for the same part, action and conditions overrides it (Byt däck 499). The
 * override row is folded into its sided row and not listed on its own.
 */
const SIDED_KEYS = new Set(ALL_JOB_ITEMS.filter(hasSides).map((item) => rowKey(item)));
const isBothOverride = (item: PriceItem) =>
  item.conditions.position === 'both' && SIDED_KEYS.has(rowKey(item));
const BOTH_OVERRIDES = new Map(
  ALL_JOB_ITEMS.filter(isBothOverride).map((item) => [rowKey(item), item.price])
);
const JOB_ITEMS: PriceItem[] = ALL_JOB_ITEMS.filter((item) => !isBothOverride(item)).map((item) =>
  hasSides(item)
    ? { ...item, bothPrice: BOTH_OVERRIDES.get(rowKey(item)) ?? item.price * 2 }
    : item
);

export type ServicePackage = PriceItem & { covers: string[] };

export const PACKAGES: ServicePackage[] = parseCsv(PRICE_MODEL_CSV.packages).map((row) => ({
  kind: 'package',
  category: 'Service',
  title: row.name,
  price: Number(row.price),
  conditions: parseConditions(row.conditions),
  hasProduct: true,
  standardProducts: [],
  // "chain.replace" → "Byt kedja"
  covers: row.covers
    .split('|')
    .filter(Boolean)
    .map((ref) => {
      const [partId, actionId] = ref.split('.');
      const partName = PART_BY_ID.get(partId)?.name ?? partId;
      return `${ACTION_NAMES.get(actionId) ?? actionId} ${partName.toLowerCase()}`;
    }),
}));

export type AddOn = PriceItem & { note: string };

export const ADD_ONS: AddOn[] = parseCsv(PRICE_MODEL_CSV.addOns).map((row) => ({
  kind: 'add_on',
  category: 'Tillägg',
  title: row.name,
  price: Number(row.price),
  conditions: parseConditions(row.conditions),
  hasProduct: false,
  standardProducts: [],
  note: row.note,
}));

export const PRICE_LIST: PriceItem[] = [...JOB_ITEMS, ...PACKAGES, ...ADD_ONS];

const PRICE_BY_TITLE = new Map(PRICE_LIST.map((item) => [item.title, item]));

/** "fram", "bak", "fram+bak" (conditions.csv). */
export const sideLabel = (side: Side) => CONDITION_LABELS.get(`position=${side}`) ?? side;

/** "Byt slang" + rear → "Byt slang (bak)"; "Byt slang (barnvagn)" → "Byt slang (barnvagn, bak)". */
const sideTitle = (title: string, side: Side) =>
  title.endsWith(')') ? `${title.slice(0, -1)}, ${sideLabel(side)})` : `${title} (${sideLabel(side)})`;

/** The price row a task was made from, its side stripped from the title. */
function itemForTask(task: Pick<Task, 'title' | 'side'>): PriceItem | undefined {
  const exact = PRICE_BY_TITLE.get(task.title);
  if (exact || !task.side) return exact;
  const label = sideLabel(task.side);
  const base = task.title.endsWith(`, ${label})`)
    ? `${task.title.slice(0, -(label.length + 3))})`
    : task.title.replace(` (${label})`, '');
  return PRICE_BY_TITLE.get(base);
}

/** Whether the task's row needs fram/bak/fram+bak. */
export const needsSide = (task: Pick<Task, 'title' | 'side'>) =>
  itemForTask(task)?.bothPrice !== undefined;

/** bike_type values in the price model → the app's bike types. */
const BIKE_TYPES: Record<string, BikeData['bike']['bike_type']> = {
  standard: 'city bike',
  hybrid: 'hybrid bike',
  racer: 'road bike',
  cargo: 'cargo bike',
  mtb: 'mountain bike',
  kids: 'kids bike',
};

/** Whether the bike meets one bike condition; "standard|hybrid" = any of them. */
function meetsCondition(key: string, value: string, bike: BikeData['bike']): boolean {
  return value.split('|').some((option) => {
    if (key === 'gears') return option === bike.gears.back;
    if (key === 'electric') return (option === 'yes') === bike.electric;
    if (key === 'bike_type') return BIKE_TYPES[option] === bike.bike_type;
    return false;
  });
}

const fitsBike = (item: PriceItem, bike: BikeData['bike']): boolean =>
  Object.entries(item.conditions).every(
    ([key, value]) => !BIKE_CONDITIONS.includes(key) || meetsCondition(key, value, bike)
  );

/**
 * Only the standard products that fit the bike. On an unknown bike the ones
 * with conditions are left out, rather than guessed.
 */
function forBike(item: PriceItem, bike: BikeData['bike'] | null): PriceItem {
  const standardProducts = item.standardProducts.filter((product) =>
    Object.entries(product.conditions).every(
      ([key, value]) => !BIKE_CONDITIONS.includes(key) || (!!bike && meetsCondition(key, value, bike))
    )
  );
  return { ...item, standardProducts };
}

/** The standard products of the price row a task was made from that fit the bike. */
export function standardProductsFor(
  task: Pick<Task, 'title' | 'side'>,
  bike: BikeData['bike'] | null
): StandardProduct[] {
  const item = itemForTask(task);
  return item ? forBike(item, bike).standardProducts : [];
}

/** A bike type picked by hand; unset fields don't filter. */
export type BikeProfile = {
  gears?: 'hub' | 'external';
  electric?: boolean;
  bikeType?: 'standard' | 'racer' | 'cargo';
};

function fitsProfile(item: PriceItem, profile: BikeProfile): boolean {
  const { gears, electric, bike_type } = item.conditions;
  if (gears && profile.gears && !gears.split('|').includes(profile.gears)) return false;
  if (electric === 'yes' && profile.electric === false) return false;
  if (bike_type && profile.bikeType && bike_type !== profile.bikeType) return false;
  return true;
}

/** The Priser page's bike filter: label → which rows it shows. */
export const PRICE_FILTERS: { label: string; rows: () => PriceItem[] }[] = [
  { label: 'Visa utan filter', rows: () => PRICE_LIST },
  ...(
    [
      ['Elcykel', { electric: true }],
      ['Lådcykel', { bikeType: 'cargo' }],
      ['Utanpåliggande växel', { gears: 'external', electric: false, bikeType: 'standard' }],
      ['Racer / landsvägscykel', { gears: 'external', electric: false, bikeType: 'racer' }],
      ['Navväxlad cykel (ett kugg bak)', { gears: 'hub', electric: false, bikeType: 'standard' }],
    ] as [string, BikeProfile][]
  ).map(([label, profile]) => ({
    label,
    rows: () => PRICE_LIST.filter((item) => !item.conditions.item && fitsProfile(item, profile)),
  })),
  { label: 'Barnvagn', rows: () => pricesFor('trolley', null) },
  { label: 'Lös del', rows: () => pricesFor('part', null) },
  { label: 'Övrigt', rows: () => pricesFor('other', null) },
];

/**
 * The price rows that apply to what the photo shows. Nothing known yet → every
 * row. Bike: rows for other items (pram, loose part) are hidden, and a known
 * bike also hides rows whose bike conditions don't fit. Part conditions (brake
 * type, side, loose wheel …) are always shown; the mechanic or AI picks.
 */
export function pricesFor(kind: ItemKind | null, bike: BikeData['bike'] | null): PriceItem[] {
  return rowsFor(kind, bike).map((item) => forBike(item, bike));
}

function rowsFor(kind: ItemKind | null, bike: BikeData['bike'] | null): PriceItem[] {
  const effectiveKind = kind ?? (bike ? 'bike' : null);
  if (!effectiveKind) return PRICE_LIST;
  switch (effectiveKind) {
    case 'trolley':
      return PRICE_LIST.filter((item) => item.conditions.item === 'trolley');
    case 'other':
      return PRICE_LIST.filter((item) => item.partId === 'other');
    case 'part':
      return PRICE_LIST.filter(
        (item) =>
          !item.conditions.item &&
          (item.conditions.mounting === 'loose' ||
            !BIKE_CONDITIONS.some((key) => key in item.conditions))
      );
    case 'bike':
      return PRICE_LIST.filter(
        (item) => !item.conditions.item && (!bike || fitsBike(item, bike))
      );
  }
}

/**
 * Price rows in the Servicetyp;Beskrivning;Pris;Produkter format the AI prompts
 * use. Produkter: "nej" = no products, "ja" = free suggestions, otherwise the
 * row's standard products ("2 st Schwalbe Marathon | ...").
 */
export function priceCsvFor(items: PriceItem[]): string {
  const productsCell = (item: PriceItem) => {
    if (!item.hasProduct) return 'nej';
    if (item.standardProducts.length === 0) return 'ja';
    return item.standardProducts
      .map((p) => {
        const notes = [
          `fast pris ${p.price} kr`,
          p.auto ? 'läggs till automatiskt' : 'bara vid behov',
        ];
        return `${p.quantity} st ${p.name} (${notes.join(', ')})`;
      })
      .join(' | ');
  };
  // Sided rows: "299 (fram+bak 499)"; the AI sets the side, the code the title.
  const priceCell = (item: PriceItem) =>
    item.bothPrice !== undefined ? `${item.price} (fram+bak ${item.bothPrice})` : `${item.price}`;
  return [
    'Servicetyp;Beskrivning;Pris;Produkter',
    ...items.map((item) => `${item.category};${item.title};${priceCell(item)};${productsCell(item)}`),
  ].join('\n');
}

const standardProduct = (std: StandardProduct, side?: Side): Product => {
  const quantity = std.quantity * (side === 'both' ? 2 : 1);
  return {
    id: uid(),
    name: std.name,
    price: std.price,
    articleNumber: std.articleNumber,
    ean: std.ean,
    quantity: quantity > 1 ? quantity : undefined,
  };
};

/**
 * The inspection checklist ids a row fixes, from its part (or nearest ancestor
 * with any). Side-tagged ids need a side (the task's, else the row's): "fram+bak"
 * takes both, no side takes none rather than guess.
 */
function inspectionItemIdsFor(item: PriceItem, side?: Side): string[] {
  const part = inspectionPart(item.partId);
  if (!part) return [];
  const position = side ?? item.conditions.position;
  return part.inspectionItems
    .filter(({ side }) => !side || side === position || position === 'both')
    .map(({ id }) => id);
}

const autoProducts = (item: PriceItem, side?: Side) =>
  item.standardProducts.filter((p) => p.auto).map((p) => standardProduct(p, side));

/**
 * A new task for a price row picked by hand; its auto standard products come
 * along. A sided row starts without a side; the task card asks for it.
 */
export function taskFromPriceItem(item: PriceItem): Task {
  return {
    id: uid(),
    title: item.title,
    category: item.category,
    price: item.price,
    partId: item.partId,
    inspectionItemIds: inspectionItemIdsFor(item),
    products: autoProducts(item),
  };
}

/**
 * Enforces the price model on an AI-made task: the row's price, label and part;
 * no products when has_product is false; auto standard products are always
 * added, and suggestions matching a standard product get its fixed price (and
 * its quantity, unless the AI set one). Inspection ids the AI didn't give come
 * from the part.
 */
export function applyProductRules(task: Task, bike: BikeData['bike'] | null): Task {
  const row = itemForTask(task);
  if (!row) return task;
  const item = forBike(row, bike);
  // A sided row's side sets its title, price and inspection items; other rows have none.
  const side = item.bothPrice !== undefined ? task.side : undefined;
  const base: Task = {
    ...task,
    title: side ? sideTitle(item.title, side) : item.title,
    side,
    category: item.category,
    price: side === 'both' ? item.bothPrice! : item.price,
    partId: item.partId,
    inspectionItemIds: side
      ? inspectionItemIdsFor(item, side)
      : task.inspectionItemIds?.length
        ? task.inspectionItemIds
        : inspectionItemIdsFor(item),
  };
  if (!item.hasProduct) return { ...base, products: [], productChoices: undefined };
  const standard = item.standardProducts;
  if (standard.length === 0) return base;

  // By EAN (other sizes can share the name). Without one, the AI gave just the
  // name from the price list: every word of it must appear in the product name.
  const words = (text: string) => text.toLowerCase().split(/[^a-z0-9åäö]+/).filter(Boolean);
  const match = ({ name, ean }: Product) => {
    if (ean) return standard.find((p) => p.ean === ean);
    const nameWords = new Set(words(name));
    // Most specific first, so "Marathon Plus" wins over "Marathon".
    return [...standard]
      .sort((x, y) => words(y.name).length - words(x.name).length)
      .find((p) => words(p.name).every((w) => nameWords.has(w)));
  };
  const applyStandard = (product: Product): Product[] => {
    const std = match(product);
    if (!std) return [product];
    // The auto ones are added below, so the AI's copy is dropped.
    if (std.auto) return [];
    return [
      {
        ...product,
        name: std.name,
        articleNumber: std.articleNumber,
        ean: std.ean,
        quantity: product.quantity ?? (std.quantity > 1 ? std.quantity : undefined),
        price: std.price,
      },
    ];
  };
  return {
    ...base,
    products: [...autoProducts(item, side), ...task.products.flatMap(applyStandard)],
    productChoices: task.productChoices?.map((choice) => ({
      ...choice,
      options: choice.options.flatMap(applyStandard),
    })),
  };
}

/** Sets a task's side (fram/bak/fram+bak) and reprices it. */
export function setTaskSide(task: Task, side: Side, bike: BikeData['bike'] | null): Task {
  const item = itemForTask(task);
  return item ? applyProductRules({ ...task, title: item.title, side }, bike) : task;
}

/**
 * Requirements (requirements.csv): a part + action that only fits some bikes,
 * e.g. bleeding needs a hydraulic brake. A mismatch only warns; it never blocks.
 */
const REQUIREMENTS = parseCsv(PRICE_MODEL_CSV.requirements).map((row) => ({
  key: `${row.part_id}|${row.action_id}`,
  requires: row.requires.split('|').filter(Boolean),
  message: row.message,
}));

/** The conditions a bike's brake on one side meets; 'none' and unknown values meet nothing. */
const BRAKE_CONDITIONS: Record<string, string[]> = {
  'hydraulic disc': ['brake_type=disc', 'brake_system=hydraulic'],
  'mechanical disc': ['brake_type=disc', 'brake_system=mechanical'],
  'mechanical rim': ['brake_type=rim'],
  'roller brake': ['brake_type=roller'],
  'foot brake': ['brake_type=coaster'],
};

/**
 * Warnings for a task that doesn't fit the bike: one per side whose brake
 * fails a requirement. No bike, no side or an unknown brake → no warning.
 */
export function taskWarnings(task: Task, bike: BikeData['bike'] | null): string[] {
  const item = itemForTask(task);
  if (!bike || !item) return [];
  const rules = REQUIREMENTS.filter((rule) => rule.key === `${item.partId}|${item.actionId}`);
  const side = task.side ?? (item.conditions.position as Side | undefined);
  if (rules.length === 0 || !side) return [];
  const sides: ('front' | 'rear')[] = side === 'both' ? ['front', 'rear'] : [side];
  return sides.flatMap((s) => {
    const brake = s === 'front' ? bike.brakes.front : bike.brakes.back;
    const meets = BRAKE_CONDITIONS[brake];
    if (!meets) return [];
    return rules
      .filter((rule) => !rule.requires.some((condition) => meets.includes(condition)))
      .map((rule) =>
        rule.message
          .replaceAll('{brake}', bikeLabel(brake).toLowerCase())
          .replaceAll('{side}', sideLabel(s))
      );
  });
}
