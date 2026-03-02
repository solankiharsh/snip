import { LilApiResponse } from '../types';

/**
 * Validates that the API URL uses HTTPS in production environments.
 * HTTP is only allowed for localhost development.
 */
function validateAndGetApiUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_URL || '';
  
  // Empty string means use relative URLs (same origin) - always safe
  if (!configuredUrl) {
    return '';
  }
  
  // Check if we're in production (not localhost)
  const isLocalhost = configuredUrl.includes('localhost') || 
                      configuredUrl.includes('127.0.0.1') ||
                      configuredUrl.includes('192.168.') ||
                      configuredUrl.includes('10.') ||
                      /172\.(1[6-9]|2[0-9]|3[0-1])\./.test(configuredUrl);
  const isHttp = configuredUrl.startsWith('http://');
  
  // In production, enforce HTTPS
  if (isHttp && !isLocalhost) {
    console.error('Security Error: HTTP protocol not allowed for non-localhost URLs. Upgrading to HTTPS.');
    const url = new URL(configuredUrl);
    url.protocol = 'https:';
    return url.toString();
  }
  
  return configuredUrl;
}

// Use relative URLs to leverage Vite proxy, or full URL if VITE_API_URL is set
// Security: Enforces HTTPS for non-localhost URLs
const API_BASE_URL = validateAndGetApiUrl();

export const createShortUrl = async (
  url: string,
  title?: string,
  ogTags?: Array<{ property: string; content: string }>
): Promise<LilApiResponse> => {
  const response = await fetch(`${API_BASE_URL}/api/new`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url,
      title,
      og_tags: ogTags,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create short URL');
  }

  return response.json();
};

export const getShortUrl = async (id: string): Promise<LilApiResponse> => {
  const response = await fetch(`${API_BASE_URL}/api/${id}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to get short URL');
  }

  return response.json();
};

export const deleteShortUrl = async (id: string): Promise<boolean> => {
  const response = await fetch(`${API_BASE_URL}/api/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to delete short URL');
  }

  const result = await response.json();
  return result.data === true;
};

export interface Link {
  id: string;
  url: string;
  short_url: string;
  title?: string;
  created_at?: number;
}

export const getAllLinks = async (): Promise<Link[]> => {
  const response = await fetch(`${API_BASE_URL}/api/links`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch links');
  }

  const result = await response.json();
  return result.data || [];
};

