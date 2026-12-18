import { Platform } from 'react-native';
import { File } from 'expo-file-system';

import {
  INSPECTION_TEMPLATE,
  InspectionState,
  InspectionStatus,
} from '../inspection';
import { applyProductRules, PARTS, priceCsvFor, searchPart, sideLabel } from '../prices';
import { SERVICE_GUIDE } from '../servicePackage';
import { BikeData, hasFrontGears } from '../bikeAnalysis';
import { bikeLabel } from '../bikeLabels';
import { NOTHING_SPOKEN, SpokenBike, withSpoken } from '../spokenBike';
import { callServiceAi } from '../bikeofficeApi';
import { productFromSearch, searchProducts, SearchProduct } from '../productSearch';
import { NewProduct, Product, Task, PriceItem, Side, openChoices, uid } from '../types';

/** Transkriberingen körs på BikeOffice-servern, som alltid har nyckeln. */
export const hasOpenAiKey: boolean = true;

/**
 * Sends a recorded audio file to OpenAI gpt-transcribe and returns the Swedish
 * transcript.
 */
export async function transcribeAudio(audioUri: string): Promise<string> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    // expo-file-system's File class is native-only; on web the recorder
    // yields a blob: URL that we can read with plain fetch.
    const blob = await (await fetch(audioUri)).blob();
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    form.append('file', blob, `recording.${ext}`);
  } else {
    form.append('file', new File(audioUri) as unknown as Blob, 'recording.m4a');
  }

  const json = await callServiceAi<{ text: string }>('transcribe', form, 'Transkriberingsfel');
  return json.text;
}

/** The parts whose products have a group of their own in the product search. */
const SEARCH_PARTS = PARTS.filter((part) => part.bidexCodes.length > 0);
const PART_ID_SCHEMA = { type: 'string', enum: SEARCH_PARTS.map((part) => part.id) };

const SEARCH_STOCK_TOOL = {
  name: 'search_stock',
  description:
    'Sök reservdelar: först bland butikens lagervaror, och om inget finns i ' +
    'lager i leverantörernas katalog (beställningsvaror). Returnerar namn, ' +
    'artikelnummer, pris (kr) och lagersaldo (1 = i lager, 0 = beställningsvara). Använd ' +
    'bara när mekanikern nämnt ett produktnamn eller en typ/specifikation, eller när ' +
    'cykelns växlar eller elsystem är angivna. Ange partId så söks bara delens ' +
    'produktgrupp. Sök då utan delens namn, med få, centrala ord (partId chain: ' +
    '"sram force", partId tire: "gp5000 25"). Siffror måste stå i produktnamnet, ' +
    'så skriv "12", inte "12-delad". ' +
    'Gör en ny sökning med andra ord bara om den första inte gav någon rimlig träff.',
  input_schema: {
    type: 'object' as const,
    properties: {
      query: {
        type: 'string',
        description: 'Sökord, t.ex. märke + modell/dimension.',
      },
      partId: {
        ...PART_ID_SCHEMA,
        description:
          `Delen som söks: ${SEARCH_PARTS.map((part) => `${part.id} = ${part.name}`).join(', ')}. ` +
          'Utelämna om ingen passar.',
      },
    },
    required: ['query'],
  },
};

const PRODUCT_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: 'Exakt namn från lagerlistan.',
    },
    price: {
      type: 'number',
      description: 'Exakt pris (kr) från lagerlistan, 0 om okänt.',
    },
    articleNumber: {
      type: 'string',
      description: 'Exakt artikelnummer från lagerlistan.',
    },
    stock: {
      type: 'number',
      description: 'Lagersaldo från sökresultatet (1 = i lager, 0 = beställningsvara).',
    },
    quantity: {
      type: 'number',
      description: 'Antal enligt prislistans Produkter-kolumn (t.ex. 2 för "2 st"), annars 1.',
    },
    label: {
      type: 'string',
      enum: ['samma', 'likvärdig', 'billigare'],
      description:
        '"samma" = samma märke/modell som kundens del, ' +
        '"likvärdig" = likvärdigt alternativ från annat märke, ' +
        '"billigare" = enklare/billigare alternativ.',
    },
  },
  required: ['name', 'price'],
};

