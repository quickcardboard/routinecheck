import { useState } from 'react';
import { QuizScreen } from './components/QuizScreen';
import { RoutineScreen } from './components/RoutineScreen';
import { BottleIcon, ListCheckIcon } from './components/icons';
import { Tutorial, TUTORIAL_SEEN_KEY } from './components/Tutorial';
import { PRESETS } from './data/presets';
import type { Slot } from './lib/engine/types';
import { useRoutineStore } from './lib/store';

type Tab = 'routine' | 'quiz';

export function App() {
  const store = useRoutineStore();
  const [tab, setTab] = useState<Tab>('routine');
  const [slot, setSlot] = useState<Slot>('am');
  const [guide, setGuide] = useState(() => !localStorage.getItem(TUTORIAL_SEEN_KEY));

  const tryDemo = () => {
    const demo = PRESETS.find((p) => p.id === 'wrong-order') ?? PRESETS[0];
    store.startDemo(demo.id, demo.slot, demo.productIds);
    setSlot(demo.slot);
    setTab('routine');
    setGuide(false);
  };

  return (
    <div className="app">
      <header className="top">
        <button className="guide-btn" onClick={() => setGuide(true)}>
          How it works
        </button>
        <h1 className="logo">
          Routine<em>Check</em>
        </h1>
        <p className="tagline">Will your skincare & makeup play nice?</p>
      </header>

      <main>
        {tab === 'routine' && <RoutineScreen store={store} slot={slot} setSlot={setSlot} />}
        {tab === 'quiz' && <QuizScreen store={store} goToRoutine={() => { setSlot('am'); setTab('routine'); }} />}
      </main>

      <nav className="bottom-nav">
        <button className={tab === 'routine' ? 'active' : ''} onClick={() => setTab('routine')}>
          <BottleIcon size={22} />My Routine
        </button>
        <button className={tab === 'quiz' ? 'active' : ''} onClick={() => setTab('quiz')}>
          <ListCheckIcon size={22} />Skin & Hair Quiz
        </button>
      </nav>

      {guide && <Tutorial onClose={() => setGuide(false)} onTryDemo={tryDemo} />}
    </div>
  );
}
