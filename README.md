# Reproducible Gas Diffusion Bakes

Hi! Let's work on this iPhone- and Android-WebApp together:

Rebuild "BenchBake" as a modern 3D web game — an educational bakery game about lab reproducibility.

Baking = running electrochemical experiments on a Gas Diffusion Electrode. The game teaches how a GDE setup bridges lab scales and why detailed, reproducible protocols are what make results transferable between labs — a lucky bake is not a certified one.

Full rules, both phases, scoring, and all tuning numbers are documented in the reference repo (do NOT import its code — use it as read-only reference): https://github.com/anozadze/BenchBake — start with PROJECT-GUIDE.md at the repo root.

Binding teaching spine (keep the substance): two phases — (1) a solo campaign where the player learns that blind dial-luck fails while systematic recipes win, and (2) a franchise phase where the player's written protocol is executed by other kitchens (each with different equipment), and reproducibility + fidelity decide certification. A fragile recipe must never certify.

Three rebuild goals:

1. Game dynamics — the original is too hard: a new player should succeed within 2–3 attempts while still learning luck ≠ robustness.
2. Phase 2 — re-create the inter-lab comparison entirely with a fresh, more engaging design.
3. Visuals — re-imagine as a realistic, tactile "handy-game": propose 2–3 3D art directions (e.g. voxel/Minecraft, stylized low-poly, realistic) behind a switchable theme so the owner can pick live.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8abe6e6c-03f4-4016-befe-dcb549e4ba28).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
