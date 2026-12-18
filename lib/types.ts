import { BikeData } from './bikeAnalysis';
import type { StepEmployees } from './employees';
import type { InspectionState } from './inspection';

export type Product = {
  id: string;
  name: string;
  price: number;
  /** Artikelnummer i lagerlistan, om produkten matchats mot lagret. */
  articleNumber?: string;
  /** Vid matchningen: över 0 = i lager, 0 = beställningsvara. */
  stock?: number;
  /** Typ av förslag: samma modell/märke, likvärdigt alternativ eller billigare. */
  label?: 'samma' | 'likvärdig' | 'billigare';
  /** How many of the product the job needs; undefined = 1. */
  quantity?: number;
  /** EAN from the product search; CSN names its images after it. */
  ean?: string;
  /** Supplier slug from the product search (folder of its images on techlara.se). */
  supplier?: string;
  /** The image host holds a photo for it (backend's FTP image index). */
  hasImage?: boolean;
};

/** A product before it gets an id in a task. */
export type NewProduct = Omit<Product, 'id'>;

/**
 * A part where several products fit. Staff picks one, which moves to the task's
 * products and removes the choice, or leaves it to the customer. The customer's
 * pick is added to the products but the choice stays, so they can change it.
 */
export type ProductChoice = {
  id: string;
  /** What the options are for, e.g. "Kedja". */
  part: string;
  /** The price model part it is, when the AI named one; narrows the search for more options. */
  partId?: string;
  /** Best match first. */
  options: Product[];
};

export type Task = {
  id: string;
  title: string;
  category: string;
  price: number;
  products: Product[];
  /** Until one is picked, the cheapest option counts in the total. */
  productChoices?: ProductChoice[];
  /** 'kritisk' = trafikfarligt/måste åtgärdas innan cykeln kan användas. */
  severity?: 'kritisk' | 'normal';
  /** Kundens beslut per åtgärd; undefined = ej beslutat än. */
  approval?: 'godkänd' | 'nekad';
  /** Inspection checklist item ids this task fixes; places it on the customer's bike silhouette. */
  inspectionItemIds?: string[];
  /** Ticked off on the work checklist (Jobblista after sending). */
  done?: boolean;
  /** Mechanic's comment from the work checklist. */
  note?: string;
  /** The price model part the task works on (assets/price-model/parts.csv); picks its image. */
  partId?: string;
  /** Which wheel/brake a sided row is for; unset on a sided row = not chosen yet. */
  side?: Side;
};

/** fram, bak or fram+bak (position=… in conditions.csv). */
export type Side = 'front' | 'rear' | 'both';

/**
 * Arbetsordermetadata runt cykeln. Lokalt i appen tills vidare – redo att
 * kopplas mot Supabase (kundregister, ledigt cykelnummer, godkännande).
 */
export type OrderInfo = {
  /** Verkstadens cykelnummer 1–100. "Ledigt" avgörs av backend senare. */
  bikeNumber: string;
  customer: Customer | null;
  /** Id of the imported booking; Spara then updates that row instead of inserting. */
  bookingId: string | null;
};

/** First name and phone are required; last name and email may be empty. */
export type Customer = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
};

export const EMPTY_CUSTOMER: Customer = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
};

/** Phone numbers are stored and matched without spaces or dashes. */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s-]/g, '');
}

export function customerHasName(customer: Customer | null): boolean {
  return !!customer && (customer.firstName.trim() !== '' || customer.lastName.trim() !== '');
}

export function customerHasPhone(customer: Customer | null): boolean {
  return !!customer && normalizePhone(customer.phone) !== '';
}

/** Swedish warning for a customer missing name and/or phone, or null if both are set. */
export function customerWarning(customer: Customer | null): string | null {
  const hasName = customerHasName(customer);
  const hasPhone = customerHasPhone(customer);
  if (hasName && hasPhone) return null;
  if (!hasName && !hasPhone) return 'Kunden saknar namn och telefonnummer';
  return hasName ? 'Kunden saknar telefonnummer' : 'Kunden saknar namn';
}

export const EMPTY_ORDER: OrderInfo = {
  bikeNumber: '',
  customer: null,
  bookingId: null,
};

