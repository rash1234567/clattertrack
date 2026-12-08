import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Hud } from './components/Hud';
import { Playfield } from './components/Playfield';
import {
  DailyScreen,
  GameOverOverlay,
  HomeScreen,
  LeaderboardScreen,
  PauseOverlay,
  LevelContinueOverlay,
} from './components/Screens';
import { useGameSession } from './hooks/useGameSession';

export const App = () => {
  const session = useGameSession();
  const game = session.game;

  return (
    <main className="ct-app" data-orientation="horizontal">
      {session.screen === 'loading' ? (
        <section className="ct-screen">
          <p className="ct-kicker">ClatterTrack</p>
          <h1>Raising steam…</h1>
        </section>
      ) : null}

      {session.screen === 'home' ? (
        <HomeScreen
          init={session.init}
          notice={session.notice}
          muted={session.muted}
          onFree={session.startFree}
          onDaily={() => session.setScreen('daily')}
          onBoard={() => session.setScreen('leaderboard')}
          onMute={session.toggleMute}
        />
      ) : null}

      {session.screen === 'daily' ? (
        <DailyScreen
          init={session.init}
          onStart={session.startDaily}
          onBack={() => session.setScreen('home')}
        />
      ) : null}

      {session.screen === 'leaderboard' ? (
        <LeaderboardScreen
          init={session.init}
          onBack={() => session.setScreen('home')}
          onRefresh={() => {
            void session.refreshLeaderboard();
          }}
        />
      ) : null}

      {session.screen === 'play' && game ? (
        <section className="ct-play">
          <div className="ct-frame">
            <Hud
              game={game}
              muted={session.muted}
              onPause={session.pause}
              onResume={session.resume}
              onMute={session.toggleMute}
            />
            <div className="ct-stage">
              <Playfield
                game={game}
                inputRef={session.inputRef}
                onType={session.typeChar}
                onSelect={session.select}
                onCycle={session.cycle}
                onSlot={session.selectSlot}
                onPause={session.pause}
                onResume={session.resume}
              />
              {game.paused ? (
                <PauseOverlay
                  onResume={session.resume}
                  onRestart={session.restart}
                  onHome={() => session.setScreen('home')}
                />
              ) : null}
              {!game.paused && game.status === 'levelup' ? (
                <LevelContinueOverlay game={game} onContinue={session.beginNextLevel} />
              ) : null}
              {!game.paused && (game.status === 'gameover' || game.status === 'victory') ? (
                <GameOverOverlay
                  game={game}
                  save={session.save}
                  onRestart={session.restart}
                  onDaily={() => session.setScreen('daily')}
                  onBoard={() => session.setScreen('leaderboard')}
                  onHome={() => session.setScreen('home')}
                />
              ) : null}
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
};

if (document.body.dataset.entry !== 'splash') {
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing root');

  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
