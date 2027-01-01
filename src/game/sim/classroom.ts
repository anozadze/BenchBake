import { AVATAR_CHOICES, type JuryCharacter, type JuryHat } from '../avatarChoices';
import { mulberry32 } from './rng';

/**
 * Classroom sessions: after each Phase-1 round one setup (RDE / GDE / MEA),
 * after Phase 1 a three-setup recap, after Phase 2 the reproducibility recap.
 */
export type ClassroomSession = 'r1' | 'r2' | 'r3' | 'p1' | 'p2';
export const CLASSROOM_SLIDES: Record<ClassroomSession, readonly number[]> = {
  r1: [0],
  r2: [1],
  r3: [2],
  p1: [3],
  p2: [4, 5, 6, 7],
};
export function classroomAfter(roundIndex: number): ClassroomSession | null {
  return roundIndex === 0 ? 'r1' : roundIndex === 1 ? 'r2' : null;
}
/** After the jury passes (round 3 = Phase 1 end): the MEA session, then the Phase-1 recap. */
export const AFTER_PHASE_1: readonly ClassroomSession[] = ['r3', 'p1'];
/** After the certified ending (Phase 2 end). */
export const AFTER_PHASE_2: readonly ClassroomSession[] = ['p2'];
/** Same palette and avatar parts as the jury, seeded once per classroom visit. */
export function classmates(seed: number): JuryCharacter[] {
  const random = mulberry32(seed);
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const hats: readonly JuryHat[] = ['toque', 'cap', 'beret', 'bandana', 'none'];
  return Array.from({ length: 12 }, () => ({
    skin: pick(AVATAR_CHOICES.skin), hair: pick(AVATAR_CHOICES.hair),
    apron: pick(AVATAR_CHOICES.apron), shirt: pick(AVATAR_CHOICES.shirt), hat: pick(hats),
    hairLength: Math.floor(random() * 3) as 0 | 1 | 2,
    build: Math.floor(random() * 3) as 0 | 1 | 2,
  }));
}
