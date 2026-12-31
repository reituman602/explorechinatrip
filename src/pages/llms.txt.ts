import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { sections } from '../lib/sections';

export const GET: APIRoute = async ({site}) => {
  const pages = [
    ['Trip planning tools', ''],
    ['China trip cost calculator','tools/china-trip-cost-calculator/'],
    ['China trip date planner','tools/china-trip-date-planner/'],
    ...(__INQUIRIES_OPEN__ ? [['Local operator introductions','plan-your-trip/']] : []),
    ['About Us','about/','Who runs Explore China Trip from Hangzhou, editorial verification standards and independence boundaries.'],
    ['Contact Us','contact/','Email contact@explorechinatrip.com for policy corrections (48-hour pledge), broken links or partnership inquiries.'],
    ['Editorial methodology','methodology/'],
    ['Privacy Policy','privacy-policy/'],
    ['Terms','terms/'],
    ...Object.entries(sections).map(([key, section])=>[section.title, key+'/', section.intro]),
    ...(await getCollection('guides')).map(({data})=>[data.title, data.category+'/'+data.slug+'/',data.description])
  ];
  return new Response(['# Explore China Trip', '', '> Independent English guides for planning a trip to China.', '', '## Pages', '',
    ...pages.map(([name,path,summary])=>'- ['+name+']('+new URL(path,site)+')'+(summary?' — '+summary:'')), ''].join('\n'),
    {headers:{'Content-Type':'text/plain; charset=utf-8'}});
};
