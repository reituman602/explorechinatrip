import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const officialSourceSchema = z.object({
  title: z.string().min(3),
  agency: z.string().min(2),
  url: z.string().url(),
  publishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const faqSchema = z.object({
  question: z.string().min(5),
  answer: z.string().min(10),
});

const contributorSchema = z.object({
  name: z.string().min(2),
  role: z.string().min(3),
  location: z.string().min(2),
});

const guides = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/guides' }),
  schema: z.object({
    managed: z.boolean().default(false),
    cover: z.string().optional(),
    title: z.string().min(10),
    description: z.string().min(40).max(165),
    h1: z.string().min(10),
    category: z.enum(['visa', 'guides', 'compare', 'itineraries']),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .refine((val) => !/(202[4-9]|203\d)/.test(val), 'URL slug must not contain a year'),
    quickAnswer: z.string().min(20),
    verifiedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    datePublished: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dateModified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    nextReviewDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    officialSources: z.array(officialSourceSchema).min(1),
    secondaryAffiliate: z.enum(['klook', 'viator']).optional(),
    primaryAffiliate: z.enum(['none', 'trip', 'viator', 'gyg', 'airalo', 'travelpayouts']),
    pageMonetizationMode: z
      .enum(['affiliate_only', 'inquiry_only', 'contextual_trigger', 'none'])
      .default('affiliate_only'),
    embeddedTool: z
      .enum(['none', 'twov_checker', 'payment_fee', 'esim_readiness', 'train_vs_flight', 'quote_comparison'])
      .default('none'),
    contributor: contributorSchema.optional(),
    schemaType: z.enum(['Article', 'ItemList']).default('Article'),
    faqHeading: z.string().optional(),
    faqs: z.array(faqSchema).default([]),
    changelog: z
      .array(
        z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          note: z.string().min(5),
        })
      )
      .default([]),
  }),
});

export const collections = { guides };
