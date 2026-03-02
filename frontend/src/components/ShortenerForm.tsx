import React, { useState } from 'react';
import { THEMES, ICONS } from '../constants';
import { generateQuirkySnip } from '../services/geminiService';
import { createShortUrl } from '../services/apiService';
import { Snip } from '../types';

interface ShortenerFormProps {
  onSnipCreated: (snip: Snip) => void;
}

const ShortenerForm: React.FC<ShortenerFormProps> = ({ onSnipCreated }) => {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('trading');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setIsLoading(true);
    setError(null);
    
    try {
      // Generate quirky description (optional)
      const { description } = await generateQuirkySnip(url, theme);
      
      // Create short URL via lil API
      const fullUrl = url.startsWith('http') ? url : `https://${url}`;
      const response = await createShortUrl(fullUrl, title || undefined, undefined);
      
      if (response.error || !response.data) {
        throw new Error(response.error || 'Failed to create short URL');
      }

      const { id, url: shortUrl, page: pageUrl } = response.data;
      
      // Extract slug from URL (everything after the last /)
      const slug = id;
      
      const newSnip: Snip = {
        id,
        originalUrl: fullUrl,
        shortUrl,
        pageUrl,
        slug,
        createdAt: Date.now(),
        quirkyDescription: description,
        clicks: 0,
        theme: theme as any,
        title: title || undefined,
      };

      onSnipCreated(newSnip);
      setUrl('');
      setTitle('');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to create short URL');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl shadow-xl border-2 border-slate-100 max-w-3xl mx-auto -mt-12 relative z-10">
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex flex-col gap-4">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Paste your long, boring URL here..."
              className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-[#ff444f] outline-none transition-all text-lg"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isLoading}
            />
          </div>
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Optional: Page title for social sharing..."
              className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-[#ff444f] outline-none transition-all text-lg"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isLoading}
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !url}
            className={`px-8 py-4 rounded-2xl font-bold text-white transition-all flex items-center justify-center gap-2 text-lg shadow-lg hover:shadow-red-200 ${
              isLoading ? 'bg-slate-400 cursor-not-allowed' : 'bg-[#ff444f] hover:bg-[#e33e46] active:scale-95'
            }`}
          >
            {isLoading ? (
              <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></span>
            ) : (
              <>
                {ICONS.scissors}
                Snip It!
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-slate-500 mr-2 uppercase tracking-wider">Mood:</span>
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                theme === t.id
                  ? 'bg-slate-900 text-white scale-105 shadow-md'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
};

export default ShortenerForm;

