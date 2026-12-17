import type { BikeData } from './bikeAnalysis';

// Swedish display labels for the prototype's English option values.
const LABELS: Record<string, string> = {
  'road bike': 'Racercykel',
  'mountain bike': 'Mountainbike',
  'hybrid bike': 'Hybridcykel',
  'city bike': 'Stadscykel',
  'kids bike': 'Barncykel',
  'cargo bike': 'Lastcykel',
  black: 'Svart', white: 'Vit', red: 'Röd', blue: 'Blå', green: 'Grön',
  yellow: 'Gul', orange: 'Orange', purple: 'Lila', pink: 'Rosa', brown: 'Brun',
  gray: 'Grå', silver: 'Silver', gold: 'Guld', navy: 'Marinblå',
  maroon: 'Vinröd', teal: 'Blågrön', lime: 'Limegrön', cyan: 'Cyan',
  magenta: 'Magenta', beige: 'Beige',
  none: 'Ingen',
  external: 'Utvändig',
  hub: 'Nav',
  'mechanical disc': 'Mekanisk skivbroms',
  'hydraulic disc': 'Hydraulisk skivbroms',
  'roller brake': 'Rullbroms',
  'mechanical rim': 'Fälgbroms',
  'foot brake': 'Fotbroms',
  other: 'Övrigt',
};

/** "2 klingor", "12 växlar", "Shimano", "Elsystem Bosch": the bike's gear and electric system, for chips. */
export function bikeSystemLabels(
  bike: Pick<BikeData['bike'], 'chainring_count' | 'gear_count' | 'gear_system' | 'electric_system'>
): string[] {
  return [
    bike.chainring_count ? `${bike.chainring_count} ${bike.chainring_count === 1 ? 'klinga' : 'klingor'}` : '',
    bike.gear_count ? `${bike.gear_count} ${bike.gear_count === 1 ? 'växel' : 'växlar'}` : '',
    bike.gear_system ? `${bikeLabel(bike.gear_system)}${bike.gear_system === 'other' ? ' växelsystem' : ''}` : '',
    bike.electric_system ? `Elsystem ${bike.electric_system}` : '',
  ].filter(Boolean);
}

/** The Swedish label of a bike option value; unknown values are shown as is. */
export const bikeLabel = (value: string) => LABELS[value] ?? value;