const JOB_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description:
        'Exakt "Beskrivning" från prislistan för det matchade jobbet.',
    },
    category: {
      type: 'string',
      description: 'Exakt "Servicetyp" från prislistan.',
    },
    price: {
      type: 'number',
      description: 'Exakt "Pris" från prislistan i kr.',
    },
    severity: {
      type: 'string',
      enum: ['kritisk', 'normal'],
      description:
        '"kritisk" om felet gör cykeln trafikfarlig/oanvändbar ' +
        '(måste åtgärdas), annars "normal".',
    },
    products: {
      type: 'array',
      description:
        'Produkter som säkert är rätt för jobbet, från lagersökningarna: högst ' +
        'en per del. Passar flera läggs de i productChoices i stället. Tom lista om inga.',
      items: PRODUCT_ITEM_SCHEMA,
    },
    productChoices: {
      type: 'array',
      description:
        'En post per del där flera produkter kan passa; personalen väljer själv. ' +
        'Utelämna om inga.',
      items: {
        type: 'object',
        properties: {
          part: { type: 'string', description: 'Delen det gäller, t.ex. "Kedja".' },
          partId: { ...PART_ID_SCHEMA, description: 'Samma partId som i sökningen.' },
          options: {
            type: 'array',
            description: 'De 2–6 produkter som passar bäst, bästa först.',
            items: PRODUCT_ITEM_SCHEMA,
          },
        },
        required: ['part', 'options'],
      },
    },
    side: {
      type: 'string',
      enum: ['fram', 'bak', 'fram+bak'],
      description:
        'Krävs för rader vars Pris har "(fram+bak …)": vilket hjul/vilken broms ' +
        'jobbet gäller. Utelämna om det inte framgår vilken sida – gissa aldrig.',
    },
    inspectionItemIds: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Id:n (inom hakparentes, t.ex. "drive-cassette") för de ' +
        'besiktningsanmärkningar som jobbet åtgärdar. Tom lista om inga.',
    },
  },
  required: ['title', 'category', 'price', 'products'],
};

const JOB_LIST_TOOL = {
  name: 'create_task_list',
  description:
    'Registrera de cykelreparationsjobb som nämns i transkriptionen, matchade ' +
    'mot verkstadens prislista (CSV). Använd exakt Beskrivning och Pris från ' +
    'prislistan för varje jobb. Produkter (reservdelar) bara enligt ' +
    'produktreglerna, baserat på lagersökningarna.',
  input_schema: {
    type: 'object' as const,
    properties: {
      tasks: {
        type: 'array',
        description: 'Ett objekt per jobb som kunden behöver.',
        items: JOB_ITEM_SCHEMA,
      },
    },
    required: ['tasks'],
  },
};

const UPDATE_JOB_TOOL = {
  name: 'update_task',
  description:
    'Returnera jobbet i sin uppdaterade form enligt personalens instruktion.',
  input_schema: {
    type: 'object' as const,
    properties: {
      task: JOB_ITEM_SCHEMA,
    },
    required: ['task'],
  },
};

type ToolProduct = {
  name: string;
  price: number;
  articleNumber?: string;
  stock?: number;
  label?: 'samma' | 'likvärdig' | 'billigare';
  quantity?: number;
};

type ToolTask = {
  title: string;
  category: string;
  price: number;
  severity?: 'kritisk' | 'normal';
  products: ToolProduct[];
  productChoices?: { part: string; partId?: string; options: ToolProduct[] }[];
  side?: 'fram' | 'bak' | 'fram+bak';
  inspectionItemIds?: string[];
};

const SIDES: Record<NonNullable<ToolTask['side']>, Side> = {
  fram: 'front',
  bak: 'rear',
  'fram+bak': 'both',
};

type ContentBlock = {
  type: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  text?: string;
};

