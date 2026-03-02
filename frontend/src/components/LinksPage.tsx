import React, { useState, useEffect, useMemo } from 'react';
import { getAllLinks, deleteShortUrl, Link } from '../services/apiService';
import { ICONS } from '../constants';

const LinksPage: React.FC = () => {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedLinks, setSelectedLinks] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadLinks();
  }, []);

  const loadLinks = async () => {
    try {
      setLoading(true);
      const data = await getAllLinks();
      // Sort by created_at descending (newest first)
      const sorted = data.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
      setLinks(sorted);
    } catch (error) {
      console.error('Failed to load links:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this link?')) {
      return;
    }
    try {
      await deleteShortUrl(id);
      setLinks(links.filter(l => l.id !== id));
      setSelectedLinks(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (error) {
      console.error('Failed to delete:', error);
      alert('Failed to delete link');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedLinks.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedLinks.size} link(s)?`)) {
      return;
    }
    try {
      await Promise.all(Array.from(selectedLinks).map(id => deleteShortUrl(id)));
      setLinks(links.filter(l => !selectedLinks.has(l.id)));
      setSelectedLinks(new Set());
    } catch (error) {
      console.error('Failed to delete links:', error);
      alert('Failed to delete some links');
    }
  };

  const handleSelectAll = () => {
    if (selectedLinks.size === filteredLinks.length) {
      setSelectedLinks(new Set());
    } else {
      setSelectedLinks(new Set(filteredLinks.map(l => l.id)));
    }
  };

  const handleSelectLink = (id: string) => {
    setSelectedLinks(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
  };

  // Remove https:// from display
  const displayUrl = (url: string) => url.replace(/^https?:\/\//, '');

  const formatDate = (timestamp?: number) => {
    if (!timestamp) return 'Unknown';
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filteredLinks = useMemo(() => {
    let filtered = links;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        link =>
          link.url.toLowerCase().includes(query) ||
          link.short_url.toLowerCase().includes(query) ||
          (link.title && link.title.toLowerCase().includes(query)) ||
          link.id.toLowerCase().includes(query)
      );
    }

    // Date filter
    if (dateFilter) {
      const now = new Date();
      const filterDate = new Date();
      
      switch (dateFilter) {
        case 'today':
          filterDate.setHours(0, 0, 0, 0);
          filtered = filtered.filter(link => {
            const linkDate = new Date((link.created_at || 0) * 1000);
            return linkDate >= filterDate;
          });
          break;
        case 'week':
          filterDate.setDate(now.getDate() - 7);
          filtered = filtered.filter(link => {
            const linkDate = new Date((link.created_at || 0) * 1000);
            return linkDate >= filterDate;
          });
          break;
        case 'month':
          filterDate.setMonth(now.getMonth() - 1);
          filtered = filtered.filter(link => {
            const linkDate = new Date((link.created_at || 0) * 1000);
            return linkDate >= filterDate;
          });
          break;
      }
    }

    return filtered;
  }, [links, searchQuery, dateFilter]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <a href="#/" className="text-2xl font-bold text-[#ff444f]">
                Snip
              </a>
              <span className="text-slate-400">/</span>
              <h1 className="text-xl font-semibold text-slate-900">Links</h1>
            </div>
            <a
              href="#/"
              className="px-4 py-2 bg-[#ff444f] text-white rounded-lg hover:bg-[#e63946] transition-colors font-medium"
            >
              Create new
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search and Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg
                  className="h-5 w-5 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search links..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#ff444f] focus:border-transparent"
              />
            </div>

            {/* Date Filter */}
            <div className="relative">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <svg
                  className="h-5 w-5 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                Filter by created date
              </button>
              {showFilters && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 z-20">
                  <div className="p-2">
                    <button
                      onClick={() => {
                        setDateFilter('');
                        setShowFilters(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded hover:bg-slate-50 ${
                        dateFilter === '' ? 'bg-slate-100 font-medium' : ''
                      }`}
                    >
                      All time
                    </button>
                    <button
                      onClick={() => {
                        setDateFilter('today');
                        setShowFilters(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded hover:bg-slate-50 ${
                        dateFilter === 'today' ? 'bg-slate-100 font-medium' : ''
                      }`}
                    >
                      Today
                    </button>
                    <button
                      onClick={() => {
                        setDateFilter('week');
                        setShowFilters(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded hover:bg-slate-50 ${
                        dateFilter === 'week' ? 'bg-slate-100 font-medium' : ''
                      }`}
                    >
                      Past week
                    </button>
                    <button
                      onClick={() => {
                        setDateFilter('month');
                        setShowFilters(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded hover:bg-slate-50 ${
                        dateFilter === 'month' ? 'bg-slate-100 font-medium' : ''
                      }`}
                    >
                      Past month
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Selection Actions */}
          {selectedLinks.size > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200 flex items-center gap-4">
              <span className="text-sm text-slate-600">
                {selectedLinks.size} selected
              </span>
              <button
                onClick={handleBulkDelete}
                className="text-sm text-red-600 hover:text-red-700 font-medium"
              >
                Delete
              </button>
              <button
                onClick={() => setSelectedLinks(new Set())}
                className="text-sm text-slate-600 hover:text-slate-700"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>

        {/* Links List */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#ff444f]"></div>
            <p className="mt-4 text-slate-600">Loading links...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
            <p className="text-slate-500">
              {searchQuery || dateFilter
                ? 'No links found matching your filters'
                : 'No links yet. Create your first short link!'}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="divide-y divide-slate-200">
              {filteredLinks.map(link => (
                <div
                  key={link.id}
                  className="p-6 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    {/* Checkbox */}
                    <input
                      type="checkbox"
                      checked={selectedLinks.has(link.id)}
                      onChange={() => handleSelectLink(link.id)}
                      className="mt-1 h-4 w-4 text-[#ff444f] focus:ring-[#ff444f] border-slate-300 rounded"
                    />

                    {/* Link Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-lg font-semibold text-slate-900 mb-1 truncate">
                            {link.title || link.url || 'Untitled'}
                          </h3>
                          <div className="flex items-center gap-3 mb-2">
                            <a
                              href={link.short_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#2a5bd7] font-medium hover:underline"
                            >
                              {displayUrl(link.short_url)}
                            </a>
                            <button
                              onClick={() => handleCopy(link.short_url)}
                              className="text-slate-400 hover:text-slate-600 transition-colors"
                              title="Copy link"
                            >
                              {ICONS.copy}
                            </button>
                          </div>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-500 text-sm hover:text-slate-700 truncate block"
                          >
                            {displayUrl(link.url)}
                          </a>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-slate-400">
                            {formatDate(link.created_at)}
                          </span>
                          <button
                            onClick={() => handleDelete(link.id)}
                            className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                            title="Delete"
                          >
                            <svg
                              className="h-5 w-5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Results count */}
        {!loading && filteredLinks.length > 0 && (
          <div className="mt-4 text-center text-sm text-slate-500">
            Showing {filteredLinks.length} of {links.length} links
          </div>
        )}
      </main>
    </div>
  );
};

export default LinksPage;

