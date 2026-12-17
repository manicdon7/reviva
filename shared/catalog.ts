// The fixed list of activities Reviva supports. People choose from it; nothing else is accepted, so
// every activity has real quests, a category and safety guidance. No imports: both sides use this.

export type ActivityCategory = 'outdoor' | 'food' | 'fitness' | 'culture' | 'chill';

/**
 * How much care a challenge needs. Medium and high ask the person to read the safety notes and
 * agree before they accept a quest ("accept the challenge, safely").
 */
export type Risk = 'low' | 'medium' | 'high';

export type CatalogEntry = {
  id: string;
  category: ActivityCategory;
  risk: Risk;
  /** Short, specific safety notes shown when a challenge is accepted. */
  tips: string[];
};

type Row = [id: string, category: ActivityCategory, risk: Risk, ...tips: string[]];

// Order matters: the first 14 are the everyday ones shown first in pickers.
const ROWS: Row[] = [
  [
    'swimming',
    'fitness',
    'medium',
    'Swim where a lifeguard is on duty, or with a buddy.',
    'Never swim alone in open water, and get out if you feel cramps or dizziness.',
  ],
  ['badminton', 'fitness', 'low', 'Warm up your shoulders and ankles before playing.'],
  [
    'cycling',
    'outdoor',
    'medium',
    'Wear a helmet and use lights after dusk.',
    'Follow traffic rules and keep to safe, familiar roads.',
  ],
  [
    'running',
    'fitness',
    'low',
    'Build distance slowly and stop if something hurts.',
    'Run in well-lit, populated places and carry water in the heat.',
  ],
  ['drawing', 'culture', 'low'],
  [
    'gym',
    'fitness',
    'medium',
    'Learn the movement with light weights first, and use a spotter for heavy lifts.',
    'Stop a set if your form breaks down.',
  ],
  ['yoga', 'fitness', 'low', 'Go only as far as feels comfortable. Pain is a signal to ease off.'],
  ['football', 'fitness', 'low', 'Wear proper shoes and shin guards, and warm up before a match.'],
  ['cricket', 'fitness', 'low', 'Use a helmet and pads when batting against hard balls.'],
  ['basketball', 'fitness', 'low', 'Warm up your ankles and knees, and play on a clean, dry court.'],
  [
    'hiking',
    'outdoor',
    'medium',
    'Tell someone your route and return time, and carry water.',
    'Turn back if the weather changes or daylight is running out.',
  ],
  ['dance', 'fitness', 'low', 'Clear the floor and wear shoes that suit the surface.'],
  ['meditation', 'chill', 'low'],
  ['reading', 'chill', 'low'],

  // Sport and fitness
  ['walking', 'outdoor', 'low', 'Choose lit, busy routes after dark and stay aware of traffic.'],
  ['table tennis', 'fitness', 'low'],
  ['tennis', 'fitness', 'low', 'Warm up your shoulders and wrists, and drink water between games.'],
  ['volleyball', 'fitness', 'low', 'Tape or support weak fingers and ankles, and warm up first.'],
  [
    'skating',
    'fitness',
    'high',
    'Wear a helmet, wrist guards and knee pads every time.',
    'Skate on smooth, traffic-free ground and learn to fall and stop first.',
  ],
  [
    'boxing',
    'fitness',
    'high',
    'Train with a qualified coach and wear gloves and wraps.',
    'Never spar without a mouthguard, and keep contact light unless supervised.',
  ],
  ['zumba', 'fitness', 'low'],
  ['pilates', 'fitness', 'low', 'Keep your neck and lower back relaxed, and stop if you feel strain.'],
  [
    'kabaddi',
    'fitness',
    'medium',
    'Play on soft ground with a coach or experienced players nearby.',
    'Warm up thoroughly: sudden sprints and tackles strain cold muscles.',
  ],
  [
    'karate',
    'fitness',
    'high',
    'Train under an instructor, and keep contact controlled.',
    'Wear protective gear for sparring.',
  ],
  ['squash', 'fitness', 'medium', 'Wear protective eyewear: the ball is fast and small.'],
  [
    'calisthenics',
    'fitness',
    'medium',
    'Master the basic version of a move before trying a harder one.',
    'Train on a stable bar or surface and keep the area clear.',
  ],
  ['skipping', 'fitness', 'low', 'Jump on a flat, cushioned surface and wear supportive shoes.'],
  ['stretching', 'fitness', 'low', 'Stretch to a mild pull, never to pain, and do not bounce.'],
  ['aerobics', 'fitness', 'low'],
  ['athletics', 'fitness', 'medium', 'Warm up fully before sprints or jumps, and use proper footwear.'],
  ['throwball', 'fitness', 'low'],
  [
    'archery',
    'fitness',
    'high',
    'Shoot only at a marked range with an instructor present.',
    'Never point a bow at anyone, and wait for the all-clear before collecting arrows.',
  ],
  [
    'trail running',
    'outdoor',
    'medium',
    'Watch your footing and carry water.',
    'Tell someone your route, and avoid remote trails alone.',
  ],

  // Outdoors
  [
    'rock climbing',
    'outdoor',
    'high',
    'Climb only with trained supervision, a harness and a belay partner, or on low boulders with crash pads.',
    'Check every knot and buckle twice before leaving the ground.',
  ],
  [
    'kayaking',
    'outdoor',
    'high',
    'Wear a life jacket and go with a guide or buddy.',
    'Stay in calm water and check the weather before you start.',
  ],
  ['birdwatching', 'outdoor', 'low', 'Stay on paths and keep a respectful distance from nests.'],
  ['gardening', 'outdoor', 'low', 'Wear gloves, wash your hands after, and drink water in the sun.'],
  [
    'camping',
    'outdoor',
    'high',
    'Camp only at permitted sites with an experienced group.',
    'Carry water, a first-aid kit and a light, and tell someone your plan.',
  ],
  ['stargazing', 'outdoor', 'low', 'Go with a friend to a safe, open place and carry a torch.'],
  [
    'surfing',
    'outdoor',
    'high',
    'Surf only with an instructor on a lifeguarded beach.',
    'Learn to read currents, and never surf alone.',
  ],
  ['sailing', 'outdoor', 'high', 'Wear a life jacket and sail with a qualified skipper.'],
  [
    'horse riding',
    'outdoor',
    'high',
    'Ride with a certified instructor and a hard hat.',
    'Wear boots with a heel and listen to the horse handler.',
  ],
  ['beach cleanup', 'outdoor', 'low', 'Wear gloves and closed shoes, and never touch sharp or unknown items.'],
  ['rowing', 'outdoor', 'medium', 'Wear a life jacket on open water and row with a coach or buddy.'],
  ['paddleboarding', 'outdoor', 'medium', 'Wear a life jacket and a leash, and stay in calm water near the shore.'],
  ['cycling trip', 'outdoor', 'medium', 'Wear a helmet, carry a repair kit and water, and ride in a group.'],
  ['sunrise watching', 'outdoor', 'low', 'Go to a safe, public viewpoint with a friend.'],
  ['geocaching', 'outdoor', 'low', 'Stay on public land, and never climb or enter unsafe places.'],
  [
    'fishing',
    'outdoor',
    'medium',
    'Fish with an adult or buddy, wear a life jacket near deep water, and handle hooks carefully.',
  ],

  // Creative and learning
  ['photography', 'culture', 'low', 'Ask before photographing people, and watch your footing while framing a shot.'],
  ['painting', 'culture', 'low'],
  ['writing', 'culture', 'low'],
  ['singing', 'culture', 'low'],
  ['guitar', 'culture', 'low'],
  ['piano', 'culture', 'low'],
  ['pottery', 'culture', 'low'],
  ['knitting', 'culture', 'low'],
  ['crochet', 'culture', 'low'],
  ['sewing', 'culture', 'low', 'Keep needles and scissors capped and stored when not in use.'],
  ['calligraphy', 'culture', 'low'],
  ['origami', 'culture', 'low'],
  ['violin', 'culture', 'low'],
  ['drums', 'culture', 'low', 'Protect your ears with plugs during long sessions.'],
  ['flute', 'culture', 'low'],
  ['ukulele', 'culture', 'low'],
  ['classical dance', 'culture', 'low', 'Warm up your knees and ankles, and stop on any sharp joint pain.'],
  ['coding', 'culture', 'low', 'Take a short break every hour to rest your eyes and wrists.'],
  ['public speaking', 'culture', 'low'],
  ['language learning', 'culture', 'low'],
  ['poetry', 'culture', 'low'],
  ['filmmaking', 'culture', 'low', 'Get permission before filming people or private places.'],
  ['podcasting', 'culture', 'low'],
  ['theatre', 'culture', 'low'],
  ['museum visits', 'culture', 'low'],

  // Mind and community
  ['journaling', 'chill', 'low'],
  ['chess', 'chill', 'low'],
  ['volunteering', 'chill', 'low', 'Volunteer with registered groups, and meet in public places.'],
  ['board games', 'chill', 'low'],
  ['puzzles', 'chill', 'low'],
  ['carrom', 'chill', 'low'],
  ['sudoku', 'chill', 'low'],
  ['breathing', 'chill', 'low', 'Breathe gently. If you feel dizzy, return to normal breathing.'],
  ['gratitude', 'chill', 'low'],
  ['digital detox', 'chill', 'low'],
  ['movie nights', 'chill', 'low'],
  ['picnic', 'chill', 'low', 'Choose a public, safe spot, and keep food covered and cool.'],

  // Food
  [
    'cooking',
    'food',
    'medium',
    'Keep handles turned in, knives sharp and your hands dry near heat.',
    'Wash hands and surfaces, and cook meat and eggs through.',
  ],
  ['baking', 'food', 'medium', 'Use oven gloves and let trays cool before touching them.'],
  ['meal prep', 'food', 'low', 'Cool food quickly, store it covered, and eat it within three days.'],
  ['street food trail', 'food', 'low', 'Choose busy stalls with fresh food and clean water, and go with a friend.'],
  ['coffee brewing', 'food', 'low', 'Pour hot water slowly and away from your hands.'],
  ['regional cuisine', 'food', 'low'],
  ['smoothies', 'food', 'low', 'Unplug the blender before cleaning, and mind the blades.'],
];

export const CATALOG: CatalogEntry[] = ROWS.map(([id, category, risk, ...tips]) => ({ id, category, risk, tips }));

export const ACTIVITY_IDS: readonly string[] = CATALOG.map((e) => e.id);

const BY_ID = new Map(CATALOG.map((e) => [e.id, e]));

export const inCatalog = (id: string): boolean => BY_ID.has(id);
export const catalogEntry = (id: string): CatalogEntry | undefined => BY_ID.get(id);

/** Tips for an activity plus the standing reminders every challenge carries. */
export const UNIVERSAL_SAFETY = [
  'Go at your own pace. A challenge is never worth an injury.',
  'Stop if you feel pain, dizziness or unwell, and ask for help.',
  'Do it in a public, safe place, and let someone know where you are.',
];

export const RISK_LABEL: Record<Risk, string> = {
  low: 'Low risk',
  medium: 'Take care',
  high: 'Needs supervision',
};
