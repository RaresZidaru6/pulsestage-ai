import type { ZoneName } from './mockFestival';

export type PoiCategory = 'stage' | 'food' | 'bar' | 'fun' | 'shop' | 'facility' | 'parking';
export type MapId = 'festival' | 'parking';

export interface Poi {
  id: string;
  name: string;
  category: PoiCategory;
  icon: string; // literă pentru scene, emoji pentru restul
  x: number; // coordonate în pixeli ai imaginii hărții (vezi MAPS)
  y: number;
  map: MapId;
  zone?: ZoneName; // legătura cu datele de aglomerație
  note: string;
}

// Stand / magazin fără poziție exactă: arătăm zona (Poi) în care se află
export interface Stall {
  name: string;
  category: PoiCategory;
  area: string; // id de Poi
}

export interface MapView {
  cx: number;
  cy: number;
  s: number; // latura ferestrei vizibile, în unități ale imaginii
}

export const MAPS: Record<
  MapId,
  { label: string; src: string; w: number; h: number; regions: { label: string; view: MapView }[] }
> = {
  festival: {
    label: 'Festival',
    src: '/map-festival.png',
    w: 568,
    h: 518,
    regions: [
      { label: 'Toată harta', view: { cx: 284, cy: 259, s: 568 } },
      { label: 'Scene (sud)', view: { cx: 230, cy: 400, s: 300 } },
      { label: 'Centru', view: { cx: 330, cy: 250, s: 280 } },
      { label: 'Nord', view: { cx: 300, cy: 170, s: 300 } },
      { label: 'Zona est', view: { cx: 430, cy: 300, s: 260 } },
      { label: 'Vest', view: { cx: 110, cy: 260, s: 260 } },
    ],
  },
  parking: {
    label: 'Parcare',
    src: '/map-parking.png',
    w: 563,
    h: 751,
    regions: [{ label: 'Toată harta', view: { cx: 281, cy: 375, s: 751 } }],
  },
};

export const CATEGORIES: { id: PoiCategory; label: string; color: string }[] = [
  { id: 'stage', label: 'Scene', color: '#8e3fd6' },
  { id: 'food', label: 'Mâncare', color: '#e8590c' },
  { id: 'bar', label: 'Băuturi', color: '#0b8f8c' },
  { id: 'fun', label: 'De văzut', color: '#d6336c' },
  { id: 'shop', label: 'Magazine', color: '#c9a400' },
  { id: 'facility', label: 'Facilități', color: '#3b3a6b' },
  { id: 'parking', label: 'Parcare', color: '#5c6070' },
];

const p = (
  id: string, name: string, category: PoiCategory, icon: string,
  x: number, y: number, note = '', zone?: ZoneName, map: MapId = 'festival',
): Poi => ({ id, name, category, icon, x, y, map, zone, note });

