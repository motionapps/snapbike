import { callServiceAi } from './bikeofficeApi';
import type { SpokenBike } from './spokenBike';

// Same bike data model and options as the prototype (prototype_booking/src/types/bike.ts).
export const BIKE_TYPE_OPTIONS = [
  'road bike',
  'mountain bike',
  'hybrid bike',
  'city bike',
  'kids bike',
  'cargo bike',
] as const;
export const COMMON_COLORS = [
  'black',
  'white',
  'red',
  'blue',
  'green',
  'yellow',
  'orange',
  'purple',
  'pink',
  'brown',
  'gray',
  'silver',
  'gold',
  'navy',
  'maroon',
  'teal',
  'lime',
  'cyan',
  'magenta',
  'beige',
] as const;
export const GEAR_FRONT_OPTIONS = ['none', 'external'] as const;
export const GEAR_BACK_OPTIONS = ['none', 'hub', 'external'] as const;
export const BRAKE_FRONT_OPTIONS = [
  'mechanical disc',
  'hydraulic disc',
  'roller brake',
  'mechanical rim',
] as const;
export const BRAKE_BACK_OPTIONS = [...BRAKE_FRONT_OPTIONS, 'foot brake'] as const;

// Picked by hand or from a recording, never by the photo analysis: hard to tell from a picture.
export const GEAR_COUNT_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const;
export const CHAINRING_COUNT_OPTIONS = ['1', '2', '3'] as const;
export const GEAR_SYSTEM_OPTIONS = ['Shimano', 'Sram', 'other'] as const;
export const ELECTRIC_SYSTEM_OPTIONS = ['Bosch', 'Ananda', 'Bafang', 'Shimano'] as const;

/** The yes/no fields the photo analysis can be unsure about. */
export type YesNoField = 'damper_front' | 'damper_back' | 'electric';

export type BikeData = {
  bike: {
    brand: string;
    bike_type: (typeof BIKE_TYPE_OPTIONS)[number];
    color: (typeof COMMON_COLORS)[number];
    /** The paint's actual colour, read from the photo; unset when the colour was picked by hand. */
    color_hex?: string;
    gears: {
      front: (typeof GEAR_FRONT_OPTIONS)[number];
      back: (typeof GEAR_BACK_OPTIONS)[number];
    };
    brakes: {
      front: (typeof BRAKE_FRONT_OPTIONS)[number];
      back: (typeof BRAKE_BACK_OPTIONS)[number];
    };
    dampers: { front: boolean; back: boolean };
    electric: boolean;
    /** Yes/no fields the photo didn't settle: they say no until staff has tapped them. */
    unsure?: YesNoField[];
    /** These are unset until staff picks them or a recording mentions them. */
    /** Chainrings at the front. */
    chainring_count?: number;
    /** Gears at the back. */
    gear_count?: number;
    gear_system?: (typeof GEAR_SYSTEM_OPTIONS)[number];
    /** Only applies when electric. */
    electric_system?: (typeof ELECTRIC_SYSTEM_OPTIONS)[number];
    /** Which of them came from a recording, with the word that was heard ('' = only a model name). */
    from_recording?: SpokenBike['heard'];
  };
};

/** The number of chainrings only matters (and shows) with external gears in front. */
export const hasFrontGears = (bike: BikeData['bike']) => bike.gears.front === 'external';

/** The photo didn't show the brand. Jobs saved earlier can hold the AI's own word for it. */
export const isUnknownBrand = (brand: string) => /^\s*($|(unknown|okänd|n\/a)\b)/i.test(brand);

const pair = (front: object, back: object) => ({
  type: 'object',
  additionalProperties: false,
  required: ['front', 'back'],
  properties: { front, back },
});

/** null = can't tell from the photo. */
const YES_NO = { type: ['boolean', 'null'] };

