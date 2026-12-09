# French Defence Studio

An interactive study studio for mastering the French Defence (`1. e4 e6`), featuring:

- **Lines Explorer**: Interactive variations across the Winawer, Classical, Advance, Tarrasch, Rubinstein, Exchange, and King's Indian Attack systems with move-by-move commentary and board arrows.
- **Opening Trainer**: Active-recall repertoire practice with cross-line branching, branch-point indicators, strategic reasons for each variation, and move rewind.
- **PGN Game Analyzer**: Import or paste PGN games for ply-by-ply evaluation and candidate move explanations.
- **Key Ideas**: Core French Defence strategic themes including the `...c5` and `...f6` pawn breaks and light-squared bishop activation.

## Development

```bash
npm install
npm run dev
```

## Checks & Build

```bash
npm run lint
npm test
npm run build
```

## Deployment

Pushes to `main` or `master` automatically build and deploy the static bundle to GitHub Pages via `.github/workflows/deploy.yml`.
