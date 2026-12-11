import { useEffect } from 'react';
import { CloseIcon } from './icons';

/** About RoutineCheck: what it is, how it decides, and what it is not. Opens from the "i" in the header. */
export function About({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="about" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <div className="about-inner">
        <div className="about-top">
          <h2 id="about-title">About RoutineCheck</h2>
          <button className="about-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <p className="about-lede">
          RoutineCheck reads the ingredients in your skincare, makeup and hair products and checks how they work together: what
          clashes, what pills, and what order to apply them in.
        </p>

        <section>
          <h3>Not medical advice</h3>
          <p>
            RoutineCheck gives general cosmetic guidance. It doesn’t diagnose or treat any skin, scalp or hair condition, and it
            doesn’t replace a dermatologist, doctor or pharmacist.
          </p>
          <ul>
            <li>Patch-test every new product on a small area for a few days first.</li>
            <li>Stop using a product that stings, burns or causes a rash, and see a professional if it doesn’t settle.</li>
            <li>
              Pregnant, trying or breastfeeding? The quiz leaves out retinoids and leave-on salicylic acid, and the app flags
              retinoids in your routine, but that isn’t a medical all-clear. Check your products with your doctor or midwife.
            </li>
            <li>For prescription treatments, follow your prescriber’s directions over anything in this app.</li>
          </ul>
        </section>

        <section>
          <h3>How the checks work</h3>
          <p>
            Every check is a fixed rule about ingredients, like “strong acids and retinol in the same routine” or “a silicone
            primer over a water-based sunscreen can pill”. There’s no AI, so the same routine always gets the same answer, and every
            badge tells you why.
          </p>
          <p>
            The rules follow common cosmetic-chemistry guidance, but skin varies. A product the app flags may work fine for you,
            and one it doesn’t flag may not.
          </p>
        </section>

        <section>
          <h3>Ingredient data</h3>
          <p>
            Ingredient lists come from what you scan or type, from the{' '}
            <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener noreferrer">Open Beauty Facts</a> database
            (shared under the{' '}
            <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>), and,
            for the products we suggest, from{' '}
            <a href="https://incidecoder.com" target="_blank" rel="noopener noreferrer">INCIDecoder</a>.
          </p>
          <p>
            Brands change formulas, and the same product can differ between countries. Always check the label on the product you
            actually buy. A scanned label can also be misread, so look over the ingredients before adding it.
          </p>
        </section>

        <section>
          <h3>How products are suggested</h3>
          <p>
            Quiz suggestions are real products, ranked by your answers and budget. Each one passes every check in the app alongside
            the rest of your routine. Brands don’t pay to be listed or ranked.
          </p>
          <p>
            The $ to $$$ marks show a brand’s usual price range, not a current price. The store button opens a search at Sephora,
            YesStyle or Amazon.ca. We don’t earn anything from those links today. If that changes, we’ll say so here and next to
            the buttons.
          </p>
        </section>

        <section>
          <h3>Your privacy</h3>
          <ul>
            <li>No account, no ads and no tracking.</li>
            <li>Your routines and quiz answers are saved only on this device.</li>
            <li>Label photos are read on your phone and never uploaded.</li>
            <li>
              A scanned barcode number is sent to Open Beauty Facts to look the product up. Nothing else about you goes with it.
            </li>
            <li>Clearing your browser data deletes everything RoutineCheck saved.</li>
          </ul>
        </section>

        <section>
          <h3>Trademarks</h3>
          <p>
            Brand and product names belong to their owners. RoutineCheck isn’t affiliated with or endorsed by any brand or store
            mentioned in the app.
          </p>
        </section>

        <button className="btn btn-primary block" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
