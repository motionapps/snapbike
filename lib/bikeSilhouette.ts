import type { BikeData } from './bikeAnalysis';

type BikeType = BikeData['bike']['bike_type'];

export const SILHOUETTE_IMAGES: Record<BikeType, number> = {
  'road bike': require('../assets/silhouettes/road.png'),
  'mountain bike': require('../assets/silhouettes/mountain.png'),
  'hybrid bike': require('../assets/silhouettes/hybrid.png'),
  'city bike': require('../assets/silhouettes/city.png'),
  'kids bike': require('../assets/silhouettes/kids.png'),
  'cargo bike': require('../assets/silhouettes/cargo.png'),
};

/** Silhouette image aspect ratio (width / height). */
export const SILHOUETTE_ASPECT = 1000 / 600;

/** The silhouette to show for a bike; hybrid when the bike is unknown. */
export function silhouetteType(bike: BikeData | null): BikeType {
  const type = bike?.bike.bike_type;
  return type && type in SILHOUETTE_IMAGES ? type : 'hybrid bike';
}

type Point = [x: number, y: number];

type Anchors = Record<
  | 'rear'
  | 'front'
  | 'bb'
  | 'pedal'
  | 'saddle'
  | 'seatpost'
  | 'frame'
  | 'cables'
  | 'hoses'
  | 'stem'
  | 'headset'
  | 'accessories'
  | 'fork'
  | 'derailleur'
  | 'kickstand',
  Point
> & {
  /** Wheel radius, to the middle of the tire. */
  rearRadius: number;
  frontRadius: number;
};

/**
 * Where the parts are in each silhouette, in 1000x600 coordinates. Bikes drawn
 * without a derailleur have that point on the rear hub.
 */
const ANCHORS: Record<BikeType, Anchors> = {
  'road bike': {
    rear: [229, 363],
    front: [773, 363],
    bb: [464, 407],
    pedal: [528, 457],
    saddle: [378, 90],
    seatpost: [392, 150],
    frame: [431, 282],
    cables: [538, 154],
    hoses: [586, 275],
    stem: [672, 85],
    headset: [684, 143],
    accessories: [795, 67],
    fork: [732, 261],
    derailleur: [246, 421],
    kickstand: [420, 504],
    rearRadius: 178,
    frontRadius: 178,
  },
  'mountain bike': {
    rear: [225, 376],
    front: [778, 372],
    bb: [437, 394],
    pedal: [504, 409],
    saddle: [346, 103],
    seatpost: [366, 168],
    frame: [406, 295],
    cables: [512, 175],
    hoses: [552, 261],
    stem: [648, 89],
    headset: [665, 129],
    accessories: [678, 69],
    fork: [741, 288],
    derailleur: [233, 434],
    kickstand: [432, 494],
    rearRadius: 166,
    frontRadius: 162,
  },
  'city bike': {
    rear: [244, 400],
    front: [763, 397],
    bb: [464, 431],
    pedal: [534, 485],
    saddle: [386, 144],
    seatpost: [399, 201],
    frame: [430, 296],
    cables: [554, 276],
    hoses: [594, 330],
    stem: [655, 73],
    headset: [669, 148],
    accessories: [756, 144],
    fork: [718, 309],
    derailleur: [271, 406],
    kickstand: [433, 538],
    rearRadius: 169,
    frontRadius: 169,
  },
  'cargo bike': {
    rear: [181, 378],
    front: [865, 403],
    bb: [363, 392],
    pedal: [417, 432],
    saddle: [301, 160],
    seatpost: [310, 212],
    frame: [336, 299],
    cables: [529, 276],
    hoses: [475, 386],
    stem: [515, 114],
    headset: [527, 183],
    accessories: [672, 282],
    fork: [848, 351],
    derailleur: [205, 384],
    kickstand: [622, 450],
    rearRadius: 127,
    frontRadius: 85,
  },
  'kids bike': {
    rear: [239, 419],
    front: [756, 417],
    bb: [439, 422],
    pedal: [516, 458],
    saddle: [351, 165],
    seatpost: [370, 237],
    frame: [408, 327],
    cables: [513, 234],
    hoses: [558, 297],
    stem: [626, 117],
    headset: [648, 177],
    accessories: [648, 64],
    fork: [713, 327],
    derailleur: [269, 426],
    kickstand: [430, 537],
    rearRadius: 143,
    frontRadius: 143,
  },
  'hybrid bike': {
    rear: [233, 375],
    front: [787, 371],
    bb: [465, 406],
    pedal: [540, 411],
    saddle: [382, 84],
    seatpost: [393, 147],
    frame: [431, 294],
    cables: [540, 169],
    hoses: [579, 281],
    stem: [681, 89],
    headset: [700, 147],
    accessories: [208, 166],
    fork: [751, 281],
    derailleur: [246, 435],
    kickstand: [431, 512],
    rearRadius: 166,
    frontRadius: 160,
  },
};

const offset = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];

/** Marker position per inspection item id. */
const POSITIONS: Record<string, (a: Anchors) => Point> = {
  'ground-headset': (a) => a.headset,
  'rear-tire': (a) => offset(a.rear, 0, -a.rearRadius),
  'rear-rim': (a) => offset(a.rear, -0.9 * a.rearRadius, 0),
  'rear-hub': (a) => offset(a.rear, -25, -15),
  'rear-axle': (a) => offset(a.rear, -45, 25),
  'rear-brake': (a) => offset(a.rear, 0.6 * a.rearRadius, -0.75 * a.rearRadius),
  'drive-cassette': (a) => offset(a.rear, 22, 5),
  'drive-chain': (a) => [(a.rear[0] + a.bb[0]) / 2, (a.rear[1] + a.bb[1]) / 2 + 25],
  'drive-derailleur': (a) => a.derailleur,
  'drive-bb': (a) => a.bb,
  'drive-chainrings': (a) => offset(a.bb, 35, -25),
  'drive-pedals': (a) => a.pedal,
  'mid-cables': (a) => a.cables,
  'mid-hoses': (a) => a.hoses,
  'mid-frame': (a) => a.frame,
  'mid-stem': (a) => a.stem,
  'mid-saddle': (a) => a.saddle,
  'mid-accessories': (a) => a.accessories,
  'mid-kickstand': (a) => a.kickstand,
  'front-tire': (a) => offset(a.front, 0, -a.frontRadius),
  'front-rim': (a) => offset(a.front, 0.9 * a.frontRadius, 0),
  'front-hub': (a) => a.front,
  'front-axle': (a) => offset(a.front, 32, 25),
  'front-brake': (a) => offset(a.front, -0.4 * a.frontRadius, -0.9 * a.frontRadius),
  'extra-suspension': (a) => a.fork,
  'extra-dropper': (a) => a.seatpost,
};

/** Marker position as percentages of the image, or null if the item has no spot. */
export function markerPosition(
  itemId: string,
  type: BikeType
): { left: `${number}%`; top: `${number}%` } | null {
  const point = POSITIONS[itemId]?.(ANCHORS[type]);
  if (!point) return null;
  return { left: `${point[0] / 10}%`, top: `${point[1] / 6}%` };
}
