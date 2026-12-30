import { expect, it } from 'vitest';
import { priceQuote } from './quote';

const sample = { group: '10', each: '0.10', extras: '0.20' };
it('adds group extras once and rounds only the displayed share', () => {
  expect(priceQuote('3', sample)).toEqual({total: 1050, average: 350});
  expect(priceQuote('3', {...sample, each: '0', extras: '0'})).toEqual({total: 1000, average: 333});
});
it('distinguishes a confirmed zero from an unknown price', () => {
  expect(priceQuote('2', {group:'0',each:'0',extras:'0'})?.total).toBe(0);
  for (const extras of ['', ' ', '1e3', '4.333', '-1', 'NaN', '1000000000']) {
    expect(priceQuote('2', {...sample, extras})).toBeNull();
  }
});
it('requires a valid whole party size', () => {
  for (const count of ['', '1.5', '0', '-2', '1000']) expect(priceQuote(count, sample)).toBeNull();
});
