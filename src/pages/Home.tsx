import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, getDocs, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Prompt } from '../types';
import PromptCard from '../components/PromptCard';
import { Sparkles, ArrowRight, Grid3X3, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

export default function Home() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchPublicPrompts() {
      try {
        const q = query(
          collection(db, 'prompts'),
          where('isPublic', '==', true)
        );
        const snapshot = await getDocs(q);
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prompt));
        // Sort and limit client-side to avoid index requirements
        const sorted = docs
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 6);
        setPrompts(sorted);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchPublicPrompts();
  }, []);

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#2A2A2A] px-4 py-24 sm:px-6 lg:px-8">
        <div className="absolute inset-x-0 bottom-0 top-0 -z-10 bg-[radial-gradient(circle_at_50%_0%,rgba(99,102,241,0.08)_0%,transparent_50%)]" />
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-[#2A2A2A] bg-[#121212] px-4 py-2 text-xs font-bold uppercase tracking-widest text-gray-400 shadow-sm"
          >
            <Sparkles className="h-3 w-3 text-indigo-500" />
            The Ultimate Prompt Treasury
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 font-sans text-4xl font-black tracking-tight text-white sm:text-6xl md:text-8xl"
          >
            Design, Store, and <span className="text-indigo-400">Share</span> AI Mastery.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mx-auto mb-10 max-w-2xl text-lg sm:text-xl leading-relaxed text-gray-400 px-4"
          >
            Stop losing your best prompts. Organize them into a searchable bank, generate new ones with AI, and join a community of expert prompt engineers.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-col sm:flex-row justify-center gap-4 px-4"
          >
            <Link
              to="/dashboard"
              className="group flex items-center justify-center gap-2 rounded-md bg-indigo-600 px-8 py-4 text-base font-bold text-white transition-all hover:bg-indigo-500 active:scale-95 shadow-lg shadow-indigo-900/20"
            >
              Start My Bank
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              to="/search"
              className="flex items-center justify-center gap-2 rounded-md border border-[#2A2A2A] bg-[#121212] px-8 py-4 text-base font-bold text-gray-200 transition-hover hover:bg-[#1E1E1E] active:scale-95 shadow-lg shadow-black/20"
            >
              Explore Public Prompts
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Featured Section */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end text-center md:text-left">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-400 justify-center md:justify-start">
              <BookOpen className="h-4 w-4" />
              Top Prompts
            </div>
            <h2 className="font-sans text-4xl font-black tracking-tight text-white">Featured in the Bank</h2>
          </div>
          <Link
            to="/search"
            className="flex items-center gap-2 font-bold text-gray-500 transition-colors hover:text-indigo-400 mx-auto md:mx-0"
          >
            View Entire Treasury <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-64 animate-pulse rounded-xl bg-[#121212] border border-[#2A2A2A]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {prompts.map(prompt => (
              <PromptCard key={prompt.id} prompt={prompt} />
            ))}
          </div>
        )}

        {!loading && prompts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-6 rounded-full bg-[#121212] p-6 border border-[#2A2A2A]">
              <Grid3X3 className="h-12 w-12 text-[#2A2A2A]" />
            </div>
            <h3 className="mb-2 text-xl font-bold text-white">The bank is empty</h3>
            <p className="text-gray-500">Be the first to contribute a public prompt!</p>
          </div>
        )}
      </section>
    </div>
  );
}
