# Bugsnax 2.0: Under the Sea in the Sky

A 3D cartoon creature-catching adventure game designed by **Colby (Primary 7W)** and built for the web with Three.js, TypeScript, Vite, and procedural Web Audio.

## Features
- **50 Floating Sky-Ocean Levels** across 4 themed zones: *Coral Meadow Shoals*, *Kelp Canopy Cascades*, *Frosted Reef Spires*, and *Tempest Pizza Atoll*.
- **4 Boss Battles**:
  - **Level 10 — Mama Melon** (Common Boss · 100 pts): Rolling charges, shockwave slams, and rolling melon slices.
  - **Level 25 — Mega Maki** (Rare Boss · 200 pts): Giant segmented sushi dragon weaving through the sky-ocean.
  - **Level 40 — Daddy Cakelegs** (Epic Boss · 400 pts): Giant 3-tier birthday cake walking on lit candle legs with stomp shockwaves and frosting lobs.
  - **Level 50 — Mothza Supreme** (Legendary Boss · 600 pts): Flying pepperoni-pizza moth with bombs, wind gusts, and swoop dives—leading into the Grand Finale rescue of the Long-Lost Journalist!
- **Dual Camera (`V`)**: Seamlessly switch between Third-Person and First-Person (with animated Snack Trap viewmodel).
- **Pet Sanctuary & Grumpus Skins**: Raise caught Bugsnax and bosses as 3D Pet Helpers, level them up with Snack Treats, and unlock 8 Grumpus outfits.
- **Hidden Secret Areas**: Walk through cascading waterfalls into Hidden Waterfall Grottos and ride Bubble Geysers up to Floating Sky-Coral Ledges.
- **100% Static & Self-Contained**: All 3D models, procedural canvas textures, and Web Audio soundscapes run completely client-side with `localStorage` saves—ready for Cloudflare Pages.

## Development & Build

```bash
npm install
npm run dev
npm run build
```

To build and copy into `P7W-Class-Arcade`:

```bash
npm run build:arcade -- ../P7W-Class-Arcade
```
