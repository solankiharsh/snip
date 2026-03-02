import React from 'react';
import { Snip } from '../types';
import { ICONS } from '../constants';

interface SnipListProps {
  snips: Snip[];
  onDelete: (id: string) => void;
  onTrackClick: (id: string) => void;
}

const SnipList: React.FC<SnipListProps> = ({ snips, onDelete, onTrackClick }) => {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Remove https:// from display
  const displayUrl = (url: string) => url.replace(/^https?:\/\//, '');

  const handleCopy = (snip: Snip) => {
    navigator.clipboard.writeText(snip.shortUrl);
    setCopiedId(snip.id);
    onTrackClick(snip.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (snips.length === 0) {
    return (
      <div className="text-center py-20 opacity-40">
        <div className="text-6xl mb-4">✂️</div>
        <p className="text-xl font-medium">No snips yet. Feed me URLs!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto mt-12 pb-24">
      <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
        Recent Snips
        <span className="bg-[#ff444f] text-white text-xs px-2 py-1 rounded-full">{snips.length}</span>
      </h2>
      
      {snips.map((snip) => (
        <div 
          key={snip.id} 
          className="group bg-white rounded-3xl p-6 border-2 border-transparent hover:border-slate-200 shadow-sm transition-all animate-in fade-in slide-in-from-bottom-4 duration-500"
        >
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-1 flex-wrap">
                <span className={`w-3 h-3 rounded-full ${
                  snip.theme === 'trading' ? 'bg-red-400' :
                  snip.theme === 'weird' ? 'bg-purple-400' :
                  snip.theme === 'very-professional' ? 'bg-blue-400' : 'bg-yellow-400'
                }`}></span>
                <span className="text-sm font-bold text-[#ff444f] font-mono break-all">{displayUrl(snip.shortUrl)}</span>
                
                {/* Click counter */}
                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-50 rounded-full border border-slate-100">
                  {ICONS.chart}
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
                    {snip.clicks} clicks
                  </span>
                </div>
              </div>
              <p className="text-slate-400 text-xs truncate mb-2">{snip.originalUrl}</p>
              {snip.quirkyDescription && (
                <p className="text-slate-700 italic text-sm">"{snip.quirkyDescription}"</p>
              )}
            </div>
            
            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                onClick={() => handleCopy(snip)}
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all ${
                  copiedId === snip.id ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {copiedId === snip.id ? 'Copied!' : <>{ICONS.copy} <span className="md:hidden lg:inline">Copy</span></>}
              </button>
              
              <a
                href={snip.originalUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => onTrackClick(snip.id)}
                className="flex items-center justify-center p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-xl transition-colors"
              >
                {ICONS.external}
              </a>

              <button
                onClick={() => onDelete(snip.id)}
                className="flex items-center justify-center p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
              >
                {ICONS.trash}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SnipList;

