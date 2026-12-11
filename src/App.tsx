import { useEffect, useState } from 'react';
import { QuizScreen } from './components/QuizScreen';
import { RoutineScreen } from './components/RoutineScreen';
import { BottleIcon, HairIcon, ListCheckIcon } from './components/icons';
import { Tutorial, TUTORIAL_SEEN_KEY } from './components/Tutorial';
import { About } from './components/About';
import { PRESETS } from './data/presets';
import { areaOfSlot, SLOT_LABEL, type Slot } from './lib/engine/types';
import { useRoutineStore } from './lib/store';

type Tab = 'routine' | 'hair' | 'quiz';

export function App() {
  const store = useRoutineStore();
  const [tab, setTab] = useState<Tab>('routine');
  const [skinSlot, setSkinSlot] = useState<Slot>('am');
  const [hairSlot, setHairSlot] = useState<Slot>('wash');
  const [quizKind, setQuizKind] = useState<'skin' | 'hair'>('skin');
  const [guide, setGuide] = useState(() => !localStorage.getItem(TUTORIAL_SEEN_KEY));
  const [about, setAbout] = useState(false);
  /** "Added to your Hair routine" after a product was sent to the other tab. */
  const [notice, setNotice] = useState<Slot | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const open = (slot: Slot) => {
    if (areaOfSlot(slot) === 'hair') {
      setHairSlot(slot);
      setTab('hair');
    } else {
      setSkinSlot(slot);
      setTab('routine');
    }
  };

  const tryDemo = () => {
    const demo = PRESETS.find((p) => p.id === 'wrong-order') ?? PRESETS[0];
    store.startDemo(demo.id, demo.slot, demo.productIds);
    open(demo.slot);
    setGuide(false);
  };

  const takeQuiz = (kind: 'skin' | 'hair') => {
    setQuizKind(kind);
    setTab('quiz');
  };

  return (
    <div className="app">
      <header className="top">
        <button className="guide-btn about-btn" onClick={() => setAbout(true)} aria-label="About and disclaimers" title="About and disclaimers">
          i
        </button>
        <button className="guide-btn" onClick={() => setGuide(true)} aria-label="How it works" title="How it works">
          ?
        </button>
        <h1 className="logo">
          Routine<em>Check</em>
        </h1>
        <p className="tagline">{tab === 'hair' ? 'Will your hair care play nice?' : 'Will your skincare & makeup play nice?'}</p>
      </header>

      <main>
        {tab === 'routine' && (
          <RoutineScreen key="skin" store={store} area="skin" slot={skinSlot} setSlot={setSkinSlot} onAddedElsewhere={setNotice} onTakeQuiz={takeQuiz} />
        )}
        {tab === 'hair' && (
          <RoutineScreen key="hair" store={store} area="hair" slot={hairSlot} setSlot={setHairSlot} onAddedElsewhere={setNotice} onTakeQuiz={takeQuiz} />
        )}
        {tab === 'quiz' && <QuizScreen store={store} kind={quizKind} setKind={setQuizKind} goTo={open} onAbout={() => setAbout(true)} />}
      </main>

      {notice && (
        <div className="toast" role="status">
          <span>
            Added to your <strong>{areaOfSlot(notice) === 'hair' ? 'Hair' : 'Skin & Makeup'}</strong> routine ({SLOT_LABEL[notice].toLowerCase()}).
          </span>
          <button
            className="link-btn"
            onClick={() => {
              open(notice);
              setNotice(null);
            }}
          >
            View
          </button>
        </div>
      )}

      <nav className="bottom-nav">
        <button className={tab === 'routine' ? 'active' : ''} onClick={() => setTab('routine')}>
          <BottleIcon size={22} />Skin & Makeup
        </button>
        <button className={tab === 'hair' ? 'active' : ''} onClick={() => setTab('hair')}>
          <HairIcon size={22} />Hair
        </button>
        <button className={tab === 'quiz' ? 'active' : ''} onClick={() => setTab('quiz')}>
          <ListCheckIcon size={22} />Quizzes
        </button>
      </nav>

      {about && <About onClose={() => setAbout(false)} />}
      {guide && <Tutorial onClose={() => setGuide(false)} onTryDemo={tryDemo} />}
    </div>
  );
}
