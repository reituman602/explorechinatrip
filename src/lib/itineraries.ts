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
    title: 'Great Wall & Terracotta Warriors',
    description: 'Spend four nights in Beijing and two in Xi’an, with one train ride between them.',
    stops: [['Beijing', 4], ['Xi’an', 2]],
  },
  {
    days: 9, slug: 'chengdu-chongqing-zhangjiajie', image: 'chongqing',
    title: 'Pandas, Chongqing & Zhangjiajie',
    description: 'Start at Chengdu Panda Base, see Chongqing after dark and leave a flexible day for the mountains.',
    stops: [['Chengdu', 3], ['Chongqing', 2], ['Zhangjiajie', 3]],
  },
  {
    days: 10, slug: 'first-time-china-10-day-itinerary', image: 'shanghai',
    title: 'First trip with a Shanghai finale',
    description: 'Visit the Forbidden City and the Terracotta Warriors, then spend two nights in Shanghai.',
    stops: [['Beijing', 4], ['Xi’an', 3], ['Shanghai', 2]],
  },
  {
    days: 14, slug: 'china-14-day-itinerary', image: 'guilin',
    title: 'Guilin & the Li River cruise',
    description: 'Stop in Guilin and spend two nights in Yangshuo between Xi’an and Shanghai.',
    stops: [['Beijing', 4], ['Xi’an', 3], ['Guilin', 1], ['Yangshuo', 2], ['Shanghai', 3]],
  },
];
