import './index.css';

import { context } from '@devvit/web/client';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GAME_DESCRIPTION, GAME_TITLE } from '../shared/copy';
import { boardLayoutStyle } from '../shared/layout';
import { App } from './game';
import { Locomotive } from './components/Art';
import { playerLabel } from './labels';

export const Splash = () => {
  const [playing, setPlaying] = useState(false);
  const username = context?.username ?? null;
  const name = playerLabel(username, Boolean(username));
  if (playing) return <App />;
  return (
    <main className="ct-app ct-splash" data-orientation="horizontal">
      <div className="ct-preview-rail" data-orientation="horizontal" style={boardLayoutStyle()}>
        <div className="ct-ties" />
        <Locomotive />
      </div>
      <p className="ct-kicker">All aboard, {name}</p>
      <h1>{GAME_TITLE}</h1>
      <p className="ct-lede">{GAME_DESCRIPTION}</p>
      <button
        type="button"
        className="ct-btn"
        onClick={() => setPlaying(true)}
      >
        Play
      </button>
    </main>
  );
};

const root = document.getElementById('root');
if (!root) throw new Error('Missing root');

createRoot(root).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