type MessageParam = {
  role: 'user' | 'assistant';
  content:
  | string
  | (
    | ContentBlock
    | { type: 'tool_result'; tool_use_id: string; content: string }
  )[];
};

const WHEEL_RULES =
  'DEBITERINGSREGEL HJUL: Punktering eller slangbyte → raden "Byt slang" ' +
  '(standardslangen läggs till som produkt). Däckbyte, med eller utan ny ' +
  'slang → "Byt däck", med däck och vid behov slang som produkter. För löst ' +
  'hjul eller barnvagn: motsvarande rad "(löst hjul)" eller "(barnvagn)". ' +
  'Debitera ALDRIG både "Byt slang" och "Byt däck" för samma hjul.\n\n' +
  'SIDA: Rader vars Pris har "(fram+bak …)" gäller fram- eller bakhjul ' +
  '(fram- eller bakbroms). Använd radens Beskrivning oförändrad och ange ' +
  'side: "fram", "bak" eller "fram+bak" (båda = ETT jobb, inte två). ' +
  'Priset för sidan räknas ut av appen.';

const CHOICE_RULES =
  'FLERA ALTERNATIV: Är exakt en produkt en självklar träff för delen, lägg den i ' +
  'products. Kan flera produkter passa (t.ex. flera modeller som alla är ' +
  'Shimano 12-delade kedjor), välj INTE åt personalen: lägg ingen av dem i ' +
  'products utan gör EN post i productChoices för delen med de 2–6 bästa, ' +
  'bästa först. Samma del får aldrig finnas i både products och productChoices.';

const BIKE_RULES =
  'CYKELNS VÄXLAR OCH ELSYSTEM: Anges antal växlar, växelsystem eller elsystem ' +
  'för cykeln räknas det som en specifikation. Sök då delar till jobb som byter ' +
  'drivlinedelar (kedja, kassett, växel, växelreglage) även om mekanikern inte ' +
  'nämnt någon produkt, och ta med växelsystemets namn och antalet växlar i ' +
  'sökningen (t.ex. partId chain, "shimano 12"). Antal växlar är antalet bak; antal ' +
  'klingor fram avgör på samma sätt vevparti, klingor, framväxel och vänster växelreglage. Föreslå BARA delar för exakt det ' +
  'antalet växlar och det systemet: 12 växlar och Shimano → endast Shimano ' +
  '12-delade kedjor och kassetter. Växelsystem "Övrigt" = sök utan ' +
  'systemnamn. Vid navväxel gäller antalet växlarna i navet, inte kedjan. ' +
  'Elsystemet gäller på samma sätt elcykelns delar (motor, batteri, laddare, ' +
  'display). Säger mekanikern något annat gäller det mekanikern säger.';

const PRODUCT_RULES =
  'PRODUKTREGEL: Prislistans kolumn Produkter styr produktförslagen. "nej" = ' +
  'föreslå INGA produkter för jobbet (tom lista). "ja" = föreslå produkter ' +
  'bara när mekanikern nämnt produktnamn eller typ/specifikation, eller när cykelns ' +
  'växlar/elsystem avgör vilken del som passar. Annars listar kolumnen jobbets standardprodukter ' +
  '(t.ex. "2 st Schwalbe Marathon | ..."): föreslå då ENDAST dem och ange antalet ' +
  'som quantity. "läggs till automatiskt" = appen lägger till den själv: ta inte ' +
  'med den och sök inte efter den. "bara vid behov" ' +
  '= ta bara med den när jobbet kräver det (t.ex. Eker när ekrar behöver bytas ' +
  'vid hjulriktning) och ange då antalet som nämns. En standardprodukt med ' +
  '"fast pris" får exakt det priset och behöver ingen lagersökning; övriga söker ' +
  'du upp med search_stock för exakt namn, artikelnummer, pris och lagersaldo.';

