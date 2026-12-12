export type ZoneName =
  | 'Main Stage'
  | 'Techno Tent'
  | 'Chill Garden'
  | 'Food Court Nord'
  | 'Bar Central'
  | 'Medical & Info Point';

export type CrowdLevel = 'low' | 'moderate' | 'high';
export type AlertLevel = 'normal' | 'warning' | 'critical';

export interface FestivalZone {
  id: string;
  name: ZoneName;
  crowd: CrowdLevel;
  occupancy: number; // procent 0-100
  walkMinutes: number;
  x: number; // coordonate procentuale pe harta interactiva (0-100)
  y: number;
  note: string;
}

export interface ArtistSlot {
  id: string;
  artist: string;
  stage: 'Main Stage' | 'Techno Tent' | 'Chill Garden';
  genre: string;
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  day: string;
}

export interface ConciergeCard {
  title: string;
  subtitle: string;
  zone?: ZoneName;
  badge?: string;
}

export interface ChatResponsePayload {
  reply: string;
  highlight_zone?: ZoneName | null;
  cards?: ConciergeCard[];
  alert_level?: AlertLevel;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  highlightZone?: ZoneName | null;
  cards?: ConciergeCard[];
  alertLevel?: AlertLevel;
}

export const FESTIVAL_ZONES: FestivalZone[] = [
  {
    id: 'main-stage',
    name: 'Main Stage',
    crowd: 'high',
    occupancy: 86,
    walkMinutes: 4,
    x: 50,
    y: 22,
    note: 'Headliner în desfășurare — zonă foarte animată.',
  },
  {
    id: 'techno-tent',
    name: 'Techno Tent',
    crowd: 'moderate',
    occupancy: 64,
    walkMinutes: 7,
    x: 24,
    y: 44,
    note: 'Sunet intens, acces fluid pe intrarea laterală.',
  },
  {
    id: 'chill-garden',
    name: 'Chill Garden',
    crowd: 'low',
    occupancy: 28,
    walkMinutes: 6,
    x: 78,
    y: 46,
    note: 'Hamace, umbră și punct bun de regrupare cu prietenii.',
  },
  {
    id: 'food-court-nord',
    name: 'Food Court Nord',
    crowd: 'moderate',
    occupancy: 55,
    walkMinutes: 5,
    x: 68,
    y: 18,
    note: 'Timp mediu de așteptare 5-7 min la standuri.',
  },
  {
    id: 'bar-central',
    name: 'Bar Central',
    crowd: 'low',
    occupancy: 34,
    walkMinutes: 3,
    x: 48,
    y: 56,
    note: 'Cozile sunt scurte acum la stațiile de apă și băuturi.',
  },
  {
    id: 'medical-info',
    name: 'Medical & Info Point',
    crowd: 'low',
    occupancy: 15,
    walkMinutes: 4,
    x: 50,
    y: 82,
    note: 'Echipă medicală, apă gratuită și obiecte pierdute.',
  },
];

export const LINEUP_SLOTS: ArtistSlot[] = [
  {
    id: 'slot-1',
    artist: 'Nova Pulse',
    stage: 'Main Stage',
    genre: 'Electronic / Live',
    startTime: '19:00',
    endTime: '20:15',
    day: 'Sâmbătă',
  },
  {
    id: 'slot-2',
    artist: 'Klangwerk',
    stage: 'Techno Tent',
    genre: 'Peak Techno',
    startTime: '19:30',
    endTime: '21:00',
    day: 'Sâmbătă',
  },
  {
    id: 'slot-3',
    artist: 'Sora & Moss',
    stage: 'Chill Garden',
    genre: 'Ambient / Downtempo',
    startTime: '20:00',
    endTime: '21:15',
    day: 'Sâmbătă',
  },
  {
    id: 'slot-4',
    artist: 'Vektor 99',
    stage: 'Techno Tent',
    genre: 'Hard Techno',
    startTime: '21:00',
    endTime: '22:30',
    day: 'Sâmbătă',
  },
  {
    id: 'slot-5',
    artist: 'Echoes of Bucharest',
    stage: 'Main Stage',
    genre: 'Synthwave',
    startTime: '21:15',
    endTime: '22:45',
    day: 'Sâmbătă',
  },
];

export const QUICK_PROMPTS: string[] = [
  'Unde e cel mai liber bar?',
  'Fă-mi program pe Techno',
  'Mi-am pierdut prietenii',
  'Unde e punctul medical?',
];

export function getMockConciergeReply(
  prompt: string,
  userLocation: ZoneName
): ChatResponsePayload {
  const normalized = prompt.toLowerCase();

  if (normalized.includes('bar') || normalized.includes('liber')) {
    return {
      reply: `Din poziția ta (${userLocation}), Bar Central are cel mai scăzut nivel de aglomerație și este la ~3 minute de mers.`,
      highlight_zone: 'Bar Central',
      alert_level: 'normal',
      cards: [
        {
          title: 'Bar Central',
          subtitle: '34% ocupare • ~3 min mers pe jos',
          zone: 'Bar Central',
          badge: 'Liber',
        },
        {
          title: 'Chill Garden',
          subtitle: '28% ocupare • ~6 min mers pe jos',
          zone: 'Chill Garden',
          badge: 'Relax',
        },
      ],
    };
  }

  if (normalized.includes('techno')) {
    return {
      reply:
        'Pe Techno Tent ai seturi de la 19:30 (Klangwerk) și 21:00 (Vektor 99). Atenție: Vektor 99 (21:00–22:30) se suprapune parțial cu Echoes of Bucharest pe Main Stage.',
      highlight_zone: 'Techno Tent',
      alert_level: 'normal',
      cards: [
        {
          title: 'Klangwerk — Techno Tent',
          subtitle: '19:30 – 21:00 • Peak Techno',
          zone: 'Techno Tent',
          badge: 'Scene',
        },
        {
          title: 'Vektor 99 — Techno Tent',
          subtitle: '21:00 – 22:30 • Hard Techno',
          zone: 'Techno Tent',
          badge: 'Lineup',
        },
      ],
    };
  }

  if (normalized.includes('prieten')) {
    return {
      reply:
        'Cel mai simplu punct de regrupare este Chill Garden (zonă aerisită, aglomerație redusă) sau Medical & Info Point dacă aveți nevoie de asistență.',
      highlight_zone: 'Chill Garden',
      alert_level: 'warning',
      cards: [
        {
          title: 'Punct întâlnire: Chill Garden',
          subtitle: 'Zonă liniștită, vizibilitate bună • 28% ocupare',
          zone: 'Chill Garden',
          badge: 'Meetup',
        },
      ],
    };
  }

  if (normalized.includes('medical')) {
    return {
      reply:
        'Medical & Info Point este deschis non-stop în zona de sud, cu echipă de prim ajutor, apă potabilă și sprijin info.',
      highlight_zone: 'Medical & Info Point',
      alert_level: 'normal',
      cards: [
        {
          title: 'Medical & Info Point',
          subtitle: 'Prim ajutor, apă gratuită și asistență festival',
          zone: 'Medical & Info Point',
          badge: 'Info & Safety',
        },
      ],
    };
  }

  return {
    reply: `Te ajut cu rute rapide, aglomerație și program. Acum ești marcat în ${userLocation} — alege o întrebare rapidă sau scrie ce ai nevoie.`,
    highlight_zone: userLocation,
    alert_level: 'normal',
    cards: [
      {
        title: 'Bar Central',
        subtitle: 'Cea mai rapidă opțiune pentru băuturi acum',
        zone: 'Bar Central',
        badge: 'Recomandat',
      },
    ],
  };
}