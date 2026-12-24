import React, { useState } from 'react';
import { Beaker, Search, RefreshCw, Loader2, CheckCircle2, AlertCircle, TrendingUp, GripVertical } from 'lucide-react';
import { analyzePrompt, refinePrompt } from '../services/aiService';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'react-hot-toast';

interface AILabProps {
  initialContent: string;
  onApply: (refinedContent: string, score?: any) => void;
}

export default function AILab({ initialContent, onApply }: AILabProps) {
  const [content, setContent] = useState(initialContent);
  const [instruction, setInstruction] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState(false);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const result = await analyzePrompt(content);
      if (result) {
        setAnalysis(result);
        toast.success('Prompt Analysis complete');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRefine = async () => {
    if (!instruction) {
      toast.error('Please enter refinement instructions');
      return;
    }
    setIsRefining(true);
    try {
      const refined = await refinePrompt(content, instruction);
      setContent(refined);
      toast.success('Prompt successfully refined');
      // Re-analyze the refined prompt automatically
      const result = await analyzePrompt(refined);
      if (result) setAnalysis(result);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Refinement failed');
    } finally {
      setIsRefining(false);
    }
  };

  const ScoreBar = ({ label, value, color }: { label: string, value: number, color: string }) => (
    <div className="space-y-1">
      <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-gray-500">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-[#1A1A1A] overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          className={cn("h-full rounded-full", color)}
        />
      </div>
    </div>
  );

  return (
    <div className="rounded-xl border border-[#2A2A2A] bg-[#121212] overflow-hidden shadow-2xl flex flex-col md:flex-row min-h-[600px]">
      {/* Left Panel: Lab Controls */}
      <div className="w-full md:w-1/2 p-6 sm:p-8 flex flex-col gap-6 border-b md:border-b-0 md:border-r border-[#2A2A2A]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-500">
            <Beaker className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-sans font-bold text-xl text-white">Prompt Lab</h2>
            <p className="text-xs text-gray-500">Analyze and refine your prompt with AI.</p>
          </div>
        </div>

        <div className="flex-grow flex flex-col">
          <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-gray-500">Current Iteration</label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-grow w-full resize-none rounded-md border border-[#2A2A2A] bg-[#1A1A1A] p-4 font-mono text-sm leading-relaxed text-gray-300 outline-none focus:border-indigo-500/30 transition-all"
            placeholder="Place your prompt here..."
          />
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-gray-500">Optimization Goal</label>
            <div className="relative">
              <input
                type="text"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="e.g. Make it more concise, add few-shot examples..."
                className="w-full rounded-md border border-[#2A2A2A] bg-[#1A1A1A] px-4 py-3 text-sm text-white outline-none focus:border-indigo-500/30"
              />
              <button
                onClick={handleRefine}
                disabled={isRefining || !instruction}
                className="absolute right-2 top-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {isRefining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="flex-1 flex items-center justify-center gap-2 rounded-md border border-[#2A2A2A] bg-[#121212] py-4 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#1A1A1A] transition-all"
            >
              {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Scan Quality
            </button>
            <button
              onClick={() => onApply(content, analysis)}
              className="flex-1 flex items-center justify-center gap-2 rounded-md bg-emerald-600 py-4 text-xs font-bold uppercase tracking-widest text-white hover:bg-emerald-500 transition-all"
            >
              Deploy to Bank
            </button>
          </div>
        </div>
      </div>

      {/* Right Panel: Analysis Station */}
      <div className="w-full md:w-1/2 p-6 sm:p-8 bg-[#0F0F0F] flex flex-col h-full overflow-y-auto scrollbar-thin scrollbar-thumb-indigo-500/10">
        <h3 className="mb-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500">
          <TrendingUp className="h-4 w-4" />
          Real-time Intelligence
        </h3>

        <AnimatePresence mode="wait">
          {!analysis && !isAnalyzing ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-grow flex flex-col items-center justify-center text-center p-8 opacity-40"
            >
              <Search className="h-12 w-12 mb-4 text-gray-600" />
              <p className="text-sm font-medium">Ready for Scan</p>
              <p className="text-xs mt-1">Initialize analysis to see prompt health metrics.</p>
            </motion.div>
          ) : isAnalyzing ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-grow flex flex-col items-center justify-center text-center p-8"
            >
              <div className="relative mb-6">
                <div className="h-16 w-16 rounded-full border-t-2 border-indigo-500 animate-spin" />
                <Beaker className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-indigo-500" />
              </div>
              <p className="text-sm font-bold text-white animate-pulse">Running Neural Diagnostic...</p>
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              drag
              dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
              dragElastic={0.05}
              className="space-y-8 cursor-default"
            >
              {/* Power Score */}
              <div className="relative flex items-center justify-center py-4 group">
                <div className="absolute -left-4 top-1/2 -translate-y-1/2 p-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
                  <GripVertical className="h-4 w-4 text-gray-700" />
                </div>
                <div className="text-center">
                  <div className="text-5xl font-black text-white tracking-tighter">{analysis.total}</div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">Power Score</div>
                </div>
                {/* SVG Ring here would be cool, but simple works */}
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-1 gap-6">
                <ScoreBar label="Clarity" value={analysis.clarity} color="bg-indigo-500" />
                <ScoreBar label="Specificity" value={analysis.specificity} color="bg-emerald-500" />
                <ScoreBar label="Technical Structure" value={analysis.structure} color="bg-orange-500" />
              </div>

              {/* Expert Advice */}
              <div className="rounded-lg border border-[#2A2A2A] bg-[#161616] p-4">
                <div className="flex items-start gap-3">
                  <div className={cn(
                    "mt-0.5 rounded-full p-1 shrink-0",
                    analysis.total > 80 ? "bg-emerald-900/40 text-emerald-500" : "bg-orange-900/40 text-orange-500"
                  )}>
                    {analysis.total > 80 ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Expert Feedback</p>
                    <p className="text-sm italic leading-relaxed text-gray-400">"{analysis.feedback}"</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