const CONDITION_RULES =
  'VILLKOR: Text i parentes efter en rad (t.ex. "(skivbroms)", "(navväxel)", ' +
  '"(fram)", "(löst hjul)") är villkor för när raden gäller. Välj den mest ' +
  'specifika rad vars villkor stämmer med cykeln och jobbet; finns ingen ' +
  'sådan, välj raden utan parentes.';

const systemPrompt = (prices: PriceItem[]) =>
  'Du är assistent på en cykelverkstad. Du får en transkriberad röstanteckning ' +
  'från besiktningen av en kundcykel. Identifiera varje jobb som nämns och matcha ' +
  'det mot verkstadens prislista nedan (CSV, semikolonseparerad: ' +
  'Servicetyp;Beskrivning;Pris;Produkter). Välj alltid den rad som bäst motsvarar jobbet ' +
  'och använd dess exakta Beskrivning och Pris.\n\n' +
  'Markera jobb som "kritisk" när felet gör cykeln trafikfarlig eller ' +
  'oanvändbar (t.ex. "går inte att cykla på", trasig broms), annars "normal".\n\n' +
  'PRODUKTFÖRSLAG: Föreslå produkter och använd search_stock BARA när ' +
  'mekanikern nämner ett produktnamn (märke/modell, t.ex. "Shimano Deore", ' +
  '"GP5000") eller en typ/specifikation som räcker för en rimlig matchning ' +
  '(t.ex. "12-delad kedja", "delad kedja", "däck 42-622"), eller när cykelns ' +
  'växlar eller elsystem är angivna (se nedan). Finns inget sådant ' +
  'för ett jobb: sök inte och lämna produktlistan tom. När något nämns: sök ' +
  'en gång per del och föreslå det som passar med exakt namn, pris, ' +
  'artikelnummer och lagersaldo från sökresultatet. Matcha det som nämnts ' +
  '(Shimano → Shimano, 12-delad → 12-delad). Ta alternativ bara ur samma ' +
  'sökresultat: gör inga extra sökningar för alternativ. Föreslå i första hand varor med lagersaldo > 0; ' +
  'finns inget passande i lager, ta med bästa träffen ändå (lagersaldo 0 ' +
  'visas som beställningsvara). Ger sökningen ingen rimlig träff: inga ' +
  'produktförslag för jobbet.\n\n' +
  CHOICE_RULES +
  '\n\n' +
  BIKE_RULES +
  '\n\n' +
  WHEEL_RULES +
  '\n\n' +
  PRODUCT_RULES +
  '\n\n' +
  CONDITION_RULES +
  '\n\nNär du är klar: anropa create_task_list exakt en gång med hela jobblistan.\n\n' +
  SERVICE_GUIDE +
  '\n\nPRISLISTA:\n' +
  priceCsvFor(prices);

const refinePrompt = (prices: PriceItem[]) =>
  'Du är assistent på en cykelverkstad. Personalen har talat in en ändring av ' +
  'ETT jobb på en pågående arbetsorder. Du får jobbet som JSON tillsammans med ' +
  'instruktionen. Följ instruktionen: byt ut, lägg till eller ta bort ' +
  'produktförslag, eller byt arbetsrad om instruktionen kräver det (matcha då ' +
  'exakt mot prislistan nedan). När instruktionen gäller delar – t.ex. andra ' +
  'märken, en annan däckbredd, eller att kontrollera lagersaldo – använd ' +
  'search_stock och ange exakta namn, priser, artikelnummer och lagersaldon ' +
  'från sökresultaten. Jobbets productChoices är delar där personalen ännu inte ' +
  'valt; returnera dem oförändrade om instruktionen inte gäller dem. Behåll allt som instruktionen inte berör oförändrat.\n\n' +
  CHOICE_RULES +
  '\n\n' +
  BIKE_RULES +
  '\n\n' +
  WHEEL_RULES +
  '\n\n' +
  PRODUCT_RULES +
  '\n\n' +
  CONDITION_RULES +
  '\n\nNär du är klar: anropa update_task exakt en gång med hela det ' +
  'uppdaterade jobbet.\n\n' +
  SERVICE_GUIDE +
  '\n\nPRISLISTA:\n' +
  priceCsvFor(prices);

