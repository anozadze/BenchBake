export const SLIDE_IMAGES = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  url: `${import.meta.env.BASE_URL}slides/slide-${n}.png`,
}));
export const SLIDE_TITLES = [
  "Round 1 · Test oven = RDE",
  "Round 2 · Service oven = GDE",
  "Round 3 · Competition oven = MEA",
  "After Phase 1 · RDE – GDE – MEA (Ehelebe Fig. 1)",
  "After Phase 2 · Four kitchens, one recipe",
  "After Phase 2 · One protocol, four GDE setups (Fig. 2)",
  "After Phase 2 · Four trays: reproducibility & fidelity",
  "After Phase 2 · Inter-lab comparison (Fig. 4)",
];
// Figure sources and licenses: public/slides/CREDITS.md
