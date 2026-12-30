import { AVATAR_CHOICES, type JuryCharacter, type JuryHat } from '../avatarChoices';
import { mulberry32 } from './rng';

export const CLASSROOM_SLIDES = { 1: [0, 1, 2], 2: [3, 4] } as const;
export type ClassroomRound = keyof typeof CLASSROOM_SLIDES;
export function classroomAfter(roundIndex: number): ClassroomRound | null {
  return roundIndex === 0 ? 1 : roundIndex === 1 ? 2 : null;
}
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
