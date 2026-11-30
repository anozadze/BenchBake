import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

import { VersionToast } from './components/VersionToast';
import { parseTurboFactor, setTurboFactor } from './game/store';
import './styles/tokens.css';
import './styles/motion.css';

// Turbo-clock dev flag (DECISIONS.md): `?turbo=N` divides all round-clock
// constants by N for automated e2e playthroughs. Must run BEFORE any game
// state is created; simulation formulas are untouched.
setTurboFactor(parseTurboFactor(window.location.search));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Stale-shell detection (cache-busting): mounted above every route so a
        cached SPA shell on any screen can offer the reload. */}
    <VersionToast />
  </StrictMode>,
);
