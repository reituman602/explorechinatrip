import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { sections } from '../lib/sections';

export const GET: APIRoute = async () => {
  const guides = await getCollection('guides');
  const staticPages = [
    {
      title: 'China 240-hour transit & trip planning tools',
      path: '/',
      category: 'Home',
      description: 'Independent China travel guides, visa checkers, 12306 train tools and trip calculators.',
      keywords: 'china travel tools visa planner budget alipay esim',
    },
    {
      title: 'China trip date planner & ticket release countdown',
      path: '/tools/china-trip-date-planner/',
      category: 'Tool',
      description: 'Check Chinese public holidays, crowd levels and exact booking open dates for trains and museums.',
      keywords: 'holiday calendar golden week spring festival forbidden city 12306 release countdown 2027',
    },
    {
      title: 'China trip cost calculator in yuan',
      path: '/tools/china-trip-cost-calculator/',
      category: 'Tool',
      description: 'Estimate total group and per-day China trip costs for hotels, trains, flights and attraction tickets.',
      keywords: 'budget cost calculator yuan rmb hotel price 7 day 10 day 14 day',
    },
    {
      title: 'About Us',
      path: '/about/',
      category: 'Site',
      description: 'Who runs Explore China Trip from Hangzhou, editorial verification standards and independence.',
      keywords: 'about bob tong hangzhou editorial independent',
    },
    {
      title: 'Contact Us',
      path: '/contact/',
      category: 'Site',
      description: 'Email contact@explorechinatrip.com for policy corrections, broken links or partnerships.',
      keywords: 'contact email correction 12367 hotline partnership',
    },
    {
      title: 'Editorial methodology and funding',
      path: '/methodology/',
      category: 'Site',
      description: 'How Explore China Trip verifies visa notices, labels estimates and corrects mistakes within 48 hours.',
      keywords: 'methodology sources affiliate disclosure 48 hours verification',
    },
    ...Object.entries(sections).map(([key, section]) => ({
      title: section.title,
      path: `/${key}/`,
      category: section.label,
      description: section.intro,
      keywords: `${key} ${section.label}`,
    })),
  ];

  const guideItems = guides.map(({ data }) => {
    const faqText = Array.isArray(data.faqs) ? data.faqs.map(f => f.question).join(' ') : '';
    const kw = [data.h1, data.quickAnswer || '', faqText, data.slug.replaceAll('-', ' ')]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 360);
    return {
      title: data.title,
      path: `/${data.category}/${data.slug}/`,
      category: sections[data.category as keyof typeof sections]?.label || data.category,
      description: data.description,
      keywords: kw,
    };
  });

  return new Response(JSON.stringify([...guideItems, ...staticPages]), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
