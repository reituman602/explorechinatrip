// Quotes are entered in yuan. Keep all additions and multiplications in fen.
export const wallOptions = {
  skip: { label: 'Exclude or already bundled', yuan: 0 },
  entry: { label: 'Standard admission', yuan: 40 },
  walk: { label: 'Admission + return shuttle', yuan: 40 + 15 },
  cable: { label: 'Admission + shuttle + return cable car', yuan: 40 + 15 + 140 },
};

// Beijing Municipal Bureau of Culture and Tourism, 2024 room averages, table on p. 87.
// These are optional historical benchmarks only. Never fill unverified prices.
export const roomBenchmarks = [
  { name: 'Economy', stars: 3, room: '397.00' },
  { name: 'Comfort', stars: 4, room: '541.40' },
  { name: 'Premium', stars: 5, room: '865.30' },
] as const;

export const admissions = {
  palaceLow: { label: 'Forbidden City · Nov–Mar', yuan: 40 },
  palaceHigh: { label: 'Forbidden City · Apr–Oct', yuan: 60 },
  panda: { label: 'Chengdu Research Base', yuan: 55 },
};
export type AdmissionKey = keyof typeof admissions;

export const priceFields = {
  room: ['Hotel', 'per room, per night'],
  daily: ['Food & local transport', 'per traveler, per day'],
  travel: ['Intercity tickets', 'per traveler, all legs'],
  sights: ['Other attractions', 'per traveler, whole trip'],
  private: ['Guides & transfers', 'whole group, whole trip'],
  extras: ['Other costs', 'whole group, whole trip'],
} as const;

export type PriceKey = keyof typeof priceFields;
export const keys = Object.keys(priceFields) as PriceKey[];
export type Budget = Record<PriceKey, string> & {
  days: string;
  travelers: string;
  rooms: string;
  wall: keyof typeof wallOptions;
  visits?: AdmissionKey[];
};

export const exampleBudget: Budget = {
  days: '10', travelers: '2', rooms: '1', wall: 'cable',
  room: '', daily: '', travel: '', sights: '', private: '', extras: '',
};

export function calculateBudget(input: Budget) {
  const days = Number(input.days);
  const travelers = Number(input.travelers);
  const rooms = Number(input.rooms);
  if (![days, travelers, rooms].every(n => Number.isInteger(n) && n >= 1)
      || days > 90 || travelers > 50 || rooms > 50) {
    return { error: 'Use whole numbers for 1–90 days, 1–50 travelers and 1–50 rooms.' } as const;
  }

  const nights = days - 1;
  const multiplier = { room: rooms * nights, daily: days * travelers, travel: travelers,
    sights: travelers, private: 1, extras: 1 };
  const missing: string[] = [];
  const lines = [];
  for (const key of keys) {
    if (multiplier[key] === 0) continue;
    const [label] = priceFields[key];
    const value = input[key].trim();
    if (!value) {
      missing.push(label);
      continue;
    }
    if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) {
      return { error: 'Check ' + label + '. Use a non-negative yuan amount with up to eight digits and two decimal places.' } as const;
    }
    const unit = Math.round(Number(value) * 100);
    lines.push({ label, unit, times: multiplier[key], fen: unit * multiplier[key] });
  }
  const ticket = wallOptions[input.wall].yuan * 100;
  if (ticket) lines.push({ label: 'Mutianyu', unit: ticket, times: travelers, fen: ticket * travelers });
  const visits = new Set(input.visits);
  if (visits.has('palaceLow') && visits.has('palaceHigh')) {
    return {error: 'Choose one season for the Forbidden City.'} as const;
  }
  for (const key of visits) {
    const { label, yuan } = admissions[key];
    lines.push({label, unit: yuan * 100, times: travelers, fen: yuan * 100 * travelers});
  }
  const total = lines.reduce((sum, row) => sum + row.fen, 0);
  return {
    nights, missing, lines, total,
    perPerson: Math.round(total / travelers),
    perDay: Math.round(total / (days * travelers)),
  };
}