const MAX_TOOL_ROUNDS = 8;

/**
 * Every search hit by article number. The model only returns the article
 * number, so a picked product gets its EAN, supplier and image flag from here.
 */
const hitByArticle = new Map<string, NewProduct>();

/** In-stock products first; if none match, the suppliers' order items. */
async function searchGroups(query: string, groups: string[]): Promise<SearchProduct[]> {
  const [inStock, all] = await Promise.all([
    searchProducts({ query, groups, inStockOnly: true }),
    searchProducts({ query, groups, inStockOnly: false }),
  ]);
  return inStock.length > 0 ? inStock : all;
}

/**
 * search_stock: BikeOffice product search in the part's group, or in every
 * group when the part has none or nothing in it matches.
 */
async function searchStock({ query = '', partId }: { query?: string; partId?: string }): Promise<string> {
  const words = query.trim();
  if (!words) return 'Ange sökord.';
  try {
    const groups = searchPart(partId)?.bidexCodes ?? [];
    let products = await searchGroups(words, groups);
    if (products.length === 0 && groups.length > 0) products = await searchGroups(words, []);
    return JSON.stringify(
      products.slice(0, 12).map((hit) => {
        const product = productFromSearch(hit);
        hitByArticle.set(hit.articleNumber, product);
        const { name, articleNumber, price, stock } = product;
        return { name, articleNumber, price, stock };
      })
    );
  } catch (err) {
    return `Sökningen misslyckades: ${err instanceof Error ? err.message : String(err)}`;
  }
}

/**
 * Runs a Claude tool loop: the model may call search_stock any number of times
 * before it must deliver its structured answer via the given final tool.
 */
async function runToolLoop(
  system: string,
  userContent: string,
  finalTool: { name: string },
  errorText: string
): Promise<Record<string, unknown>> {
  const messages: MessageParam[] = [{ role: 'user', content: userContent }];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const lastRoundNext = round + 1 === MAX_TOOL_ROUNDS;
    const json = await callServiceAi<{ content: ContentBlock[] }>(
      'claude',
      {
        max_tokens: 4096,
        // Promptcache på den statiska systemprompten (prislista + regler):
        // sökrundorna och efterföljande analyser återanvänder cachen, vilket
        // kapar både svarstid och kostnad rejält.
        system: [
          { type: 'text', text: system, cache_control: { type: 'ephemeral' } },
        ],
        // Strukturerad matchning behöver inget "tänkande" – att stänga av det
        // halverar nästan svarstiden utan kvalitetstapp (benchmarkat).
        // Sonnet 5.5 avvisar 'disabled'; 'between_tools' är dess avstängda läge.
        thinking: { type: 'between_tools' },
        messages,
        tools: [SEARCH_STOCK_TOOL, finalTool],
        // Sonnet 5.5 tillåter inte tvingad tool_choice; sista rundan styrs
        // i stället med en instruktion i föregående meddelande.
        tool_choice: { type: 'auto' },
      },
      'Claude-fel'
    );

    const final = json.content.find(
      (block) => block.type === 'tool_use' && block.name === finalTool.name
    );
    if (final?.input) {
      return final.input;
    }

    const searches = json.content.filter(
      (block) => block.type === 'tool_use' && block.name === 'search_stock'
    );
    messages.push({ role: 'assistant', content: json.content });

    if (searches.length > 0) {
      const results = await Promise.all(
        searches.map(async (block) => ({
          type: 'tool_result' as const,
          tool_use_id: block.id ?? '',
          content: await searchStock(block.input ?? {}),
        }))
      );
      messages.push({
        role: 'user',
        content: lastRoundNext
          ? [...results, { type: 'text' as const, text: `Inga fler sökningar. Anropa ${finalTool.name} nu.` }]
          : results,
      });
    } else {
      // Inget verktygsanrop alls – be om svaret explicit.
      messages.push({
        role: 'user',
        content: `Anropa ${finalTool.name} nu.`,
      });
    }
  }

  throw new Error(errorText);
}

