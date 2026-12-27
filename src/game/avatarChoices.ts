/** The player-selectable baker palette. It lives here, outside the store, so the sim can dress the jury without a circular import. */
export const AVATAR_CHOICES = {
  skin: ["#f6d2b8", "#f1b98d", "#d99a6c", "#a86a43", "#6f432a"],
  hair: ["#5a3524", "#1f1a17", "#c98a3a", "#b5432e", "#a3a3a3"],
  apron: ["#8fae98", "#e2674a", "#7fa7c9", "#e6c06a", "#b08ac9"],
  shirt: ["#2f9c8a", "#3f5f8f", "#c9573a", "#f2efe8", "#4a4a4a"],
} as const;

/** What a judge wears on their head; Baker draws each of these. */
export type JuryHat = "toque" | "cap" | "beret" | "bandana" | "none";

/** One person's look drawn from the palette: a jury judge, dressed like the player dresses their own baker. */
export interface JuryCharacter {
  skin: string;
  hair: string;
  apron: string;
  shirt: string;
  hat: JuryHat;
  /** 0 short, 1 medium, 2 long. */
  hairLength: 0 | 1 | 2;
  /** 0 thin, 1 regular, 2 thick. */
  build: 0 | 1 | 2;
}
