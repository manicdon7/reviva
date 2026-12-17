import { catalogEntry, type Activity, type QuestType } from '../../../shared/api.js';
import { RECIPES } from './recipes.js';

export type GeneratedQuest = [
  title: string,
  activity: Activity,
  type: QuestType,
  difficulty: 1 | 2 | 3,
  target: number,
  xp: number,
  description: string,
];

const an = (s: string) => (/^[aeiou]/i.test(s) ? `an ${s}` : `a ${s}`);
const plural = (s: string) => `${s}s`;

/**
 * Turns every recipe into a ladder of quests: four dailies, five weeklies and two "try something new"
 * stretches, from easy to hard. Titles start with a verb and name a real drill, and the description
 * says how to prove it. Pure and deterministic, so seeding twice changes nothing.
 */
export function generateQuests(): GeneratedQuest[] {
  const out: GeneratedQuest[] = [];
  for (const [activity, r] of Object.entries(RECIPES)) {
    const [a, b, c] = r.drills;
    const s = r.session;
    const proof = 'Post a photo of it as proof.';
    // Practices are time-boxed; events (a picnic, a film night) use their drill as the whole title.
    const t1 = r.plain ? a : `Spend 10 minutes on ${a}`;
    const t2 = r.plain ? b : `Work on ${b} for 15 minutes`;
    const t3 = r.plain ? c : `Spend 45 focused minutes on ${c}`;
    const w1 = r.plain ? `Do 2 ${plural(s)} on different days` : `Work on ${a} in 2 separate sessions`;
    const w2 = r.plain ? `Do ${an(s)} with someone new` : `Spend a full hour on ${c}`;
    const verb = r.plain ? 'Fit in' : 'Do';
    const d2 = r.plain ? `Plan and enjoy ${an(s)}` : `Do ${an(s)} of 30 minutes or more`;
    out.push(
      [t1, activity, 'daily', 1, 1, 10, `A short, easy start. ${proof}`],
      [t2, activity, 'daily', 1, 1, 15, `Keep it relaxed and focus on doing it well. ${proof}`],
      [d2, activity, 'daily', 2, 1, 20, `A proper session at a steady pace. ${proof}`],
      [t3, activity, 'daily', 3, 1, 30, `Pick one thing to improve and stay with it. ${proof}`],
      [
        `${verb} 3 ${plural(s)} this week`,
        activity,
        'weekly',
        1,
        3,
        40,
        `Three separate days. Post proof after each one.`,
      ],
      [w1, activity, 'weekly', 1, 2, 35, `Two sessions on different days. ${proof}`],
      [
        `Do 4 ${plural(s)} across the week`,
        activity,
        'weekly',
        2,
        4,
        55,
        `Spread them out and rest between. Post proof each time.`,
      ],
      [w2, activity, 'weekly', 2, 1, 50, `One long, focused block. ${proof}`],
      [
        `Do 5 ${plural(s)} this week and note what improved`,
        activity,
        'weekly',
        3,
        5,
        90,
        `Five days, and say in a caption what got better.`,
      ],
      [
        `Try ${r.firsts[0]}`,
        activity,
        'stretch',
        1,
        1,
        25,
        `Something new, and a little outside your comfort zone. ${proof}`,
      ],
      [`Try ${r.firsts[1]}`, activity, 'stretch', 1, 1, 25, `A first for you. ${proof}`],
    );
  }
  // Challenges that carry some risk say so in the quest itself, not only in the accept sheet.
  return out.map(([title, activity, type, difficulty, target, xp, description]) => {
    const tip = catalogEntry(activity)?.tips[0];
    const risk = catalogEntry(activity)?.risk ?? 'low';
    return [
      title,
      activity,
      type,
      difficulty,
      target,
      xp,
      risk !== 'low' && tip ? `${description} Safety: ${tip}` : description,
    ];
  });
}
