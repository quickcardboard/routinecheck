import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SEVERITY_STYLE } from './ui';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, DropIcon, MoonIcon, PlusIcon, SparkleIcon, SunIcon } from './icons';

export const TUTORIAL_SEEN_KEY = 'routinecheck:tutorialSeen';

interface Step {
  kicker: string;
  title: string;
  visual: ReactNode;
  body: ReactNode;
  tip?: ReactNode;
}

const Badge = ({ k }: { k: keyof typeof SEVERITY_STYLE }) => (
  <span className="tut-badge" style={{ background: SEVERITY_STYLE[k].color }}>
    {SEVERITY_STYLE[k].label}
  </span>
);

const STEPS: Step[] = [
  {
    kicker: 'Welcome to RoutineCheck',
    title: 'Your skin and hair care are an investment. Let’s protect them.',
    visual: (
      <div className="tut-trio">
        <span><i style={{ background: SEVERITY_STYLE.danger.color }} /><b>Clashes</b></span>
        <span><i style={{ background: SEVERITY_STYLE.pilling_warning.color }} /><b>Pilling</b></span>
        <span><i style={{ background: SEVERITY_STYLE.order_error.color }} /><b>Order</b></span>
      </div>
    ),
    body: (
      <p>
        RoutineCheck reads the ingredients in your products and tells you three things: what <b>clashes</b>, what will <b>pill</b> under your makeup, and what <b>order</b> to put it all on, from cleanser to setting spray. No guessing, no 12-step confusion.
      </p>
    ),
    tip: <>Friendly guidance, not medical advice. Patch test new products and see a derm for skin concerns.</>,
  },
  {
    kicker: 'Step 1 · Pick your shift',
    title: 'Morning and night are two different jobs',
    visual: (
      <div className="tut-toggle">
        <span className="on"><SunIcon size={16} /> AM</span>
        <span><MoonIcon size={16} /> PM</span>
      </div>
    ),
    body: (
      <p>
        Use the toggle at the top to switch between your <b>AM</b> and <b>PM</b> routines. Mornings protect (hello, SPF). Nights repair (that’s retinol’s time to shine). Each one is checked on its own.
      </p>
    ),
    tip: <>Retinol in the morning or SPF at night? We’ll call it out.</>,
  },
  {
    kicker: 'Step 2 · Add your products',
    title: 'Point, scan, done.',
    visual: (
      <div className="tut-phone">
        <div className="tut-frame">
          <i /><i /><i /><i />
          <div className="tut-scanline" />
          <span className="tut-label">Ingredients</span>
        </div>
      </div>
    ),
    body: (
      <ul>
        <li>Tap <b>+ Add product</b> and point your camera at the <b>barcode</b>. It scans by itself.</li>
        <li>Not found? Flip to the <b>ingredient list</b> and hold still.</li>
        <li>No luck? <b>Search</b> by name, or tap <b>Manual</b> and paste the list from the brand’s site.</li>
        <li>Labels in Korean or Japanese work too, translated to English for you.</li>
      </ul>
    ),
    tip: <>Good light and a flat label make the fastest scan. Tap the flashlight button in dim rooms.</>,
  },
  {
    kicker: 'Step 3 · Double-check',
    title: 'Give it a quick once-over',
    visual: (
      <div className="tut-review">
        <span className="tut-chip">niacinamide</span>
        <span className="tut-chip">glycerin</span>
        <span className="tut-chip">centella asiatica</span>
        <span className="tut-chip">+12</span>
        <span className="tut-add">Add to routine</span>
      </div>
    ),
    body: (
      <p>
        You’ll see the ingredients we found. Choose the <b>step type</b> (cleanser, serum, SPF, foundation, mascara, lipstick…), add the brand and name so you’ll recognize it, then tap <b>Add to routine</b>.
      </p>
    ),
    tip: <>Your quiz suggested a step you already own? Add yours and it takes the suggestion’s place. Add two of the same kind, like two sunscreens, and we’ll ask if you want to keep both.</>,
  },
  {
    kicker: 'Step 4 · Read the results',
    title: 'Your score, decoded',
    visual: (
      <div className="tut-score">
        <div className="tut-ring"><span>72</span></div>
        <div className="tut-legend">
          <Badge k="danger" />
          <Badge k="pilling_warning" />
          <Badge k="caution" />
          <Badge k="order_error" />
        </div>
      </div>
    ),
    body: (
      <p>
        Products stack in the order you apply them. A <b>solid green line</b> means they play nice. A <b>dashed colored line with a badge</b> means something’s off. Tap any badge for the why and the fix.
      </p>
    ),
    tip: <>Your score appears once you’ve taken the quiz, so it fits your skin or hair. Fix chemical clashes first. Caution means “keep an eye on it.”</>,
  },
  {
    kicker: 'Step 5 · Fix it',
    title: 'One tap. Perfect order.',
    visual: (
      <div className="tut-fix">
        <span className="tut-magic">Auto-fix order</span>
        <div className="tut-card">
          <span className="tut-n">1</span>
          <span className="tut-lines"><i /><i /></span>
          <span className="tut-ctrls">
            <ChevronUpIcon size={15} />
            <ChevronDownIcon size={15} />
            <CloseIcon size={14} />
          </span>
        </div>
      </div>
    ),
    body: (
      <ul>
        <li><b>Auto-fix order</b> puts everything in the right sequence for you.</li>
        <li>Prefer control? The <b>up and down arrows</b> move a product, the <b>×</b> removes it.</li>
        <li>Two products clash? Tap the badge and we’ll suggest a swap, or tell you to split them between AM and PM.</li>
      </ul>
    ),
    tip: <>Skincare goes thinnest to thickest, with SPF last. Then primer, foundation, blush and powder, and setting spray to finish. Eyes and lips fit in wherever you like.</>,
  },
  {
    kicker: 'Hair, too',
    title: 'Your wash day, checked',
    visual: (
      <div className="tut-toggle">
        <span className="on"><DropIcon size={16} /> Wash day</span>
        <span><SparkleIcon size={16} /> In-between</span>
      </div>
    ),
    body: (
      <ul>
        <li>The <b>Hair</b> tab works just like skin: add your shampoo, conditioner, leave-ins and stylers.</li>
        <li>Scan a hair product from anywhere. We spot it and <b>file it under Hair</b> for you.</li>
        <li>We check the <b>order</b>, silicone <b>build-up</b>, <b>protein overload</b> and more.</li>
        <li>Take the <b>hair quiz</b> and the checks get personal: color-treated, curly, heat styling, flaky scalp.</li>
      </ul>
    ),
    tip: <>Shampoo, then conditioner or mask, then leave-in, heat protectant, stylers, and oil or hairspray to finish.</>,
  },
  {
    kicker: 'Step 6 · Not sure where to start?',
    title: 'Let the quiz build it, makeup included',
    visual: (
      <div className="tut-quiz">
        <span>Oily</span><span className="on">Combination</span><span>Dry</span><span>Sensitive</span>
      </div>
    ),
    body: (
      <ul>
        <li>Tap <b>Quizzes</b>: skin type, goals, the makeup you wear and your budget.</li>
        <li>Get a morning and night routine, cleanser to setting spray, that passes every check.</li>
        <li>Tap <b>Choose a product</b> on any step for real options, ranked for you, each with the reason why.</li>
      </ul>
    ),
    tip: <>The hair quiz builds your wash-day lineup the same way.</>,
  },
  {
    kicker: 'Step 7 · Show it off',
    title: 'Post your routine',
    visual: (
      <div className="tut-story">
        <b>RoutineCheck</b>
        <span className="tut-story-score">92</span>
        <span>My AM routine</span>
      </div>
    ),
    body: (
      <p>
        Tap <b>Share card</b> to make a Story-ready card of your routine and score. Post it, save it, or send it to the group chat.
      </p>
    ),
  },
];

