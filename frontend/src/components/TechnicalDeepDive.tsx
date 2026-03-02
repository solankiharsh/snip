import React, { useState } from 'react';

const TechnicalDeepDive: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isInfoExpanded, setIsInfoExpanded] = useState(false);

  return (
    <div className="max-w-3xl mx-auto mt-8 space-y-4">
      {/* Informational Section */}
      <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-100 overflow-hidden">
        <button
          onClick={() => setIsInfoExpanded(!isInfoExpanded)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
        >
          <h2 className="text-xl font-bold text-slate-900">
            📚 How It Works
          </h2>
          <svg
            className={`h-5 w-5 text-slate-500 transition-transform ${isInfoExpanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        {isInfoExpanded && (
          <div className="px-6 pb-6 space-y-6 border-t border-slate-200 pt-6">
            <p className="text-slate-600">
              Snip transforms long, unwieldy URLs into short, shareable links. Here's everything you need to know about how it works and why it's useful.
            </p>

            {/* What is URL Shortening */}
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <span>✂️</span> What is URL Shortening?
              </h3>
              <p className="text-sm text-slate-600 mb-3">
                URL shortening converts long web addresses into compact, easy-to-share links. Instead of sharing a 200-character URL, you get a clean 5-character code that redirects to the original destination.
              </p>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-semibold text-slate-900">Before:</span>
                    <div className="font-mono text-xs text-slate-600 mt-1 break-all">
                      https://example.com/products/item/12345?category=electronics&ref=promo&utm_source=email
                    </div>
                  </div>
                  <div className="text-[#ff444f] font-bold">↓</div>
                  <div>
                    <span className="font-semibold text-slate-900">After:</span>
                    <div className="font-mono text-sm text-[#ff444f] font-semibold mt-1">
                      snip.example.com/72p9a
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Why Use It */}
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <span>💡</span> Why Use URL Shortening?
              </h3>
              <div className="grid md:grid-cols-2 gap-3">
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <h4 className="font-semibold text-blue-900 mb-2">📱 Social Media</h4>
                  <p className="text-sm text-blue-800">Perfect for Twitter, LinkedIn, and other platforms with character limits</p>
                </div>
                <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                  <h4 className="font-semibold text-green-900 mb-2">📧 Email & Messages</h4>
                  <p className="text-sm text-green-800">Clean, professional links that don't break across lines</p>
                </div>
                <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <h4 className="font-semibold text-purple-900 mb-2">🎯 Marketing</h4>
                  <p className="text-sm text-purple-800">Trackable links for campaigns and analytics</p>
                </div>
                <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                  <h4 className="font-semibold text-orange-900 mb-2">🔗 QR Codes</h4>
                  <p className="text-sm text-orange-800">Shorter URLs create simpler, more reliable QR codes</p>
                </div>
              </div>
            </div>

            {/* Features */}
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <span>✨</span> Key Features
              </h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-sm">1</div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Instant Shortening</h4>
                    <p className="text-sm text-slate-600">Generate short URLs in milliseconds with automatic collision detection</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-sm">2</div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Social Media Ready</h4>
                    <p className="text-sm text-slate-600">Page redirect mode with OpenGraph tags for beautiful link previews</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-sm">3</div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Lightning Fast</h4>
                    <p className="text-sm text-slate-600">Sub-millisecond redirects powered by Redis in-memory storage</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-sm">4</div>
                  <div>
                    <h4 className="font-semibold text-slate-900">Link Management</h4>
                    <p className="text-sm text-slate-600">View, organize, and delete all your shortened links from one dashboard</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Use Cases */}
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <span>🎯</span> Common Use Cases
              </h3>
              <div className="space-y-2 text-sm text-slate-600">
                <div className="flex items-start gap-2">
                  <span className="text-[#ff444f] font-bold">•</span>
                  <span><strong className="text-slate-900">Marketing Campaigns:</strong> Track click-through rates with branded short links</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[#ff444f] font-bold">•</span>
                  <span><strong className="text-slate-900">Internal Tools:</strong> Quick access to frequently used resources via shortcuts</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[#ff444f] font-bold">•</span>
                  <span><strong className="text-slate-900">Email Newsletters:</strong> Clean, professional links that don't break formatting</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[#ff444f] font-bold">•</span>
                  <span><strong className="text-slate-900">Social Sharing:</strong> Share content on Twitter, LinkedIn, Slack with preview cards</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[#ff444f] font-bold">•</span>
                  <span><strong className="text-slate-900">Documentation:</strong> Short links in printed materials, presentations, and reports</span>
                </div>
              </div>
            </div>

            {/* How to Use */}
            <div>
              <h3 className="text-lg font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <span>🚀</span> Getting Started
              </h3>
              <div className="bg-gradient-to-r from-[#ff444f]/5 to-purple-500/5 rounded-lg p-4 border border-slate-200">
                <ol className="space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-xs">1</span>
                    <span>Paste your long URL in the input field above</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-xs">2</span>
                    <span>Optionally add a title for social media previews</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-xs">3</span>
                    <span>Click "Snip It!" to generate your short link</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#ff444f] text-white flex items-center justify-center font-semibold text-xs">4</span>
                    <span>Copy and share your new short URL anywhere!</span>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Technical Deep Dive Section */}
      <div className="bg-white rounded-3xl shadow-xl border-2 border-slate-100 overflow-hidden">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
        >
          <h2 className="text-xl font-bold text-slate-900">
            🔬 Technical Deep Dive: The Algorithm
          </h2>
          <svg
            className={`h-5 w-5 text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

      {isExpanded && (
        <div className="px-6 pb-6 space-y-6 border-t border-slate-200 pt-6">
          <p className="text-slate-600">
            For those interested in the math behind URL shortening, here is exactly how we generate short URLs and handle redirects.
          </p>

          {/* 1. Character Set & Encoding */}
          <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-3">
              1. Base62 Encoding
            </h3>
            <p className="text-sm text-slate-600 mb-3">
              We use Base62 encoding (0-9, A-Z, a-z) to generate compact, URL-safe identifiers:
            </p>
            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
              <div className="font-mono text-sm space-y-2">
                <div>
                  <span className="text-slate-500">Character Set:</span>
                  <span className="text-slate-900 ml-2">0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz</span>
                </div>
                <div>
                  <span className="text-slate-500">Total Characters:</span>
                  <span className="text-slate-900 ml-2 font-semibold">62</span>
                </div>
                <div>
                  <span className="text-slate-500">Default Length:</span>
                  <span className="text-slate-900 ml-2 font-semibold">5 characters</span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Collision Probability */}
          <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-3">
              2. Collision Probability & Capacity
            </h3>
            <p className="text-sm text-slate-600 mb-3">
              The total number of possible combinations determines our capacity:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">Length</th>
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">Combinations</th>
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-4 py-2 font-medium">5 chars</td>
                    <td className="border border-slate-300 px-4 py-2 font-mono text-sm">916,132,832</td>
                    <td className="border border-slate-300 px-4 py-2 text-slate-600">~916 million (default)</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-4 py-2 font-medium">6 chars</td>
                    <td className="border border-slate-300 px-4 py-2 font-mono text-sm">56,800,235,584</td>
                    <td className="border border-slate-300 px-4 py-2 text-slate-600">~57 billion</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-4 py-2 font-medium">8 chars</td>
                    <td className="border border-slate-300 px-4 py-2 font-mono text-sm">218,340,105,584,896</td>
                    <td className="border border-slate-300 px-4 py-2 text-slate-600">~218 trillion</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-3 bg-blue-50 rounded-lg p-3 border border-blue-200">
              <p className="text-sm text-blue-800">
                <span className="font-semibold">Formula:</span> Combinations = 62<sup>n</sup> where n = character length
              </p>
            </div>
          </div>

          {/* 3. Collision Detection */}
          <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-3">
              3. Collision Detection Algorithm
            </h3>
            <p className="text-sm text-slate-600 mb-3">
              We use a retry loop to ensure unique identifiers:
            </p>
            <div className="bg-slate-900 rounded-lg p-4 text-sm font-mono text-slate-300 overflow-x-auto">
              <div className="space-y-2">
                <div><span className="text-purple-400">1.</span> Generate random 5-character string</div>
                <div><span className="text-purple-400">2.</span> Check if ID exists in Redis</div>
                <div><span className="text-purple-400">3.</span> If exists → regenerate (retry)</div>
                <div><span className="text-purple-400">4.</span> If not found → use ID</div>
                <div><span className="text-purple-400">5.</span> Store URL with generated ID</div>
              </div>
            </div>
            <div className="mt-3 bg-slate-50 rounded-lg p-3 border border-slate-200">
              <p className="text-sm text-slate-600">
                <span className="font-semibold text-slate-900">Performance:</span> O(1) lookup in Redis, typically &lt;1ms per check
              </p>
            </div>
          </div>

          {/* 4. Redirect Mechanisms */}
          <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-3">
              4. Redirect Types & Weights
            </h3>
            <p className="text-sm text-slate-600 mb-3">
              Different redirect modes serve different purposes:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">Type</th>
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">HTTP Code</th>
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">Use Case</th>
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold text-slate-900">Performance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-4 py-2 font-medium">Direct</td>
                    <td className="border border-slate-300 px-4 py-2 text-center">301</td>
                    <td className="border border-slate-300 px-4 py-2 text-slate-600">Fast redirects, API calls</td>
                    <td className="border border-slate-300 px-4 py-2 text-center text-green-600 font-semibold">&lt;1ms</td>
                  </tr>
                  <tr className="bg-slate-50">
                    <td className="border border-slate-300 px-4 py-2 font-medium">Page</td>
                    <td className="border border-slate-300 px-4 py-2 text-center">200</td>
                    <td className="border border-slate-300 px-4 py-2 text-slate-600">Social media sharing (OpenGraph)</td>
                    <td className="border border-slate-300 px-4 py-2 text-center text-yellow-600 font-semibold">~5ms</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. The Formula */}
          <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-3">
              5. The Formula
            </h3>
            <div className="bg-gradient-to-r from-[#ff444f]/10 to-purple-500/10 rounded-lg p-4 border border-slate-200">
              <div className="space-y-3 font-mono text-sm">
                <div className="text-slate-700">
                  <span className="font-semibold text-slate-900">Slug Generation:</span>
                  <div className="mt-1 ml-4">randomString(62 chars, length=5) → check collision → store</div>
                </div>
                <div className="text-slate-700 mt-3">
                  <span className="font-semibold text-slate-900">Redirect:</span>
                  <div className="mt-1 ml-4">GET /{`{id}`} → Redis lookup → HTTP 301 → target URL</div>
                </div>
                <div className="text-slate-700 mt-3">
                  <span className="font-semibold text-slate-900">Capacity:</span>
                  <div className="mt-1 ml-4">Max URLs = 62<sup>n</sup> (where n = slug length)</div>
                </div>
              </div>
            </div>
            <div className="mt-4 bg-slate-50 rounded-lg p-4 border border-slate-200">
              <p className="text-sm font-semibold text-slate-900 mb-2">Example:</p>
              <p className="text-sm text-slate-600">
                URL: <span className="font-mono font-semibold">https://example.com/very/long/path</span>
              </p>
              <p className="text-sm text-slate-600 mt-1">
                Generated: <span className="font-mono font-semibold text-[#ff444f]">72p9abOM</span>
              </p>
              <p className="text-sm text-slate-600 mt-1">
                Short URL: <span className="font-mono">snip.example.com/72p9abOM</span>
              </p>
            </div>
          </div>

          {/* 6. Storage & Performance */}
          <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-3">
              6. Storage & Performance Characteristics
            </h3>
            <div className="space-y-3">
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <h4 className="font-semibold text-slate-900 mb-2">Storage Backend</h4>
                <p className="text-sm text-slate-600">Redis (in-memory key-value store) for sub-millisecond lookups</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <h4 className="font-semibold text-slate-900 mb-2">Lookup Performance</h4>
                <p className="text-sm text-slate-600">O(1) average case, typically &lt;1ms per redirect</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <h4 className="font-semibold text-slate-900 mb-2">Scalability</h4>
                <p className="text-sm text-slate-600">Horizontal scaling via Redis cluster, stateless backend</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <h4 className="font-semibold text-slate-900 mb-2">Throughput</h4>
                <p className="text-sm text-slate-600">10,000+ redirects/second per instance</p>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default TechnicalDeepDive;
