import { useState } from 'react';
import { QuizScreen } from './components/QuizScreen';
import { RoutineScreen } from './components/RoutineScreen';
import type { Slot } from './lib/engine/types';
import { useRoutineStore } from './lib/store';

type Tab = 'routine' | 'quiz';

export function App() {
  const store = useRoutineStore();
  const [tab, setTab] = useState<Tab>('routine');
  const [slot, setSlot] = useState<Slot>('am');

  return (
    <div className="app">
      <header className="top">
        <h1 className="logo">
          Routine<em>Check</em>
        </h1>
        <p className="tagline">Will your skincare & makeup play nice? 💗</p>
      </header>

      <main>
        {tab === 'routine' && <RoutineScreen store={store} slot={slot} setSlot={setSlot} />}
        {tab === 'quiz' && <QuizScreen store={store} goToRoutine={() => { setSlot('am'); setTab('routine'); }} />}
      </main>

      <nav className="bottom-nav">
        <button className={tab === 'routine' ? 'active' : ''} onClick={() => setTab('routine')}>
          <span>🧴</span>My Routine
        </button>
        <button className={tab === 'quiz' ? 'active' : ''} onClick={() => setTab('quiz')}>
          <span>🌸</span>Skin & Hair Quiz
        </button>
      </nav>
    </div>
  );
}