/**
 * The bike's gear and electric system for the prompt, ending in a blank line;
 * '' if none. What a recording said fills in what the bike info doesn't have.
 */
function bikeSystemText(bike: BikeData['bike'] | null, spoken: SpokenBike = NOTHING_SPOKEN): string {
  const known = bike ? withSpoken(bike, spoken) : spoken;
  const electricSystem = !bike || bike.electric ? known.electric_system : undefined;
  const chainringCount = !bike || hasFrontGears(bike) ? known.chainring_count : undefined;
  if (!chainringCount && !known.gear_count && !known.gear_system && !electricSystem) return '';
  return [
    'Cykelns växlar och elsystem (angivet av personalen):',
    ...(bike ? [`- Växeltyp bak: ${bikeLabel(bike.gears.back)}`] : []),
    ...(chainringCount ? [`- Antal klingor fram: ${chainringCount}`] : []),
    ...(known.gear_count ? [`- Antal växlar bak: ${known.gear_count}`] : []),
    ...(known.gear_system ? [`- Växelsystem: ${bikeLabel(known.gear_system)}`] : []),
    ...(electricSystem ? [`- Elsystem: ${electricSystem}`] : []),
    '\n',
  ].join('\n');
}

/**
 * Analyserar besiktningstranskriptet och returnerar en prissatt jobblista
 * med lagermatchade produktförslag.
 */
export async function analyzeTranscript(
  transcript: string,
  prices: PriceItem[],
  bike: BikeData['bike'] | null,
  /** Heard in a recording and not yet in the bike info. */
  spoken: SpokenBike
): Promise<Task[]> {
  const input = (await runToolLoop(
    systemPrompt(prices),
    bikeSystemText(bike, spoken) + transcript,
    JOB_LIST_TOOL,
    'Claude returnerade ingen jobblista.'
  )) as { tasks?: ToolTask[] };

  if (!input.tasks) {
    throw new Error('Claude returnerade ingen jobblista.');
  }
  return input.tasks.map((task) => taskFromTool(task, bike));
}

/**
 * Skapar en prissatt jobblista utifrån besiktningens anmärkningar. Återanvänder
 * samma matchning (prislista, servicepaket, hjulregel, lagerförslag) som den
 * intalade jobblistan – så personalen bara behöver prata igenom besiktningen.
 */
export async function tasksFromInspection(
  issues: { itemId: string; section: string; title: string; note: string }[],
  transcript: string,
  prices: PriceItem[],
  bike: BikeData['bike'] | null,
  spoken: SpokenBike,
  /** Tasks already agreed at Mottagning; remarks they cover are skipped. */
  intakeTasks: Task[] = []
): Promise<Task[]> {
  if (issues.length === 0) return [];
  const parts = [
    'Skapa en prissatt jobblista som åtgärdar följande anmärkningar från ' +
    'besiktningen:',
    ...issues.map(
      (issue) =>
        `- [${issue.itemId}] ${issue.title} (${issue.section})${issue.note ? `: ${issue.note}` : ''}`
    ),
  ];
  if (intakeTasks.length > 0) {
    parts.push(
      '',
      'Följande åtgärder är redan överenskomna med kunden vid mottagningen. ' +
      'Ta INTE med dem igen, och hoppa över anmärkningar som de redan åtgärdar:',
      ...intakeTasks.map((task) => `- ${task.title}`)
    );
  }
  if (transcript.trim()) {
    parts.push(
      '',
      'Mekanikerns hela inspelning (använd för detaljer om delar – märke, ' +
      'modell och mått – när du söker i lagret):',
      transcript.trim()
    );
  }
  return analyzeTranscript(parts.join('\n'), prices, bike, spoken);
}

/**
 * Uppdaterar ETT jobb utifrån en intalad instruktion, t.ex. "föreslå andra
 * Pirelli 28 mm däck" eller "byt till 32 mm och kolla saldot".
 */
