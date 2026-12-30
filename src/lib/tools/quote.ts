export const amounts = ['group', 'each', 'extras'] as const;
export type Quote = Record<(typeof amounts)[number], string>;

// Empty fields are unknown. Money stays in hundredths until the display step.
export function priceQuote(people: string, quote: Quote) {
  if (!/^[1-9]\d{0,2}$/.test(people)) return null;
  const cents = amounts.map((key) => {
    const value = quote[key].trim();
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(value)) return NaN;
    return Math.round(Number(value) * 100);
  });
  if (!cents.every(Number.isFinite)) return null;
  const [group, each, extras] = cents;
  const total = group + each * Number(people) + extras;
  return { total, average: Math.round(total / Number(people)) };
}
