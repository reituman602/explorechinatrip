// Site ownership is independent of the configurable article byline.
export const siteOperator = {
  name: 'Bob Tong',
  location: 'Hangzhou, China',
  email: 'contact@explorechinatrip.com',
} as const;

const name = import.meta.env.PUBLIC_EDITOR_NAME?.trim();
const bio = import.meta.env.PUBLIC_EDITOR_BIO?.trim();
const profile = import.meta.env.PUBLIC_EDITOR_PROFILE?.trim();

export const editor = name && bio
  ? {
      '@type': 'Person',
      '@id': 'https://explorechinatrip.com/methodology/#editor',
      name,
      description: bio,
      sameAs: profile && URL.canParse(profile) && profile.startsWith('https://') ? [profile] : undefined,
    }
  : null;
