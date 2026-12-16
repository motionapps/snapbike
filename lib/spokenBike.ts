import type { BikeData } from './bikeAnalysis';
import { callServiceAi } from './bikeofficeApi';

/** The bike fields that can be picked up from a recording. */
export type SpokenField = 'gear_count' | 'gear_system' | 'electric_system';

/** What a recording said about the bike, with the heard word per field for marking the transcript. */
export type SpokenBike = Pick<BikeData['bike'], SpokenField> & {
  heard: Partial<Record<SpokenField, string>>;
};

export const NOTHING_SPOKEN: SpokenBike = { heard: {} };

const SPOKEN_FIELDS: SpokenField[] = ['gear_count', 'gear_system', 'electric_system'];

export const hasSpoken = (spoken: SpokenBike) =>
  SPOKEN_FIELDS.some((field) => spoken[field] !== undefined);

const NUMBER_WORDS = [
  'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv',
];
const numberOf = (word: string) => {
  const index = NUMBER_WORDS.indexOf(word.toLowerCase());
  return index >= 0 ? index + 2 : Number(word);
};

// Hermes lacks \p{L}, so the letters are spelled out.
const LETTER = 'a-zåäöéA-ZÅÄÖÉ';
const NUMBER = `1[0-2]|[1-9]|${NUMBER_WORDS.join('|')}`;
const SINGLE_SPEED = `(?:enväxla|singlespeed|singelspeed)[${LETTER}]*`;
const START = `(^|[^${LETTER}\\d-])`;

/** "tolvdelad", "12 växlat", "elva speed", "singlespeed": says the gear count outright. */
const EXPLICIT = `${START}(${SINGLE_SPEED}|(${NUMBER})[ -]?(?:delad|delat|växla[dt]|speed|spid)[${LETTER}]*)`;
/** Any number from 1 to 12 that might be the gear count; "2x11" counts as 11, "11-34" not at all. */
const CANDIDATE =
  `${START}(${SINGLE_SPEED}|utan växlar|(?:\\d{1,2}[x×])?(${NUMBER})(?:(?:växla|nav)[${LETTER}]*)?)` +
  `(?![${LETTER}\\d]|-\\d)`;

type GearMention = { count: number; word: string; context: string };

function gearMentions(text: string, pattern: string): GearMention[] {
  const regex = new RegExp(pattern, 'gi');
  const mentions: GearMention[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const word = match[2];
    const start = match.index + match[1].length;
    const end = start + word.length;
    mentions.push({
      count: match[3] ? numberOf(match[3]) : 1,
      word,
      context: `"…${text.slice(Math.max(0, start - 30), start)}[${word}]${text.slice(end, end + 30)}…"`,
    });
    // The separator before the next number may be the last character of this match.
    regex.lastIndex = end;
  }
  return mentions;
}

/** Below this probability the field is left empty: a wrong value picks the wrong part. */
const MIN_PROBABILITY = 0.8;
/** The jobs must not wait for a slow answer. */
const TIMEOUT_MS = 6000;
const NONE = 'none';

const SYSTEM_QUESTION = {
  type: 'choice',
  instructions:
    'Vilket märke är cykelns växelsystem (bakväxel, växelreglage, kassett, kedja, navväxel) enligt `message`?',
  criteria: {
    Shimano: 'Växlarna är Shimano, även modellnamn som Deore, Alivio, 105, Ultegra, Nexus.',
    Sram: 'Växlarna är Sram, även modellnamn som Eagle, GX, Rival.',
    other: 'Växlarna är av ett annat namngivet märke, t.ex. Campagnolo, Microshift, Sturmey Archer, Sachs.',
    [NONE]:
      'Inget märke på växlarna sägs. Ett märke som bara gäller bromsar, bromsskivor, pedaler, vevlager, vevparti eller elmotor räknas inte.',
  },
};

const ELECTRIC_QUESTION = {
  type: 'choice',
  instructions: 'Vilket märke är cykelns elsystem (motor, batteri, display) enligt `message`?',
  criteria: {
    Bosch: 'Motorn, batteriet eller displayen är Bosch.',
    Ananda: 'Motorn, batteriet eller displayen är Ananda.',
    Bafang: 'Motorn, batteriet eller displayen är Bafang.',
    Shimano:
      'Orden Shimano Steps, eller Shimano-motor, sägs. Bara Shimano eller Shimano-växlar räknas inte.',
    [NONE]: 'Inget elsystem nämns, eller ett annat märke.',
  },
};

const gearQuestion = (mentions: GearMention[]) => ({
  type: 'choice',
  instructions:
    'Vilket av de markerade talen i `message` anger hur många växlar cykeln har bak (delad, växlad, speed, växlar)? Rättar mekanikern sig gäller det sista.',
  criteria: {
    ...Object.fromEntries(mentions.map(({ context }, index) => [`tal${index + 1}`, context])),
    [NONE]:
      'Inget av talen är antalet växlar. De är t.ex. ekrar, tum, klockslag, datum, pris, felkoder, jobbnummer eller antal saker.',
  },
});

