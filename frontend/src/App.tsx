import React, { useState, useEffect } from 'react';
import ShortenerForm from './components/ShortenerForm';
import SnipList from './components/SnipList';
import SuccessModal from './components/SuccessModal';
import LinksPage from './components/LinksPage';
import TechnicalDeepDive from './components/TechnicalDeepDive';
import { Snip } from './types';

const App: React.FC = () => {
  // All state declarations must be at the top, before any conditional returns
  const [currentPage, setCurrentPage] = useState<'home' | 'links'>('home');
  const [snips, setSnips] = useState<Snip[]>([]);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastCreatedSnip, setLastCreatedSnip] = useState<Snip | null>(null);

  useEffect(() => {
    // Handle hash-based routing
    const handleHashChange = () => {
      const hash = window.location.hash;
      // Check if hash is exactly #/links or starts with #/links
      if (hash === '#/links' || hash.startsWith('#/links')) {
        setCurrentPage('links');
      } else {
        setCurrentPage('home');
      }
    };

    // Check on initial load
    handleHashChange();
    
    // Listen for hash changes
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Load from local storage (only for home page)
  useEffect(() => {
    if (currentPage !== 'home') return;
    const saved = localStorage.getItem('lil_snips');
    if (saved) {
      try {
        setSnips(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load snips", e);
      }
    }
  }, [currentPage]);

  // Save to local storage (only for home page)
  useEffect(() => {
    if (currentPage !== 'home') return;
    localStorage.setItem('lil_snips', JSON.stringify(snips));
  }, [snips, currentPage]);

  // Conditional rendering based on current page
  if (currentPage === 'links') {
    return <LinksPage />;
  }

  const handleSnipCreated = (newSnip: Snip) => {
    setSnips([newSnip, ...snips]);
    setLastCreatedSnip(newSnip);
    setShowSuccessModal(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const { deleteShortUrl } = await import('./services/apiService');
      await deleteShortUrl(id);
      setSnips(snips.filter(s => s.id !== id));
    } catch (error) {
      console.error('Failed to delete:', error);
      // Still remove from local state even if API call fails
      setSnips(snips.filter(s => s.id !== id));
    }
  };

  const handleTrackClick = (id: string) => {
    setSnips(prev => prev.map(s => 
      s.id === id ? { ...s, clicks: s.clicks + 1 } : s
    ));
  };

  const handleCloseModal = () => {
    setShowSuccessModal(false);
    setLastCreatedSnip(null);
  };

  return (
    <div className="min-h-screen pb-12">
      {showSuccessModal && (
        <SuccessModal 
          snip={lastCreatedSnip} 
          onClose={handleCloseModal} 
        />
      )}

      {/* Header / Hero */}
      <header className="bg-slate-900 text-white pt-16 pb-32 px-6 relative overflow-hidden">
        {/* Quirky Background Elements */}
        <div className="absolute top-10 left-1/4 w-32 h-32 bg-[#ff444f] rounded-full blur-[100px] opacity-20"></div>
        <div className="absolute bottom-10 right-1/4 w-48 h-48 bg-purple-600 rounded-full blur-[120px] opacity-10"></div>
        
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-block mb-6 animate-bounce">
            <div className="bg-[#ff444f] p-3 rounded-2xl shadow-lg shadow-red-900/50">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8.12 8.12 12 12"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.12 15.88 21 3"/><path d="m21 21-9-9"/></svg>
            </div>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold mb-4 tracking-tight">
            <span className="text-[#ff444f]">Snip</span>
          </h1>
          <p className="text-xl text-slate-400 font-medium max-w-2xl mx-auto">
            The URL shortener that's actually fun. <br/>
            Smarter slugs, better analytics, same old redirects.
          </p>
          <div className="mt-8">
            <a
              href="#/links"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors font-medium backdrop-blur-sm border border-white/20"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              View all links
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4">
        <ShortenerForm onSnipCreated={handleSnipCreated} />
        <SnipList 
          snips={snips} 
          onDelete={handleDelete} 
          onTrackClick={handleTrackClick} 
        />
        <TechnicalDeepDive />
      </main>

      {/* Footer Branding */}
      <footer className="fixed bottom-0 left-0 w-full p-6 flex justify-center pointer-events-none">
        <div className="bg-white/80 backdrop-blur-md px-6 py-3 rounded-full shadow-lg border border-slate-200 pointer-events-auto flex items-center gap-4">
          <span className="text-slate-500 text-sm font-semibold uppercase tracking-tighter">Built by Deriv Dubai AI Crew</span>
          <div className="h-4 w-[1px] bg-slate-200"></div>
          <a href="https://github.com" className="text-[#ff444f] font-bold text-sm hover:underline">GitHub</a>
        </div>
      </footer>
    </div>
  );
};

export default App;

