import { QuirkyResponse } from '../types';

// Use relative URLs to leverage Vite proxy, or full URL if VITE_API_URL is set
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

// Service for generating quirky descriptions using Google Gemini API via backend
export const generateQuirkySnip = async (url: string, theme: string): Promise<QuirkyResponse> => {
  try {
    // Call backend API which handles Gemini integration
    const response = await fetch(`${API_BASE_URL}/api/generate-description`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url,
        theme,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to generate description');
    }

    const result = await response.json();
    const description = result.data?.description || 'A snazzy shortened link! ✨';

    // Generate a simple slug based on theme (for compatibility)
    const slugPrefixes: Record<string, string> = {
      'very-professional': 'corp',
      'trading': 'bull',
      'weird': 'quirky',
      'energetic': 'zoom',
    };

    const prefix = slugPrefixes[theme] || 'snip';
    const randomNum = Math.floor(Math.random() * 10000);
    const slug = `${prefix}-${randomNum}`;

    return {
      slug,
      description,
    };
  } catch (error) {
    console.error('Error generating quirky description:', error);
    // Fallback to a simple description on error
    const fallbackDescriptions: Record<string, string> = {
      'very-professional': 'Corporate-grade link optimization for enterprise workflows.',
      'trading': 'A bullish link ready to moon! 📈',
      'weird': 'A link that dreams of being a potato.',
      'energetic': 'HYPER-OPTIMIZED LINK GOING FAST!!! ⚡⚡⚡',
    };

    const prefix = theme === 'very-professional' ? 'corp' : 
                   theme === 'trading' ? 'bull' : 
                   theme === 'weird' ? 'quirky' : 
                   theme === 'energetic' ? 'zoom' : 'snip';
    const randomNum = Math.floor(Math.random() * 10000);
    const slug = `${prefix}-${randomNum}`;

    return {
      slug,
      description: fallbackDescriptions[theme] || fallbackDescriptions['trading'],
    };
  }
};

