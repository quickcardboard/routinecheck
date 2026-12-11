import { describe, expect, it } from 'vitest';
import { REAL_PRODUCTS } from '../../../data/realProducts';
import { classifyIngredients, guessCategoryFromName, guessSkinCategoryFromName } from '../parser';

/** The Manual tab's guess: the name first, then the ingredients. */
const guess = (brand: string, name: string, ings: string[]) =>
  guessCategoryFromName(`${brand} ${name}`) ?? guessSkinCategoryFromName(name) ?? classifyIngredients(ings).guessedCategory;

describe('step type guessed for a pasted product', () => {
  it('is right for most real products, by name and ingredients', () => {
    const right = REAL_PRODUCTS.filter((p) => guess(p.brand, p.name, p.rawIngredients) === p.category).length;
    // 179 of 195 when written; the rest are mostly argan oils (face or hair?) and exfoliating toners sold as serums.
    expect(right / REAL_PRODUCTS.length).toBeGreaterThan(0.9);
  });

  it('spots most moisturizers from the ingredients alone', () => {
    const creams = REAL_PRODUCTS.filter((p) => p.category === 'moisturizer');
    const right = creams.filter((p) => classifyIngredients(p.rawIngredients).guessedCategory === 'moisturizer').length;
    // 6 of 9 when written: the misses are silicone gel creams, which read like serums (their names catch them).
    expect(right / creams.length).toBeGreaterThanOrEqual(0.6);
  });

  it('rarely mistakes a serum or toner for a moisturizer', () => {
    const thin = REAL_PRODUCTS.filter((p) => p.category === 'serum_water' || p.category === 'toner_essence');
    const wrong = thin.filter((p) => classifyIngredients(p.rawIngredients).guessedCategory === 'moisturizer').length;
    expect(wrong).toBeLessThanOrEqual(2);
  });

  it('reads names the way people write them', () => {
    expect(guess('Bioré', 'UV Aqua Rich Watery Essence SPF50', [])).toBe('sunscreen');
    expect(guess('Maybelline', 'Cheek Heat Gel-Cream Blush', [])).toBe('blush_bronzer');
    expect(guess('e.l.f.', 'Primer-Infused Blush', [])).toBe('blush_bronzer');
    expect(guess('Laura Mercier', 'Tinted Moisturizer', [])).toBe('foundation_concealer');
    expect(guess('Neutrogena', 'Hydro Boost Water Gel', [])).toBe('moisturizer');
    expect(guess('Camille Rose', 'Algae Renew Deep Conditioner', [])).toBe('hair_mask');
    expect(guess('Mielle', 'Moisturizing and Detangling Conditioner', [])).toBe('conditioner');
    expect(guess('Kinky-Curly', 'Knot Today Leave-In Detangler', [])).toBe('leave_in');
    expect(guess('Dove', 'Dermacare Scalp Anti-Dandruff Shampoo', [])).toBe('shampoo');
    expect(guess('Batiste', 'Dry Shampoo', [])).toBe('dry_shampoo');
    expect(guess('Maybelline', 'Lash Sensational Mascara', [])).toBe('eye_makeup');
  });
});
