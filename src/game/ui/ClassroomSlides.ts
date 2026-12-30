export const SLIDE_IMAGES = [1, 2, 3, 4, 5].map((n) => ({
  url: `${import.meta.env.BASE_URL}slides/slide-${n}.svg`,
}));
export const SLIDE_TITLES = [
  "Three ovens, three setups",
  "Focus on the GDE",
  "A method that travels",
  "Figure 1 from Ehelebe et al. 2022",
  "Figure 2 from Ehelebe et al. 2022",
];
// TODO: Replace slides 4 and 5 with the two exact Ehelebe figures supplied by the owner.
// TODO: Confirm final lecture text and figure-specific explanations with the owner.
