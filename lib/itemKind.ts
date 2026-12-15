import { callServiceAi } from './bikeofficeApi';
import { toJpeg } from './image';
import { ItemKind } from './types';

const CRITERIA: Record<ItemKind, string> = {
  bike: 'A whole bicycle of any kind (city, road, mountain, kids, cargo or electric bike).',
  part: 'A loose bicycle part that is not mounted on a whole bike, e.g. a loose wheel, tyre, derailleur or saddle.',
  trolley: 'A pram, stroller, child bike trailer or similar wheeled carrier that is not a bicycle.',
  other: 'Anything else.',
};

/** Jev reads 280–1568 px a side; 1024 px wide keeps a 3:4 photo under that. */
const JEV_WIDTH = 1024;

/** Asks Jev whether the photo shows a bike, a loose part, a trolley/pram or something else. */
export async function classifyItemKind(photoUri: string): Promise<ItemKind> {
  const { base64 } = await toJpeg(photoUri, 0.8, JEV_WIDTH);
  const data = await callServiceAi<{ answers: { kind: { choice: ItemKind } } }>(
    'item-kind',
    {
      state: { photo: 'photo-1' },
      assets: { 'photo-1': { type: 'image', format: 'jpg', data_base64: base64 } },
      questions: {
        kind: {
          type: 'choice',
          instructions: 'What does the photo in `photo` mainly show, as an item brought to a bike workshop?',
          criteria: CRITERIA,
        },
      },
    },
    'Jev-fel'
  );
  return data.answers.kind.choice;
}
