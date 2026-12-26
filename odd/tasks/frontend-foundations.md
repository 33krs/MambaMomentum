# Frontend foundations · feat/frontend-foundations
Local phases 0–1 on 262a84a; ask-on-risk (~550 authored lines); Vitest, ESLint, TypeScript/Vite and Chromium.
## Specs
S1. "Ordenar el working tree, npm ci, instalar Impeccable, corregir fechas" — preserve local edits, local calendar dates, UTC instants unchanged.
S2. "Tokens semánticos, tipografía, íconos SVG, Button, Field, Dialog, navegación" — Archivo variable local, light/dark, keyboard, existing Spanish UI.
S3. "tests y lint en verde, cero hallazgos de contraste, y capturas en claro y oscuro a 375 y 1440 px" — local fixtures only.
## Tasks
T1 S1 inline 56a1e8c medium under_budget — setup and calendar prerequisite; no parallel surface yet.
T2 S2 delegated f88619b verified — navigation and SVG, independent of T3 after tokens.
T3 S2 delegated 1bf55a4 verified — controls and habit dialog, disjoint from T2.
T4 S2 S3 inline 30183a5 verified — integrate foundations and verify.
## Log
L1. sí, arrancá con las fases 0 y 1
L2. Sí, dale, usá gpt-6.1-sol y seguí con ambas fases.
L3. Preserve .gitignore and frontend/tsconfig.tsbuildinfo. No publishing. Risk item 5: local environment setup.
L4. 2026-12-25: npm ci offline, Impeccable 4.13.21 installed without hooks. Santiago RED: both defaults Dec 26 vs Dec 25; heatmap ended tomorrow. GREEN: 4 focused and 35 suite tests, tsc, lint. T2/T3 parallel, disjoint components using agreed token names.
L5. T2 RED 3 failures then 7 tests passed. T3 RED missing Button and non-native DIV then 14 tests passed. Both scoped lint checks passed. Visual and seam verification next.
L6. 2026-12-25: 30183a5, f88619b and 1bf55a4 medium under_budget; 971 changed lines across four units including 93 license lines. No publication.
L7. npm ci offline retried after sandbox EPERM: 399 packages installed. Independent verification confirmed Linux modules and Impeccable. Added probes for Santiago clock changes, year boundary and leap day. Final TZ=America/Santiago npm test: 50/50; npm run lint, tsc --noEmit and Vite production build passed.
L8. Chromium verified menu, modal keyboard handling, focus restoration and Archivo at 375/1440 in both themes (8 captures). Fixed six contrast findings; reran seven routes in both themes with local fixtures: zero low-contrast findings. Only pre-existing .gitignore and frontend/tsconfig.tsbuildinfo changes remain.
