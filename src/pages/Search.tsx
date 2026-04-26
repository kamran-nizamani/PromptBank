import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Prompt, PROMPT_CATEGORIES } from '../types';
import PromptCard from '../components/PromptCard';
import { Search as SearchIcon, Filter, X, SlidersHorizontal, Grid3X3, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, Link } from 'react-router-dom';
import { cn } from '../lib/utils';

export default function Search() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [tagFilter, setTagFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'likes' | 'score'>('newest');

  useEffect(() => {
    fetchResults();
  }, [categoryFilter, sortBy]);

  const fetchResults = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'prompts'),
        where('isPublic', '==', true)
      );
      const snapshot = await getDocs(q);
      let docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prompt));
      
      // Default sorting by newest if no other sort is applied yet
      docs = docs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      // Client side filtering
      if (searchTerm) {
        docs = docs.filter(d => 
          d.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
          d.content.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }
      if (tagFilter) {
        docs = docs.filter(d => d.tags.some(t => t.toLowerCase() === tagFilter.toLowerCase()));
      }
      if (categoryFilter !== 'All') {
        docs = docs.filter(d => d.category === categoryFilter);
      }

      // Sorting
      if (sortBy === 'likes') {
        docs = docs.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
      } else if (sortBy === 'score') {
        docs = docs.sort((a, b) => (b.aiScore?.total || 0) - (a.aiScore?.total || 0));
      }
      
      setResults(docs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleClone = () => {
    navigate('/dashboard');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchResults();
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-4">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 hover:text-indigo-400 transition-colors"
          >
            <ArrowLeft className="h-3 w-3" />
            Back to Command Center
          </Link>
        </div>
        <div className="mb-12 text-center px-4">
          <h1 className="font-sans text-4xl sm:text-5xl font-black text-white tracking-tight mb-4 text-center leading-tight">Explore the Treasury</h1>
          <p className="text-gray-500 max-w-xl mx-auto text-sm sm:text-base">Discover expert-crafted prompts to level up your AI interactions.</p>
        </div>

        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center">
          <form onSubmit={handleSearch} className="relative flex-grow group">
            <SearchIcon className="absolute left-4 sm:left-6 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500 group-focus-within:text-white transition-colors" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search prompt bank..."
              className="w-full rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-12 sm:px-14 py-4 font-sans text-base sm:text-lg text-gray-200 shadow-2xl shadow-black/20 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500"
            />
            {searchTerm && (
              <button 
                type="button"
                onClick={() => setSearchTerm('')} 
                className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 rounded-full bg-[#121212] p-1 text-gray-500 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative w-full sm:w-auto">
              <Filter className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                placeholder="Filter by tag"
                className="w-full rounded-md border border-[#2A2A2A] bg-[#1E1E1E] py-4 pl-10 pr-6 text-sm font-medium text-gray-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <button
              onClick={fetchResults}
              className="w-full sm:w-auto rounded-md bg-indigo-600 px-10 py-4 font-black text-white transition-hover hover:bg-indigo-500 active:scale-95 shadow-xl shadow-indigo-900/20"
            >
              Search
            </button>
          </div>
        </div>

        {/* Category Chips */}
        <div className="mb-12 flex flex-wrap gap-2 overflow-x-auto pb-4 scrollbar-hide">
          <button
            onClick={() => { setCategoryFilter('All'); fetchResults(); }}
            className={cn(
              "px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest border transition-all",
              categoryFilter === 'All' 
                ? "bg-indigo-600 border-indigo-500 text-white" 
                : "bg-[#121212] border-[#2A2A2A] text-gray-500 hover:text-gray-300"
            )}
          >
            All Categories
          </button>
          {PROMPT_CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => { setCategoryFilter(cat); fetchResults(); }}
              className={cn(
                "px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest border transition-all",
                categoryFilter === cat 
                  ? "bg-indigo-600 border-indigo-500 text-white" 
                  : "bg-[#121212] border-[#2A2A2A] text-gray-500 hover:text-gray-300"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-64 animate-pulse rounded-xl bg-[#121212] border border-[#2A2A2A]" />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-600 uppercase tracking-widest">
                <SlidersHorizontal className="h-4 w-4" />
                {results.length} prompts matches
              </div>

              <div className="flex items-center gap-2 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A]">
                {[
                  { id: 'newest', label: 'Fresh' },
                  { id: 'likes', label: 'Viral' },
                  { id: 'score', label: 'Pro Grade' }
                ].map(sort => (
                  <button
                    key={sort.id}
                    onClick={() => setSortBy(sort.id as any)}
                    className={cn(
                      "px-4 py-1.5 rounded-md text-[10px] font-black uppercase tracking-widest transition-all",
                      sortBy === sort.id ? "bg-indigo-600 text-white" : "text-gray-500 hover:text-gray-300"
                    )}
                  >
                    {sort.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {results.map(prompt => (
                  <PromptCard 
                    key={prompt.id} 
                    prompt={prompt} 
                    onClone={handleClone} 
                  />
                ))}
              </AnimatePresence>
            </div>
            {results.length === 0 && (
              <div className="py-32 text-center">
                <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-xl bg-[#121212] border border-[#2A2A2A] italic text-gray-500 text-4xl font-serif">
                  ?!
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Nothing found</h3>
                <p className="text-gray-500">Try adjusting your search terms or filters.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