/** What the photo shows: a whole bike, a loose part, a trolley/pram, or anything else. */
export const ITEM_KINDS = ['bike', 'part', 'trolley', 'other'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** A product that always goes with a price row (assets/price-model/standard_products.csv). */
export type StandardProduct = {
  /** The name, unit price and article number are the cashier's, looked up by EAN. */
  ean: string;
  name: string;
  price: number;
  articleNumber: string;
  quantity: number;
  /** Added to the job automatically (the tube); otherwise only when needed (the tires). */
  auto: boolean;
  /** Bike conditions, e.g. { bike_type: 'standard|hybrid' }; empty = every bike. */
  conditions: Record<string, string>;
};

/** One bookable row from the price model: a part's action, a service package or an add-on. */
export type PriceItem = {
  kind: 'job' | 'package' | 'add_on';
  /** Card label: the part's top-level group (Hjul, Broms, …), "Service" or "Tillägg". */
  category: string;
  /** Generated name, e.g. "Byt bromsbelägg (skivbroms)"; unique across the price model. */
  title: string;
  price: number;
  /** Only for kind 'job'. */
  partId?: string;
  actionId?: string;
  /** e.g. { gears: 'hub', brake_type: 'disc' }; empty = always applies. */
  conditions: Record<string, string>;
  /** Free extra text from prices.csv's label column, e.g. "inkl. demontering". */
  label?: string;
  /** Whether the job gets product suggestions at all. */
  hasProduct: boolean;
  /** When set, only these products are suggested; the auto ones are added automatically. */
  standardProducts: StandardProduct[];
  /** Set on rows with sides (fram/bak): the fram+bak price. */
  bothPrice?: number;
};

/** Workshop lifecycle, mirrors the service_job_status enum on Supabase. */
export const JOB_STATUSES = [
  'booked',
  'cancelled',
  'no_show',
  'checked_in',
  'received',
  'inspected',
  'awaiting_part',
  'part_arrived',
  'awaiting_customer',
  'customer_approved',
  'in_progress',
  'ready',
  'delivered',
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

/** Bookings that never became a job; outside the lifecycle. */
export const CANCELLED_STATUSES: JobStatus[] = ['cancelled', 'no_show'];

export const STATUS_LABELS: Record<JobStatus, string> = {
  booked: 'Bokad',
  cancelled: 'Avbokad',
  no_show: 'Utebliven',
  checked_in: 'Drop-in',
  received: 'Mottagen',
  inspected: 'Besiktigad',
  awaiting_part: 'Väntar på del',
  part_arrived: 'Del har kommit',
  awaiting_customer: 'Väntar på kund',
  customer_approved: 'Godkänd av kund',
  in_progress: 'Under arbete',
  ready: 'Klar',
  delivered: 'Utlämnad',
};

/** The job status as the customer sees it on the customer link. */
export const CUSTOMER_STATUS_LABELS: Record<JobStatus, string> = {
  booked: 'Bokad',
  cancelled: 'Avbokad',
  no_show: 'Ej inlämnad',
  checked_in: 'Inlämnad',
  received: 'Inlämnad',
  inspected: 'Besiktigad',
  awaiting_part: 'Väntar på del',
  part_arrived: 'Del har kommit',
  awaiting_customer: 'Väntar på ditt svar',
  customer_approved: 'Godkänd',
  in_progress: 'Under arbete',
  ready: 'Klar att hämta',
  delivered: 'Utlämnad',
};

export type Job = {
  id: string;
  createdAt: string;
  /** Drop-off day of a booking (YYYY-MM-DD); null for drop-ins. */
  bookedFor: string | null;
  /** Number of an online booking, e.g. CN-4821; null otherwise. */
  bookingNumber: string | null;
  /** Spoken text from Mottagning. */
  transcript: string;
  /** Spoken text from Besiktning. */
  inspectionTranscript: string;
  /** Kundkommentar, edited in the job modal. */
  customerComment: string;
  /** Verkstadskommentar, edited in the job modal. */
  mechanicComment: string;
  /** Tasks agreed at Mottagning. */
  tasks: Task[];
  /** Jobblista: tasks from the Besiktning remarks, sent to the customer. */
  inspectionTasks: Task[];
  imagePath: string | null;
  total: number;
  status: JobStatus;
  customer: Customer | null;
  bike: BikeData | null;
  /** Workshop tag number; empty when none was given. */
  bikeNumber: string;
  /** Saved Besiktning checklist for this bike. */
  inspection: InspectionState;
  /** Secret token in the customer link. */
  shareToken: string;
  /** When the Jobblista was last sent to the customer; null if never. */
  sentToCustomerAt: string | null;
  /** When the customer first answered via the link; null if not yet. */
  customerRespondedAt: string | null;
  /** Who did Mottagning, Besiktning and the work (employee ids). */
  stepEmployees: StepEmployees;
};

/** Send state of the Jobblista, as stored on the job row. */
export type JobListSendState = {
  shareToken: string;
  /** The Jobblista as last sent; this is what the customer page shows. */
  sentTasks: Task[] | null;
  sentAt: string | null;
  verbalApprovalAt: string | null;
};

/** Kundkommentar and Verkstadskommentar of a job. */
export type JobComments = { customerComment: string; mechanicComment: string };

export const EMPTY_COMMENTS: JobComments = { customerComment: '', mechanicComment: '' };

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** Labour, products and the standard price of the parts still to be picked. */
export function taskTotal(task: Task): number {
  return task.price + taskProductsTotal(task);
}

export function taskProductsTotal(task: Task): number {
  return (
    task.products.reduce((sum, product) => sum + productTotal(product), 0) +
    openChoices(task).reduce((sum, choice) => sum + standardPrice(choice), 0)
  );
}

/** Cheapest first; products without a price last. */
export function sortedOptions(choice: ProductChoice): Product[] {
  const rank = (product: Product) => (product.price > 0 ? productTotal(product) : Infinity);
  return [...choice.options].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}

/** The options the customer can pick from: only those with a price, cheapest first. */
export function customerOptions(choice: ProductChoice): Product[] {
  return sortedOptions(choice).filter((product) => product.price > 0);
}

/** The cheapest option's price; it counts until something else is picked. */
export function standardPrice(choice: ProductChoice): number {
  const [cheapest] = customerOptions(choice);
  return cheapest ? productTotal(cheapest) : 0;
}

/** The standard price for the cheapest option, "+45 kr" for the others. */
export function optionPriceLabel(choice: ProductChoice, product: Product): string {
  if (product.price <= 0) return '– kr';
  const standard = standardPrice(choice);
  return product.id === customerOptions(choice)[0].id
    ? `${standard.toLocaleString('sv-SE')} kr`
    : `+${(productTotal(product) - standard).toLocaleString('sv-SE')} kr`;
}

/** The option already among the task's products. */
export function pickedOption(task: Task, choice: ProductChoice): Product | undefined {
  return task.products.find((product) => choice.options.some((option) => option.id === product.id));
}

/** The choices where no option is picked yet. */
export function openChoices(task: Task): ProductChoice[] {
  return (task.productChoices ?? []).filter((choice) => !pickedOption(task, choice));
}

/** Puts the picked options (choice id -> product id) among the task's products; same rule as service_apply_picks. */
export function applyPicks(task: Task, picks: Record<string, string>): Task {
  let products = task.products;
  for (const choice of task.productChoices ?? []) {
    const picked = choice.options.find((option) => option.id === picks[choice.id]);
    if (!picked) continue;
    const optionIds = new Set(choice.options.map((option) => option.id));
    products = [...products.filter((product) => !optionIds.has(product.id)), picked];
  }
  return products === task.products ? task : { ...task, products };
}

/** Whether a task the customer hasn't denied still has a part to pick. */
export function hasOpenChoices(tasks: Task[]): boolean {
  return tasks.some((task) => task.approval !== 'nekad' && openChoices(task).length > 0);
}

/** A choice with fewer than two priced options leaves the customer nothing to choose between. */
export function needsStaffPick(choice: ProductChoice): boolean {
  return customerOptions(choice).length < 2;
}

/** Whether the list can't be sent until staff has picked a part. */
export function hasStaffPicksLeft(tasks: Task[]): boolean {
  return tasks.some((task) => task.approval !== 'nekad' && openChoices(task).some(needsStaffPick));
}

/** Unit price × quantity. */
export function productTotal(product: Product): number {
  return product.price * (product.quantity ?? 1);
}

export function tasksTotal(tasks: Task[]): number {
  return tasks.reduce((sum, task) => sum + taskTotal(task), 0);
}

/** Total of a job: Mottagning tasks plus the Jobblista tasks the customer has not denied. */
export function jobTotal(tasks: Task[], inspectionTasks: Task[]): number {
  return tasksTotal(tasks) + approvedTotal(inspectionTasks);
}

/**
 * Splits the Jobblista for display. With both answered and unanswered tasks it
 * is "Tidigare godkänt" + "Tilläggsorder"; otherwise one list of all tasks.
 */
export function splitJobList(
  tasks: Task[]
): { kind: 'single'; tasks: Task[] } | { kind: 'addOn'; previous: Task[]; addOn: Task[] } {
  const previous = tasks.filter((task) => task.approval);
  const addOn = tasks.filter((task) => !task.approval);
  if (previous.length === 0 || addOn.length === 0) return { kind: 'single', tasks };
  return { kind: 'addOn', previous, addOn };
}

/** Summa för de åtgärder kunden inte har nekat (nekade räknas bort). */
export function approvedTotal(tasks: Task[]): number {
  return tasks
    .filter((task) => task.approval !== 'nekad')
    .reduce((sum, task) => sum + taskTotal(task), 0);
}