const BIKE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['bike', 'tag_number'],
  properties: {
    tag_number: { type: ['integer', 'null'] },
    bike: {
      type: 'object',
      additionalProperties: false,
      required: ['brand', 'bike_type', 'color', 'color_hex', 'gears', 'brakes', 'dampers', 'electric'],
      properties: {
        brand: { type: 'string' },
        bike_type: { type: 'string', enum: BIKE_TYPE_OPTIONS },
        color: { type: 'string', enum: COMMON_COLORS },
        color_hex: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' },
        gears: pair(
          { type: 'string', enum: GEAR_FRONT_OPTIONS },
          { type: 'string', enum: GEAR_BACK_OPTIONS }
        ),
        brakes: pair(
          { type: 'string', enum: BRAKE_FRONT_OPTIONS },
          { type: 'string', enum: BRAKE_BACK_OPTIONS }
        ),
        dampers: pair(YES_NO, YES_NO),
        electric: YES_NO,
      },
    },
  },
};

const PROMPT =
  'Analyze this bicycle image. brand = bike brand name, an empty string if it cannot be identified. color = the color that ' +
  'covers most of the bike. color_hex = the hex value of that same paint as it looks ' +
  'in the photo, ignoring glare, shadows and the background. dampers = suspension fork (front) / rear shock (back). electric = whether it is an electric bike. ' +
  'gears.back: external = rear derailleur, hub = gears inside the rear hub, ' +
  'none = single speed, only when it clearly has no shifter or gear cable. ' +
  'dampers and electric: null when the photo does not show clearly enough to tell, never a guess. ' +
  'tag_number = the number (1-100) on the workshop tag, a paper or plastic label hanging on this bike. ' +
  'null if there is no such tag, it is not clearly readable, or it hangs on another bike. ' +
  'Never use numbers printed on the bike, its parts, tires, boxes or price labels.';

type Answer = {
  bike: Omit<BikeData['bike'], 'dampers' | 'electric'> & {
    dampers: { front: boolean | null; back: boolean | null };
    electric: boolean | null;
  };
  tag_number: number | null;
};

type ResponsesOutput = {
  output?: { type: string; content?: { type: string; text?: string }[] }[];
};

/**
 * Sends a photo of the bike to OpenAI and returns the prototype's BikeData, plus
 * the number on the bike's workshop tag ('' when none is clearly readable).
 *
 * @param imageBase64 JPEG data as base64 (no data: prefix).
 */
export async function analyzeBikePhoto(
  imageBase64: string
): Promise<{ bike: BikeData; tagNumber: string }> {
  const json = await callServiceAi<ResponsesOutput>(
    'bike-photo',
    {
      reasoning: { effort: 'low' },
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: PROMPT },
            {
              type: 'input_image',
              image_url: `data:image/jpeg;base64,${imageBase64}`,
              detail: 'auto',
            },
          ],
        },
      ],
      text: {
        format: { type: 'json_schema', name: 'bike_data', strict: true, schema: BIKE_SCHEMA },
      },
    },
    'OpenAI-fel'
  );
  const text = json.output
    ?.filter((item) => item.type === 'message')
    .flatMap((item) => item.content ?? [])
    .find((part) => part.type === 'output_text')?.text;
  if (!text) {
    throw new Error('OpenAI kunde inte analysera bilden.');
  }
  const { bike: answer, tag_number: tag } = JSON.parse(text) as Answer;
  const { dampers, electric } = answer;
  const unsure: YesNoField[] = [];
  if (dampers.front === null) unsure.push('damper_front');
  if (dampers.back === null) unsure.push('damper_back');
  if (electric === null) unsure.push('electric');
  const bike: BikeData['bike'] = {
    ...answer,
    brand: isUnknownBrand(answer.brand) ? '' : answer.brand,
    dampers: { front: !!dampers.front, back: !!dampers.back },
    electric: !!electric,
    unsure,
  };
  return { bike: { bike }, tagNumber: tag && tag >= 1 && tag <= 100 ? String(tag) : '' };
}
