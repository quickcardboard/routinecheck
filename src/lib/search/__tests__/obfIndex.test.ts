import { describe, expect, it } from 'vitest';
import { fold, searchObf, type ObfEntry } from '../obfIndex';

const e = (code: string, brand: string, name: string, tags = ''): ObfEntry => {
  const t = tags.split(' ').filter(Boolean);
  return { code, brand, name, countries: t.filter((x) => x !== 'h'), hair: t.includes('h'), hay: fold(`${brand} ${name}`) };
};

const INDEX = [
  e('1', 'CeraVe', 'Hydrating Cleanser', 'FR'),
  e('2', 'CeraVe', 'Hydrating Facial Cleanser', 'CA US'),
  e('3', 'CeraVe', 'Gentle Hydrating Shampoo', 'US h'),
  e('4', 'La Roche-Posay', 'Toleriane Hydrating Gentle Cleanser', 'CA'),
  e('5', 'Avène', 'Crème Hydratante', 'FR'),
];

describe('Open Beauty Facts search', () => {
  it('needs every word, ignoring case and accents', () => {
    expect(searchObf(INDEX, 'cerave hydrating cleanser', 'skin').map((x) => x.code)).toEqual(['2', '1']);
    expect(searchObf(INDEX, 'avene creme', 'skin').map((x) => x.code)).toEqual(['5']);
  });

  it('ranks Canadian products, then the tab’s area, first', () => {
    expect(searchObf(INDEX, 'cerave hydrating', 'skin')[0].code).toBe('2');
    expect(searchObf(INDEX, 'cerave hydrating', 'hair')[0].code).toBe('3');
  });

  it('waits for at least two characters', () => {
    expect(searchObf(INDEX, 'c', 'skin')).toEqual([]);
  });
});