export async function refineTask(
  task: Task,
  instruction: string,
  prices: PriceItem[],
  bike: BikeData['bike'] | null
): Promise<Task> {
  // Products kept as they were may not be searched again; keep their details.
  // A picked choice is sent as its product only: the AI never gets a part in both.
  const choices = openChoices(task);
  [...task.products, ...choices.flatMap((choice) => choice.options)].forEach(({ id: _id, ...product }) => {
    if (product.articleNumber) hitByArticle.set(product.articleNumber, product);
  });
  const payload = JSON.stringify({
    jobb: {
      title: task.title,
      category: task.category,
      price: task.price,
      severity: task.severity,
      side: task.side ? sideLabel(task.side) : undefined,
      products: task.products.map(toToolProduct),
      productChoices: choices.map(({ part, partId, options }) => ({
        part,
        partId,
        options: options.map(toToolProduct),
      })),
    },
    instruktion: instruction,
  });

  const input = (await runToolLoop(
    refinePrompt(prices),
    bikeSystemText(bike) + payload,
    UPDATE_JOB_TOOL,
    'Claude returnerade inget uppdaterat jobb.'
  )) as { task?: ToolTask };

  if (!input.task) {
    throw new Error('Claude returnerade inget uppdaterat jobb.');
  }
  const refined = taskFromTool(input.task, bike);
  return {
    ...refined,
    id: task.id,
    // A new side moves the task to that wheel's inspection items.
    inspectionItemIds:
      refined.side && refined.side !== task.side ? refined.inspectionItemIds : task.inspectionItemIds,
  };
}

const toToolProduct = (product: Product): ToolProduct => ({
  name: product.name,
  price: product.price,
  articleNumber: product.articleNumber,
  stock: product.stock,
  label: product.label,
  quantity: product.quantity,
});

function mapProduct(product: ToolProduct): Product {
  const hit = product.articleNumber ? hitByArticle.get(product.articleNumber) : undefined;
  return {
    id: uid(),
    name: product.name,
    price: product.price,
    articleNumber: product.articleNumber,
    stock: product.stock,
    label: product.label,
    quantity: product.quantity && product.quantity > 1 ? product.quantity : undefined,
    ean: hit?.ean,
    supplier: hit?.supplier,
    hasImage: hit?.hasImage,
  };
}

/** The AI's task with the price model enforced; a choice with one option left is no choice. */
function taskFromTool(toolTask: ToolTask, bike: BikeData['bike'] | null): Task {
  const task = applyProductRules(mapTask(toolTask), bike);
  const choices = task.productChoices ?? [];
  const open = choices.filter((choice) => choice.options.length > 1);
  return {
    ...task,
    products: [
      ...task.products,
      ...choices.flatMap((choice) => (choice.options.length === 1 ? choice.options : [])),
    ],
    productChoices: open.length > 0 ? open : undefined,
  };
}

function mapTask(task: ToolTask): Task {
  return {
    id: uid(),
    title: task.title,
    category: task.category,
    price: task.price,
    severity: task.severity,
    side: task.side ? SIDES[task.side] : undefined,
    inspectionItemIds: (task.inspectionItemIds ?? []).filter((id) =>
      VALID_ITEM_IDS.has(id)
    ),
    products: (task.products ?? []).map(mapProduct),
    productChoices: (task.productChoices ?? []).map(({ part, partId, options }) => ({
      id: uid(),
      part,
      partId,
      options: (options ?? []).map(mapProduct),
    })),
  };
}

// --- Besiktning via röst -------------------------------------------------

/** Kontrollpunkterna som text till prompten: "- <id>: <titel> (<hint>)". */
const INSPECTION_ITEMS_TEXT = INSPECTION_TEMPLATE.map(
  (section) =>
    `${section.title}:\n` +
    section.items.map((i) => `- ${i.id}: ${i.title} (${i.hint})`).join('\n')
).join('\n\n');

