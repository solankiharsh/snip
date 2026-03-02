import React from 'react';
import { Snip } from '../types';
import { ICONS } from '../constants';

interface SuccessModalProps {
  snip: Snip | null;
  onClose: () => void;
}

const SuccessModal: React.FC<SuccessModalProps> = ({ snip, onClose }) => {
  if (!snip) return null;

  // Remove https:// from display
  const displayUrl = snip.shortUrl.replace(/^https?:\/\//, '');

  const handleCopy = () => {
    navigator.clipboard.writeText(snip.shortUrl);
  };

  const handleClose = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300"
      onClick={handleBackdropClick}
    >
      <div 
        className="bg-white rounded-[2rem] shadow-2xl w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-8 relative">
          <button 
            onClick={handleClose}
            className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 transition-colors z-10"
            aria-label="Close modal"
            type="button"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>

          <div className="text-center mb-8 mt-4">
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Your link is ready! 🎉</h2>
            <p className="text-slate-500">Copy the link below to share it.</p>
          </div>

          <div className="bg-blue-50/50 rounded-2xl p-8 mb-8 border border-blue-100/50 flex flex-col items-center">
            <span className="text-2xl font-bold text-[#2a5bd7] mb-6 tracking-tight break-all text-center">{displayUrl}</span>
            
            <div className="flex gap-4 w-full">
              <a
                href={snip.pageUrl}
                target="_blank"
                rel="noreferrer"
                className="flex-1 bg-white border border-slate-200 text-slate-700 font-semibold py-3 px-4 rounded-xl hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
              >
                {ICONS.chart}
                View page
              </a>
              <button 
                onClick={handleCopy}
                className="flex-1 bg-[#2a5bd7] text-white font-semibold py-3 px-4 rounded-xl hover:bg-[#234db5] transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-200"
              >
                {ICONS.copy}
                Copy link
              </button>
            </div>
          </div>

          <div className="text-center">
            <button 
              onClick={handleClose}
              className="text-[#2a5bd7] font-bold text-sm hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
              type="button"
            >
              On a roll? Don't stop now! <span className="text-lg">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuccessModal;

