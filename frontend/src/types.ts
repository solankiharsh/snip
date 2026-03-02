export interface Snip {
  id: string;
  originalUrl: string;
  shortUrl: string;
  pageUrl: string;
  slug: string;
  createdAt: number;
  quirkyDescription?: string;
  clicks: number;
  theme: 'trading' | 'weird' | 'very-professional' | 'energetic';
  title?: string;
  ogTags?: Array<{ property: string; content: string }>;
}

export interface LilApiResponse {
  data?: {
    id: string;
    url: string;
    page: string;
  };
  error?: string;
}

export interface QuirkyResponse {
  slug: string;
  description: string;
}