const SET_INSPECTION_TOOL = {
  name: 'set_inspection',
  description:
    'Registrera besiktningens kontrollpunkter utifrån vad personalen sagt.',
  input_schema: {
    type: 'object' as const,
    properties: {
      items: {
        type: 'array',
        description: 'En post per kontrollpunkt som nämns i inspelningen.',
        items: {
          type: 'object',
          properties: {
            itemId: {
              type: 'string',
              description: 'Exakt id för kontrollpunkten (ur listan).',
            },
            status: {
              type: 'string',
              enum: ['ok', 'issue'],
              description:
                '"ok" om punkten är bra/utan anmärkning, "issue" om det finns ' +
                'en anmärkning.',
            },
            note: {
              type: 'string',
              description:
                'Kort anteckning på svenska för anmärkningar (issue), t.ex. ' +
                '"glapp, behöver justeras". Utelämna för ok.',
            },
          },
          required: ['itemId', 'status'],
        },
      },
    },
    required: ['items'],
  },
};

const INSPECTION_PROMPT =
  'Du är assistent på en cykelverkstad. Personalen går igenom en kundcykel och ' +
  'pratar in vad de ser, punkt för punkt. Mappa det som sägs mot besiktningens ' +
  'kontrollpunkter nedan. För varje punkt som NÄMNS: ange dess exakta itemId, ' +
  'status "ok" om den är bra/utan anmärkning eller "issue" om det finns en ' +
  'anmärkning, och en kort note på svenska för anmärkningar. Ta bara med punkter ' +
  'som faktiskt nämns – hitta inte på, gissa inte. Om något sägs allmänt (t.ex. ' +
  '"resten ser bra ut") ska du INTE fylla i alla punkter, bara de som nämnts ' +
  'specifikt. Använd bara itemId som finns i listan. Anropa set_inspection ' +
  'exakt en gång.\n\nKONTROLLPUNKTER:\n' +
  INSPECTION_ITEMS_TEXT;

type ToolInspection = {
  items?: { itemId: string; status: InspectionStatus; note?: string }[];
};

/** Alla giltiga item-id, för att filtrera bort ev. påhittade id. */
const VALID_ITEM_IDS = new Set(
  INSPECTION_TEMPLATE.flatMap((section) => section.items.map((i) => i.id))
);

/**
 * Mappar en intalad besiktningsgenomgång mot checklistan. Returnerar bara de
 * punkter som nämnts, som en delmängd av InspectionState att slå ihop med det
 * som redan är ifyllt.
 */
export async function analyzeInspection(
  transcript: string
): Promise<InspectionState> {
  // Sonnet 5.5 tillåter inte tvingad tool_choice: be om verktyget i prompten
  // och försök en gång till om modellen svarade utan att anropa det.
  const messages: MessageParam[] = [{ role: 'user', content: transcript }];
  let items: ToolInspection['items'];
  for (let attempt = 0; attempt < 2 && !items; attempt++) {
    const json = await callServiceAi<{ content: ContentBlock[] }>(
      'claude',
      {
        max_tokens: 1024,
        thinking: { type: 'between_tools' },
        system: [
          {
            type: 'text',
            text: INSPECTION_PROMPT,
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages,
        tools: [SET_INSPECTION_TOOL],
        tool_choice: { type: 'auto' },
      },
      'Claude-fel'
    );
    const toolUse = json.content.find(
      (block) => block.type === 'tool_use' && block.name === 'set_inspection'
    );
    items = (toolUse?.input as ToolInspection | undefined)?.items;
    messages.push(
      { role: 'assistant', content: json.content },
      { role: 'user', content: 'Anropa set_inspection nu.' }
    );
  }
  if (!items) {
    throw new Error('Claude returnerade ingen besiktning.');
  }

  const state: InspectionState = {};
  for (const item of items) {
    if (!VALID_ITEM_IDS.has(item.itemId)) continue;
    state[item.itemId] = {
      status: item.status === 'issue' ? 'issue' : 'ok',
      note: item.status === 'issue' ? item.note?.trim() ?? '' : '',
    };
  }
  return state;
}
