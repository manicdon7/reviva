// Quest recipes: for each activity, the real drills and a first-time challenge. generate.ts turns each
// recipe into a ladder of quests (easy to hard, daily and weekly, plus two "try something new" stretches).
//
// session  a noun phrase ending in "session" or similar, used like "Do 3 <session>s this week"
// drills   three specific things to practise, easiest first
// firsts   two first-time challenges, written to follow "Try ..."
//
// Time-boxed activities use "Spend 10 minutes on <drill>" style titles. Activities that are an event
// rather than a practice (a picnic, a film night) set plain: true, and their drills are full
// instructions ("Watch a film from a country you have not seen") used as the title as they are.
export type Recipe = {
  session: string;
  drills: [string, string, string];
  firsts: [string, string];
  plain?: true;
};

export const RECIPES: Record<string, Recipe> = {
  yoga: {
    session: 'yoga session',
    drills: ['sun salutations', 'standing balance poses', 'hip-opening stretches'],
    firsts: ['a beginner class at a studio or park', 'a 20-minute guided yoga video'],
  },
  football: {
    session: 'football session',
    drills: ['dribbling through cones', 'passing against a wall', 'shooting from the edge of the box'],
    firsts: ['a casual 5-a-side game', 'juggling the ball 10 times'],
  },
  cricket: {
    session: 'cricket net session',
    drills: ['batting against throw-downs', 'bowling to a stump', 'catching and fielding drills'],
    firsts: ['a net session at a local ground', 'a weekend tennis-ball match'],
  },
  basketball: {
    session: 'basketball session',
    drills: ['dribbling with both hands', 'free throws', 'layups from each side'],
    firsts: ['a pickup game at a public court', 'a shooting session at your local court'],
  },
  hiking: {
    session: 'hike',
    drills: ['a steady uphill walk', 'a trail loop at an easy pace', 'a long walk with a loaded backpack'],
    firsts: ['a short group trail walk', 'a sunrise walk on a hill near you'],
  },
  dance: {
    session: 'dance session',
    drills: ['a basic step pattern', 'a short routine to a song you like', 'freestyle to three songs'],
    firsts: ['a beginner dance class', 'learning a short routine from a video'],
  },
  meditation: {
    session: 'meditation session',
    drills: ['a body scan', 'following your breath', 'a longer silent sit'],
    firsts: ['a guided meditation from a teacher', 'a mindful walk without your phone'],
  },
  reading: {
    session: 'reading session',
    drills: ['a chapter before bed', 'a chapter of non-fiction', 'a long uninterrupted read'],
    firsts: ['a book from a genre you never read', 'a visit to a library or book club'],
  },
  walking: {
    session: 'walk',
    drills: ['a brisk walk around your block', 'a walk with good posture and long strides', 'a walk to somewhere new'],
    firsts: ['a walk to a place you have never been', 'a walking meetup with someone new'],
  },
  tennis: {
    session: 'tennis session',
    drills: ['forehand groundstrokes', 'serving to targets', 'backhand drills'],
    firsts: ['a coaching session for beginners', 'a friendly doubles game'],
  },
  painting: {
    session: 'painting session',
    drills: ['colour mixing', 'a simple landscape in three colours', 'brush control and washes'],
    firsts: ['a painting class or meetup', 'painting something from life outside'],
  },
  photography: {
    session: 'photo walk',
    drills: ['framing with the rule of thirds', 'shooting in golden-hour light', 'close-up detail shots'],
    firsts: ['a photo walk with a group', 'a portrait of a friend, with their permission'],
  },
  writing: {
    session: 'writing session',
    drills: ['free-writing without stopping', 'describing a place in detail', "editing yesterday's page"],
    firsts: ['a short story under 500 words', 'a writing meetup or open mic'],
  },
  cooking: {
    session: 'cooking session',
    drills: ['knife skills', 'cooking a one-pot meal', 'cooking a dish from a region you have not tried'],
    firsts: ['a recipe with five new ingredients', 'cooking a full meal for friends'],
  },
  chess: {
    session: 'chess session',
    drills: ['tactics puzzles', 'a full game against a bot', 'opening principles'],
    firsts: ['a game against a friend over the board', 'a chess club evening'],
  },
  coding: {
    session: 'coding session',
    drills: ['a small coding exercise', 'reading and fixing a bug', 'building one feature of a side project'],
    firsts: ['a small project you can finish in a weekend', 'a coding meetup or study group'],
  },

  // Sport and fitness
  'table tennis': {
    session: 'table tennis session',
    drills: ['forehand rallies', 'serve variations', 'backspin and topspin strokes'],
    firsts: ['a friendly match at a club', 'learning a new serve'],
  },
  volleyball: {
    session: 'volleyball session',
    drills: ['passing with your forearms', 'setting to a partner', 'serving into zones'],
    firsts: ['a casual game at a public court', 'a beginner drill session'],
  },
  skating: {
    session: 'skating session',
    drills: ['balancing on one foot', 'stopping safely', 'gentle turns and crossovers'],
    firsts: ['a lesson at a skate park or rink', 'a slow group skate'],
  },
  boxing: {
    session: 'boxing session',
    drills: ['footwork and stance', 'shadow boxing', 'pad work with a coach'],
    firsts: ['a beginner class with a coach', 'a fitness boxing workout'],
  },
  zumba: {
    session: 'zumba session',
    drills: ['basic salsa steps', 'a warm-up routine', 'a full song at high energy'],
    firsts: ['a group class near you', 'a 30-minute zumba video'],
  },
  pilates: {
    session: 'pilates session',
    drills: ['core breathing', 'the hundred and leg circles', 'a mat flow'],
    firsts: ['a beginner studio class', 'a guided mat video'],
  },
  kabaddi: {
    session: 'kabaddi session',
    drills: ['raiding footwork', 'ankle-hold escapes', 'chain defence positions'],
    firsts: ['a practice with a local team', 'a friendly match with a coach nearby'],
  },
  karate: {
    session: 'karate session',
    drills: ['basic stances', 'punching and blocking combinations', 'a short kata'],
    firsts: ['a trial class at a dojo', 'a beginner belt session'],
  },
  squash: {
    session: 'squash session',
    drills: ['wall rallies', 'drives along the side wall', 'serves to the back corner'],
    firsts: ['a coached beginner session', 'a friendly squash game'],
  },
  calisthenics: {
    session: 'calisthenics session',
    drills: ['push-up variations', 'assisted pull-ups', 'plank and hollow holds'],
    firsts: ['a first strict pull-up attempt, with a spotter', 'a beginner skills workshop'],
  },
  skipping: {
    session: 'skipping session',
    drills: ['basic bounce', 'alternate-foot steps', 'two-minute intervals'],
    firsts: ['a skipping workout from a video', 'learning a double-under'],
  },
  stretching: {
    session: 'stretching session',
    drills: ['hamstring and calf stretches', 'a hip mobility routine', 'shoulder and neck mobility'],
    firsts: ['a full-body mobility video', 'a morning stretch routine'],
  },
  aerobics: {
    session: 'aerobics session',
    drills: ['step touches and grapevines', 'a low-impact cardio routine', 'a high-energy full routine'],
    firsts: ['a group class', 'a 30-minute aerobics video'],
  },
  athletics: {
    session: 'track session',
    drills: ['sprint starts', 'relaxed 200 m strides', 'a standing long jump'],
    firsts: ['a beginner session with a track club', 'timing yourself over 100 m'],
  },
  throwball: {
    session: 'throwball session',
    drills: ['catching and throwing in pairs', 'serving over the net', 'quick passes in a circle'],
    firsts: ['a friendly throwball game', 'a drill session with a team'],
  },
  archery: {
    session: 'archery session',
    drills: ['stance and bow grip', 'drawing and releasing at a target', 'grouping arrows at 10 m'],
    firsts: ['a beginner session at a range', 'a coached target shoot'],
  },
  'trail running': {
    session: 'trail run',
    drills: ['an easy trail jog', 'hill repeats at a comfortable pace', 'a longer steady trail run'],
    firsts: ['a group trail run', 'a short run on a park trail'],
  },

  // Outdoors
  'rock climbing': {
    session: 'climbing session',
    drills: [
      'footwork on easy walls',
      'traversing along the bottom of a wall',
      'climbing a graded easy route with a belayer',
    ],
    firsts: ['a beginner session at a climbing gym', 'a bouldering intro with mats'],
  },
  kayaking: {
    session: 'paddling session',
    drills: ['forward strokes in calm water', 'turning and steering', 'a short out-and-back paddle'],
    firsts: ['a guided paddle', 'a beginner paddling lesson'],
  },
  birdwatching: {
    session: 'birdwatching outing',
    drills: ['spotting five birds', 'learning three calls', 'keeping a bird list'],
    firsts: ['a guided bird walk', 'a sunrise outing with binoculars'],
  },
  gardening: {
    session: 'gardening session',
    drills: ['watering and pruning', 'sowing seeds', 'composting kitchen scraps'],
    firsts: ['growing herbs on a windowsill', 'a community garden visit'],
  },
  camping: {
    session: 'camping trip',
    drills: ['Pitch a tent in your garden or a park', 'Pack a daypack for a trip', 'Plan a trip at a permitted site'],
    firsts: ['a one-night trip with an experienced group', 'a backyard campout with friends'],
    plain: true,
  },
  stargazing: {
    session: 'stargazing night',
    drills: ['Find 3 constellations', 'Spot a planet', 'Use a star-map app to name 5 stars'],
    firsts: ['a night at a dark-sky spot with friends', 'a stargazing meetup'],
    plain: true,
  },
  surfing: {
    session: 'surf session',
    drills: ['paddling on a board', 'popping up on the sand', 'catching whitewater waves'],
    firsts: ['a lesson with an instructor', 'a beginner surf camp day'],
  },
  sailing: {
    session: 'sailing outing',
    drills: ['learning the parts of a boat', 'tying four basic knots', 'steering in light wind'],
    firsts: ['a taster sail with a skipper', 'a beginner sailing course day'],
  },
  'horse riding': {
    session: 'riding lesson',
    drills: ['mounting and posture', 'walking and halting', 'a slow trot'],
    firsts: ['a first lesson at a stable', 'grooming and feeding a horse'],
  },
  'beach cleanup': {
    session: 'cleanup drive',
    drills: ['Pick up litter for 20 minutes', 'Sort what you collect for recycling', 'Fill 1 full bag of litter'],
    firsts: ['a group cleanup', 'organising a small cleanup with friends'],
    plain: true,
  },
  rowing: {
    session: 'rowing session',
    drills: ['the rowing stroke on a machine', 'a steady 10-minute row', 'short interval pulls'],
    firsts: ['an on-water lesson with a coach', 'a rowing club open day'],
  },
  paddleboarding: {
    session: 'paddleboarding session',
    drills: ['standing up on calm water', 'paddling in a straight line', 'turning around'],
    firsts: ['a lesson on a calm lake', 'a sunset paddle with a group'],
  },
  'cycling trip': {
    session: 'cycling trip',
    drills: ['Ride 20 km at an easy pace', 'Plan a route with a snack stop', 'Ride a route with a short climb'],
    firsts: ['a group day ride', 'a ride to a place you have never visited'],
    plain: true,
  },
  'sunrise watching': {
    session: 'sunrise outing',
    drills: ['Wake up before dawn', 'Find a good viewpoint for sunrise', 'Take a sunrise walk'],
    firsts: ['a sunrise with friends', 'a sunrise from a new spot'],
    plain: true,
  },
  geocaching: {
    session: 'geocaching outing',
    drills: ['Find 1 cache near you', 'Log a find in the app', 'Follow a multi-cache route'],
    firsts: ['a cache in a part of town you have not seen', 'hiding a cache for others'],
    plain: true,
  },
  fishing: {
    session: 'fishing outing',
    drills: ['learning basic knots', 'casting practice', 'reading the water'],
    firsts: ['a trip with an experienced angler', 'a catch-and-release outing'],
  },

  // Creative and learning
  crochet: {
    session: 'crochet session',
    drills: ['the chain stitch', 'single crochet rows', 'a small coaster'],
    firsts: ['a beginner crochet meetup', 'a small amigurumi project'],
  },
  knitting: {
    session: 'knitting session',
    drills: ['casting on', 'knit and purl rows', 'a small swatch'],
    firsts: ['a knit-along or meetup', 'a scarf you can finish in a week'],
  },
  pottery: {
    session: 'pottery session',
    drills: ['wedging clay', 'a pinch pot', 'coil building'],
    firsts: ['a wheel-throwing class', 'a studio open evening'],
  },
  singing: {
    session: 'singing session',
    drills: ['warm-up scales', 'breath control exercises', 'one full song'],
    firsts: ['an open mic or karaoke night', 'a song recorded and shared with a friend'],
  },
  guitar: {
    session: 'guitar session',
    drills: ['three open chords', 'chord changes with a metronome', 'a simple song'],
    firsts: ['a jam with a friend', 'a beginner guitar lesson'],
  },
  piano: {
    session: 'piano session',
    drills: ['scales with both hands', 'a simple melody', 'chord progressions'],
    firsts: ['a short piece for a friend', 'a beginner piano lesson'],
  },
  sewing: {
    session: 'sewing session',
    drills: ['threading and straight stitching', 'sewing on a button', 'hemming a piece of cloth'],
    firsts: ['a simple tote bag', 'mending something you own'],
  },
  calligraphy: {
    session: 'calligraphy session',
    drills: ['basic strokes', 'a full alphabet', 'a favourite quote'],
    firsts: ['a lettering workshop', 'a hand-lettered card for someone'],
  },
  origami: {
    session: 'origami session',
    drills: ['a paper boat and crane', 'a box with a lid', 'a modular star'],
    firsts: ['a folding meetup', 'a gift made from folded paper'],
  },
  violin: {
    session: 'violin session',
    drills: ['open strings with a steady bow', 'a one-octave scale', 'a short tune'],
    firsts: ['a violin lesson', 'playing violin for a friend'],
  },
  drums: {
    session: 'drumming session',
    drills: ['a steady 4/4 beat', 'basic fills', 'playing along to a song'],
    firsts: ['a jam session', 'a beginner drum lesson'],
  },
  flute: {
    session: 'flute session',
    drills: ['tone on long notes', 'a simple scale', 'a short melody'],
    firsts: ['a flute lesson', 'playing flute for a friend'],
  },
  ukulele: {
    session: 'ukulele session',
    drills: ['four basic chords', 'a strumming pattern', 'a three-chord song'],
    firsts: ['a ukulele jam', 'a song learned from a video'],
  },
  'classical dance': {
    session: 'classical dance practice',
    drills: ['basic postures and adavus', 'hand gestures and expressions', 'a short sequence'],
    firsts: ['a class with a guru', 'watching a live performance'],
  },
  'public speaking': {
    session: 'speaking practice',
    drills: ['a one-minute talk to a mirror', 'a two-minute story told aloud', 'recording and reviewing a talk'],
    firsts: ['a Toastmasters-style meeting', 'a short talk to friends'],
  },
  'language learning': {
    session: 'language session',
    drills: ['ten new words', 'a short dialogue out loud', 'reading a short article in the language'],
    firsts: ['a conversation with a native speaker', 'a language meetup'],
  },
  poetry: {
    session: 'poetry session',
    drills: ['a four-line poem', 'a poem in a form you have not used', 'reading a poet aloud'],
    firsts: ['an open mic night', 'a poem written for a friend'],
  },
  filmmaking: {
    session: 'filming session',
    drills: ['a 30-second shot list', 'steady shots and angles', 'a short edit'],
    firsts: ['a one-minute film', 'a screening or filmmaker meetup'],
  },
  podcasting: {
    session: 'recording session',
    drills: ['a two-minute test recording', 'a short script read aloud', 'editing out mistakes'],
    firsts: ['a short episode with a friend', 'a podcast meetup'],
  },
  theatre: {
    session: 'theatre session',
    drills: ['a voice and breathing warm-up', 'a one-minute monologue', 'a short improv scene'],
    firsts: ['an improv or drama workshop', 'watching a live play'],
  },
  'museum visits': {
    session: 'museum visit',
    drills: [
      'Look at 1 exhibit for 10 minutes',
      'Note 3 things you noticed in a gallery',
      'Visit a gallery you have not been to',
    ],
    firsts: ['a guided tour', 'a museum with a friend'],
    plain: true,
  },

  // Mind and community
  journaling: {
    session: 'journaling session',
    drills: ['three lines about today', 'a page on one thing you are worried about', 'a weekly review'],
    firsts: ['a gratitude list for a month', 'a journal prompt from a book'],
  },
  volunteering: {
    session: 'volunteering shift',
    drills: [
      'Spend 1 hour helping a cause',
      'Share a skill with someone for 1 hour',
      'Help run a collection or donation drive',
    ],
    firsts: ['a first shift with a registered group', 'helping a neighbour with an errand'],
    plain: true,
  },
  'board games': {
    session: 'board game night',
    drills: [
      'Learn a new board game from its rules',
      'Play a two-player board game',
      'Teach a board game to a beginner',
    ],
    firsts: ['a board game cafe visit', 'a game night with friends'],
    plain: true,
  },
  puzzles: {
    session: 'puzzle session',
    drills: ['a 100-piece jigsaw', 'a crossword', 'a logic puzzle'],
    firsts: ['a 500-piece jigsaw', 'a puzzle swap with a friend'],
  },
  carrom: {
    session: 'carrom session',
    drills: ['striker aim practice', 'pocketing from the baseline', 'cut shots'],
    firsts: ['a friendly game with family', 'a doubles game'],
  },
  sudoku: {
    session: 'sudoku session',
    drills: ['an easy grid', 'a medium grid', 'a hard grid'],
    firsts: ['a puzzle you solve without notes', 'a timed grid'],
  },
  breathing: {
    session: 'breathing session',
    drills: ['box breathing', 'slow belly breaths', 'alternate nostril breathing'],
    firsts: ['a guided breathwork video', 'a calm-down routine for a stressful moment'],
  },
  gratitude: {
    session: 'gratitude practice',
    drills: ['Write down 3 good things from today', 'Send a thank-you message to someone', 'Take a gratitude walk'],
    firsts: ['a thank-you letter', 'a gratitude jar for the week'],
    plain: true,
  },
  'digital detox': {
    session: 'phone-free session',
    drills: ['Go 1 hour without your phone', 'Eat one meal without a screen', 'Spend an evening off social media'],
    firsts: ['a phone-free half day', 'a notification-free morning'],
    plain: true,
  },
  'movie nights': {
    session: 'movie night',
    drills: [
      'Watch a film from a country you have not seen',
      'Watch a classic you missed',
      'Watch a film and write a 3-line review',
    ],
    firsts: ['a film with friends and a talk after', 'a film outside your usual genre'],
    plain: true,
  },
  picnic: {
    session: 'picnic',
    drills: [
      'Pack a shared lunch for a picnic',
      'Have a picnic in a park with a friend',
      'Plan a picnic with a game to play',
    ],
    firsts: ['a picnic at a place you have never visited', 'a potluck with friends'],
    plain: true,
  },

  // Food
  baking: {
    session: 'baking session',
    drills: ['a simple loaf or cake', 'cookies from scratch', 'a recipe with a new technique'],
    firsts: ['a bake to share with neighbours', 'a bread from scratch'],
  },
  'meal prep': {
    session: 'meal-prep session',
    drills: ['three lunches for the week', 'a batch of one healthy sauce', 'prepping vegetables in advance'],
    firsts: ['a full week of planned meals', 'a freezer-friendly batch'],
  },
  'street food trail': {
    session: 'food trail',
    drills: ['Taste 1 new street food stall', 'Walk a food street and try 2 dishes', 'Try a stall a local recommended'],
    firsts: ['a food trail with friends', 'a regional dish you have not tasted'],
    plain: true,
  },
  'coffee brewing': {
    session: 'brewing session',
    drills: ['a pour-over', 'a French press', 'dialling in grind and water'],
    firsts: ['a coffee tasting', 'brewing for a friend'],
  },
  'regional cuisine': {
    session: 'regional cooking session',
    drills: [
      'Cook a dish from a state you have not tried',
      'Make a traditional spice blend',
      'Cook a full regional thali',
    ],
    firsts: ['a cooking class', 'a meal cooked from a family recipe'],
    plain: true,
  },
  smoothies: {
    session: 'smoothie session',
    drills: ['a fruit and yogurt smoothie', 'a green smoothie', 'a protein smoothie'],
    firsts: ['a smoothie with a new fruit', 'a smoothie for a friend'],
  },
};
