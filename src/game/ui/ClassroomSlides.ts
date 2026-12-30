export const SLIDE_IMAGES = [1, 2, 3, 4, 5, 6].map((n) => ({
  url: `${import.meta.env.BASE_URL}slides/slide-${n}.png`,
}));
export const SLIDE_TITLES = [
  "Round 1 · Test oven = RDE",
  "Round 2 · Service oven = GDE",
  "Round 3 · Competition oven = MEA",
  "After Phase 1 · RDE – GDE – MEA (Ehelebe Fig. 1)",
  "After Phase 2 · Inter-lab comparison (Ehelebe Fig. 4)",
  "After Phase 2 · GDE half-cells (Ehelebe Fig. 2)",
];
// Figure sources and licenses: public/slides/CREDITS.md
