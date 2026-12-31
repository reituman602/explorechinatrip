import type { CollectionEntry } from 'astro:content';

type Category = CollectionEntry<'guides'>['data']['category'];

type Section = {
  label: string;
  title: string;
  h1?: string;
  seoDescription?: string;
  intro: string;
  next: [string, string];
};

export const sections: Record<Category, Section> = {
  visa: {
    label: 'Visa',
    title: 'China visas and visa-free entry',
    intro: 'Start with your passport, then check your route. The same traveler may need different documents for a round trip, a stopover or a holiday in Hainan.',
    next: ['Check holiday dates', '/tools/china-trip-date-planner/'],
  },
  guides: {
    label: 'Guides',
    title: 'China travel guides',
    seoDescription: 'Choose where to stay in Shanghai, Chengdu, Chongqing or Zhangjiajie. Set up mobile payments, pick an eSIM and see which tickets to book ahead.',
    intro: 'Choose a base in Shanghai, Chengdu, Chongqing or Zhangjiajie. Set up your phone and payments before leaving home. Then check train times and decide which attraction tickets to reserve first.',
    next: ['Calculate ticket release times', '/tools/china-trip-date-planner/'],
  },
  compare: {
    label: 'Compare',
    title: 'Compare Hotels, Guides and Day Trips in China',
    h1: 'Compare hotels, guides and day trips in China',
    seoDescription: 'Check hotel booking rules, compare private guide and driver quotes, and see what a day trip to the Mutianyu Great Wall costs.',
    intro: 'Check what a room or day trip includes before comparing the totals. A late arrival, extra luggage or a fixed return time can change the best choice.',
    next: ['Compare train and flight times', '/guides/china-high-speed-trains-12306-vs-trip/'],
  },
  itineraries: {
    label: 'Itineraries',
    title: 'China Itineraries for 7, 9, 10 or 14 Days',
    h1: 'China itineraries for 7, 9, 10 or 14 days',
    seoDescription: 'Compare China itineraries for 7, 9, 10 or 14 days. See where to stay, how to travel between cities and which stops to skip if time is tight.',
    intro: 'Compare one week in Beijing and Xi’an, nine days from Chengdu to Zhangjiajie, ten days with Shanghai or two weeks with a detour to Guilin and Yangshuo. Each route keeps transfer days flexible.',
    next: ['Calculate your trip costs', '/tools/china-trip-cost-calculator/'],
  },
};
