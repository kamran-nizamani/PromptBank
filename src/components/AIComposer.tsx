import React, { useState } from 'react';
import { Sparkles, Wand2, Loader2, Send, ArrowLeft, GripHorizontal } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateAIPrompt } from '../services/aiService';
import Markdown from 'react-markdown';
import { toast } from 'react-hot-toast';

interface AIComposerProps {
  onApply: (content: string, topic: string) => void;
  onBack?: () => void;
}

export default function AIComposer({ onApply, onBack }: AIComposerProps) {
  const [topic, setTopic] = useState('');
  const [context, setContext] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState('');

  const generateAI = async () => {
    if (!topic) return;
    setIsLoading(true);
    try {
      const text = await generateAIPrompt(topic, context);
      if (text) {
        setResult(text);
        toast.success('Prompt architected successfully');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate prompt. Check API key configuration.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#2A2A2A] bg-[#121212] p-4 sm:p-8 shadow-2xl shadow-black/40">
      {onBack && (
        <button 
          onClick={onBack}
          className="mb-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" />
          Back
        </button>
      )}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Sparkles className="h-6 w-6" />
        </div>
        <div>
          <h2 className="font-sans font-bold text-lg sm:text-xl text-white">AI Prompt Architect</h2>
          <p className="text-xs sm:text-sm text-gray-500">Describe what you need, and we'll craft the perfect prompt.</p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-500">
            Topic / Task
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Creative writing assistant, SQL optimizer"
            className="w-full rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-3 font-sans text-sm text-gray-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-gray-500">
            Additional Context (Optional)
          </label>
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="e.g. Tone should be professional, focus on edge cases..."
            className="h-32 w-full resize-none rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-3 font-sans text-sm text-gray-200 outline-none transition-all focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <button
          onClick={generateAI}
          disabled={!topic || isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-6 py-4 font-bold text-white transition-all hover:bg-indigo-500 disabled:opacity-50 active:scale-[0.98] shadow-lg shadow-indigo-900/20"
        >
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Wand2 className="h-5 w-5" />
          )}
          {isLoading ? 'Architecting...' : 'Generate AI Prompt'}
        </button>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            drag
            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
            dragElastic={0.1}
            className="mt-8 border-t border-[#2A2A2A] pt-8 cursor-default z-10"
          >
            <div className="relative group rounded-xl border border-indigo-500/20 bg-[#181818] overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[#2A2A2A] bg-[#1a1a1a]">
                <div className="flex items-center gap-2 cursor-grab active:cursor-grabbing">
                  <GripHorizontal className="h-4 w-4 text-gray-500" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Architected Response</span>
                </div>
                <button
                  onClick={() => onApply(result, topic)}
                  className="flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-1.5 text-[10px] font-bold text-white transition-hover hover:bg-emerald-500"
                >
                  <Send className="h-3 w-3" />
                  Use Prompt
                </button>
              </div>
              
              <div className="max-h-[400px] overflow-y-auto p-6 font-mono text-sm leading-relaxed text-gray-300 prose prose-invert prose-sm max-w-none scrollbar-thin scrollbar-thumb-indigo-500/20 scrollbar-track-transparent">
                <Markdown>{result}</Markdown>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