/** Full-screen, swipeable how-to guide. Opens on first visit and from the header. */
export function Tutorial({ onClose, onTryDemo }: { onClose: () => void; onTryDemo: () => void }) {
  const [i, setI] = useState(0);
  const total = STEPS.length + 1; // + the final "practice" screen
  const last = i === STEPS.length;
  const touchX = useRef<number | null>(null);

  const go = (n: number) => setI(Math.max(0, Math.min(total - 1, n)));
  const close = () => {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const s = STEPS[i];
  return (
    <div
      className="tut"
      role="dialog"
      aria-modal="true"
      aria-label="How to use RoutineCheck"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="tut-blob a" />
      <div className="tut-blob b" />
      <div className="tut-top">
        <span className="tut-count">
          {i + 1} / {total}
        </span>
        {!last && (
          <button className="tut-skip" onClick={close}>
            Skip
          </button>
        )}
      </div>

      <div className="tut-slide" key={i}>
        {last ? (
          <>
            <div className="tut-visual">
              <div className="tut-ring big"><span>92</span></div>
            </div>
            <p className="tut-kicker">You’re ready</p>
            <h2 className="tut-title">Practice run? Let’s go.</h2>
            <div className="tut-body">
              <p>
                Open an example morning routine with a few classic mistakes baked in. It’s a practice copy, so your own routine stays untouched. Find the badges, read the fixes, then hit <b>Auto-fix order</b> and watch your score glow up.
              </p>
            </div>
            <p className="tut-tip">Need this guide again? Tap the <b>?</b> at the top anytime. The <b>i</b> has the fine print: privacy, data sources and disclaimers.</p>
          </>
        ) : (
          <>
            <div className="tut-visual">{s.visual}</div>
            <p className="tut-kicker">{s.kicker}</p>
            <h2 className="tut-title">{s.title}</h2>
            <div className="tut-body">{s.body}</div>
            {s.tip && <p className="tut-tip"><b>Tip</b> {s.tip}</p>}
          </>
        )}
      </div>

      <div className="tut-dots" role="tablist" aria-label="Tutorial steps">
        {Array.from({ length: total }, (_, n) => (
          <button key={n} role="tab" aria-selected={n === i} aria-label={`Step ${n + 1}`} className={n === i ? 'on' : ''} onClick={() => go(n)} />
        ))}
      </div>

      <div className="tut-nav">
        {last ? (
          <>
            <button className="btn btn-ghost" onClick={close}>
              Start my own
            </button>
            <button
              className="btn btn-primary grow"
              onClick={() => {
                localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
                onTryDemo();
              }}
            >
              Try the demo
            </button>
          </>
        ) : (
          <>
            {i > 0 && (
              <button className="btn btn-ghost" onClick={() => go(i - 1)}>
                ← Back
              </button>
            )}
            <button className="btn btn-primary grow" onClick={() => go(i + 1)}>
              {i === 0 ? 'Show me how →' : 'Next →'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
