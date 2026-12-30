import type photos from './photos.json';

interface Route {
  days: number;
  slug: string;
  image: keyof typeof photos;
  title: string;
  description: string;
  stops: [string, number][];
}

export const routes: Route[] = [
  {
    days: 7, slug: 'china-7-day-itinerary', image: 'beijing',
    title: 'Two ancient capitals',
    description: 'Walk the Great Wall and visit the Terracotta Warriors with just one change of hotel.',
    stops: [['Beijing', 4], ['Xi’an', 2]],
  },
  {
    days: 9, slug: 'chengdu-chongqing-zhangjiajie', image: 'chongqing',
    title: 'Pandas, river lights & peaks',
    description: 'Take two trains from the panda base to the sandstone pillars, with two evenings in Chongqing.',
    stops: [['Chengdu', 3], ['Chongqing', 2], ['Zhangjiajie', 3]],
  },
  {
    days: 10, slug: 'first-time-china-10-day-itinerary', image: 'shanghai',
    title: 'A first trip to China',
    description: 'Pair the imperial cities with a Shanghai finale. Leave a spare day for hard-to-get tickets.',
    stops: [['Beijing', 4], ['Xi’an', 3], ['Shanghai', 2]],
  },
  {
    days: 14, slug: 'china-14-day-itinerary', image: 'guilin',
    title: 'Cities and the Li River',
    description: 'Trade two extra transfers for slow mornings among the limestone peaks of Yangshuo.',
    stops: [['Beijing', 4], ['Xi’an', 3], ['Guilin', 1], ['Yangshuo', 2], ['Shanghai', 3]],
  },
];