// Poziții citite de pe harta oficială (pot fi ajustate liber)
export const POIS: Poi[] = [
  p('st-a', 'Beach, Please! Stage', 'stage', 'A', 137, 431, 'Scena principală.', 'Main Stage'),
  p('st-b', 'Essence Stage', 'stage', 'B', 469, 184, 'Scena Essence.'),
  p('st-c', 'Nibiru Arena', 'stage', 'C', 303, 439, 'Arena pentru techno.', 'Techno Tent'),
  p('st-d', 'The Fool Stand-up Comedy', 'stage', 'D', 399, 351, 'Stand-up comedy.'),
  p('mu-q', 'Eclipse Music Spot', 'stage', 'Q', 260, 298, 'Loc de muzică.'),
  p('mu-r', 'Domeniile Mitroi', 'stage', 'R', 245, 301, 'Loc de muzică și degustări.'),
  p('mu-s', 'The Bus', 'stage', 'S', 259, 312, 'Autobuz-scenă.'),

  p('fn-e', 'Hype Play', 'fun', '🎮', 424, 379, 'Jocuri și activități.'),
  p('fn-f', 'Amusement Park', 'fun', '🎢', 163, 151, 'Parc de distracții.'),
  p('fn-g', 'Dinner in the Sky', 'fun', '🍽️', 94, 234),
  p('fn-i', 'Nibiru Space Theatre', 'fun', '🚀', 379, 290),
  p('fn-j', 'Lidl Tower', 'fun', '🗼', 249, 320),
  p('fn-h', 'Roata mare', 'fun', '🎡', 427, 172),
  p('fn-k', 'Internet Cafe: Aryo Gaming', 'fun', '🕹️', 423, 281),
  p('fn-l', 'Soundwaves Tattoo', 'fun', '✒️', 442, 291),
  p('sp-n', 'Teren de baschet by BT', 'fun', '🏀', 228, 224),
  p('sp-o', 'Terenuri de padel by Lidl', 'fun', '🎾', 256, 224),
  p('sp-p', 'Roller Rink by Energy Games', 'fun', '🛼', 77, 276),
  p('fn-v', 'VIP Zone', 'fun', '⭐', 55, 345, 'Zona VIP.'),
  p('fn-cg', 'Chill Garden (gazon)', 'fun', '🌿', 322, 350, 'Loc de relaxare și regrupare.', 'Chill Garden'),

  p('fd-n', 'Food Court Nord', 'food', '🍔', 300, 165, 'Standuri de mâncare lângă intrare.', 'Food Court Nord'),
  p('fd-c', 'Food Court Centru', 'food', '🍕', 340, 232, 'Pizza, burgeri, shaorma.'),
  p('fd-e', 'Food Court Est', 'food', '🌮', 410, 255, 'Street food în zona est.'),

  p('br-c', 'Bar Central', 'bar', '🍹', 254, 288, 'Băuturi și apă în mijlocul festivalului.', 'Bar Central'),
  p('br-1', 'Bar Nord', 'bar', '🥤', 212, 160),
  p('br-2', 'Bar Plajă', 'bar', '🍺', 422, 189),
  p('br-3', 'Bar Est', 'bar', '🍸', 468, 236),
  p('br-4', 'Bar Hype', 'bar', '🥤', 481, 344),
  p('br-5', 'Bar Scena A', 'bar', '🍹', 85, 348),
  p('br-6', 'Bar Nibiru', 'bar', '🍺', 260, 386),
  p('br-7', 'Bar Centru-Est', 'bar', '🥤', 375, 336),

  p('sh-1', 'Fashion Alley', 'shop', '👗', 320, 258, 'Magazine și branduri.'),
  p('pt-1', 'Aleea partenerilor', 'shop', '🏷️', 165, 225, 'Standuri ale partenerilor.'),
  p('pt-l', 'Lidl Store', 'shop', '🛒', 524, 225),

  p('fc-in1', 'Intrare principală (Fast Lane)', 'facility', '🚪', 22, 120, 'Check-in și intrare.'),
  p('fc-in2', 'Intrare est (Fast Lane)', 'facility', '🚪', 518, 482, 'A doua intrare.'),
  p('fc-med', 'Punct medical', 'facility', '🏥', 45, 260, 'Medici, apă gratuită, obiecte pierdute.', 'Medical & Info Point'),
  p('fc-w1', 'Toalete', 'facility', '🚻', 38, 198),
  p('fc-w2', 'Toalete', 'facility', '🚻', 33, 339),
  p('fc-w3', 'Toalete', 'facility', '🚻', 357, 402),
  p('fc-w4', 'Toalete', 'facility', '🚻', 395, 162),

  p('pk-1', 'Parcare auto', 'parking', '🅿️', 150, 70, 'Parcarea festivalului.', undefined, 'parking'),
  p('pk-2', 'Stație autobuz', 'parking', '🚌', 300, 190, 'Autobuze spre festival.', undefined, 'parking'),
  p('pk-3', 'Heliport', 'parking', '🚁', 115, 195, '', undefined, 'parking'),
  p('pk-4', 'Intrare Fast Lane', 'facility', '🚪', 492, 213, 'Intrarea în festival.', undefined, 'parking'),
  p('pk-5', 'Toalete', 'facility', '🚻', 513, 352, '', undefined, 'parking'),
  p('pk-6', 'Punct medical', 'facility', '🏥', 520, 466, '', undefined, 'parking'),
  p('pk-7', 'Toalete', 'facility', '🚻', 503, 603, '', undefined, 'parking'),
  p('pk-8', 'Zona VIP', 'fun', '⭐', 545, 570, '', undefined, 'parking'),
];

const S = (category: PoiCategory, area: string, names: string[]): Stall[] =>
  names.map((name) => ({ name, category, area }));

// Din legendele hărții oficiale. Poziția exactă a standului nu e cunoscută,
// așa că îl legăm de zona în care se află.
export const STALLS: Stall[] = [
  ...S('food', 'fd-n', [
    'American Ice Cream', 'Eat Here Donuts', 'Famous Waffles', 'Pizza Vibe', 'Nikos Greek Taverna',
    'Burgr Factory', 'Splendid Chicken', 'Cartofisserie', 'La Mici', 'The Food Story', 'Sea You Noodles',
  ]),
  ...S('food', 'fd-c', [
    'Dominos', 'Trenta Pizza', 'Shaormeria Baneasa', 'Pizza Mafia', 'Burgerini', 'KFC', 'Taco Bell',
    'Cannolesea', 'Macaroni', 'Bulevard Doner', 'Texas BBQ', 'Meat Inc', 'Panadrino', 'Vitium Burgers',
  ]),
  ...S('food', 'fd-e', [
    'Pokka Churros', 'Boutique Sweet', 'La Balci', 'Galactic Popcorn', 'Japanos', 'Gold Baklava',
    'Sombrero', 'Ikaria', 'Le Jambon', 'Transalpina', 'Krust', 'Plescavita',
  ]),
  ...S('bar', 'br-c', ['5 To Go', 'Pick Up Coffee', 'Tanz', 'Kap', 'Book Zone + Coffee', 'Altos Bar']),
  ...S('shop', 'sh-1', [
    'Poric', 'Bogas', 'Neovista', 'Made by Society', 'Norbel', 'Young Rich White', 'Ice Concept',
    'Eau Dubai', 'Flash Art', 'Secret Fashion Society', 'Nibiru Merch Store', 'Modish', 'Lainer', 'FDA',
    'Party Shop', 'Urban Brands', 'Maws Shop', 'Waxes', 'Girl Code', 'Dahlia', 'Art Area', 'Kamalion',
    'Southside', 'Barner', 'Grim',
  ]),
  ...S('shop', 'pt-1', [
    'Coca Cola', 'BT', 'eMAG', 'Glo Hilo Join the Circle', 'Sprite', 'Bump App', 'Henkel', 'Takis',
    'ASAP Romania', 'Bumbu', 'Oppo', 'Velo', 'Head & Shoulders + Old Spice', 'Jagermeister', 'Tuborg',
    'Hama', 'Red Bull', 'Kent', 'Promotors',
  ]),
];