/** The brand as it was said; undefined when only a model ("Deore") was. */
const BRAND_WORDS: Record<string, RegExp> = {
  Shimano: /s[hc]?imano/i,
  Sram: /sram/i,
  Bosch: /bosch/i,
  Ananda: /ananda/i,
  Bafang: /bafang/i,
  other: /campagnolo|campa|microshift|sturmey[ -]archer|sachs/i,
};

type Answer = { choice: string; probabilities: Record<string, number> };
type Answers = { gears?: Answer; system: Answer; electric: Answer };

const sure = (answer: Answer | undefined) =>
  answer && answer.choice !== NONE && answer.probabilities[answer.choice] >= MIN_PROBABILITY
    ? answer.choice
    : undefined;

async function askJev(message: string, mentions: GearMention[]): Promise<Answers> {
  const { answers } = await callServiceAi<{ answers: Answers }>(
    // The server's Jev relay; named after its first use.
    'item-kind',
    {
      state: { message },
      questions: {
        system: SYSTEM_QUESTION,
        electric: ELECTRIC_QUESTION,
        ...(mentions.length > 0 ? { gears: gearQuestion(mentions) } : {}),
      },
    },
    'Jev-fel'
  );
  return answers;
}

/**
 * Picks the gear count, gear system and electric system out of a recording.
 * The code reads what is said outright ("tolvdelad"); Jev judges the rest.
 * If Jev fails, only what the code read is returned: the jobs matter more.
 */
export async function classifySpokenBike(transcript: string): Promise<SpokenBike> {
  const explicit = gearMentions(transcript, EXPLICIT);
  const outright = new Set(explicit.map(({ count }) => count)).size === 1 ? explicit[0] : undefined;
  const mentions = outright ? [] : gearMentions(transcript, CANDIDATE);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const answers = await Promise.race([
    askJev(transcript, mentions),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Jev svarade inte i tid.')), TIMEOUT_MS);
    }),
  ])
    .catch((err: unknown) => {
      console.warn('Spoken bike info:', err instanceof Error ? err.message : String(err));
      return undefined;
    })
    .finally(() => clearTimeout(timer));

  const pickedGear = sure(answers?.gears);
  const gear = outright ?? (pickedGear ? mentions[Number(pickedGear.slice('tal'.length)) - 1] : undefined);
  const system = sure(answers?.system) as SpokenBike['gear_system'];
  const electric = sure(answers?.electric) as SpokenBike['electric_system'];
  const brandWord = (brand: string) => transcript.match(BRAND_WORDS[brand])?.[0] ?? '';

  return {
    ...(gear ? { gear_count: gear.count } : {}),
    ...(system ? { gear_system: system } : {}),
    ...(electric ? { electric_system: electric } : {}),
    heard: {
      ...(gear ? { gear_count: gear.word } : {}),
      ...(system ? { gear_system: brandWord(system) } : {}),
      ...(electric ? { electric_system: brandWord(electric) } : {}),
    },
  };
}

/**
 * Fills the bike's empty fields from a recording; what is already set stays.
 * The electric system only applies to an electric bike.
 */
export function withSpoken(bike: BikeData['bike'], spoken: SpokenBike): BikeData['bike'] {
  const fields = SPOKEN_FIELDS.filter(
    (field) =>
      spoken[field] !== undefined &&
      bike[field] === undefined &&
      (field !== 'electric_system' || bike.electric)
  );
  if (fields.length === 0) return bike;
  return {
    ...bike,
    ...Object.fromEntries(fields.map((field) => [field, spoken[field]])),
    from_recording: {
      ...bike.from_recording,
      ...Object.fromEntries(fields.map((field) => [field, spoken.heard[field] ?? ''])),
    },
  };
}

/** Adds a later recording to what is waiting for a bike; the first value heard stays. */
export function joinSpoken(first: SpokenBike, later: SpokenBike): SpokenBike {
  return { ...later, ...first, heard: { ...later.heard, ...first.heard } };
}

/** Drops the "Från inspelningen" mark when staff set the field by hand. */
export function setByHand(bike: BikeData['bike'], field: SpokenField): BikeData['bike'] {
  if (bike.from_recording?.[field] === undefined) return bike;
  const { [field]: _dropped, ...rest } = bike.from_recording;
  return { ...bike, from_recording: rest };
}

/** The words to mark in the transcripts. */
export const heardWords = (heard: SpokenBike['heard'] | undefined): string[] =>
  Object.values(heard ?? {}).filter(Boolean);
