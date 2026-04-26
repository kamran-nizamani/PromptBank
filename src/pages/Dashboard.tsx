import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { PROMPT_CATEGORIES, Prompt, Collection } from '../types';
import { dbService } from '../services/dbService';
import PromptCard from '../components/PromptCard';
import AIComposer from '../components/AIComposer';
import AILab from '../components/AILab';
import { Plus, X, ListFilter, LayoutGrid, Check, Info, TrendingUp, Shield, ShieldOff, Heart, Beaker, FolderPlus, Folder, Trash2, ArrowLeft, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'react-hot-toast';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { user } = useAuth();
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [favoritePrompts, setFavoritePrompts] = useState<Prompt[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAIComposerOpen, setIsAIComposerOpen] = useState(false);
  const [isAILabOpen, setIsAILabOpen] = useState(false);
  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState(false);
  
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null);
  const [activeTab, setActiveTab] = useState<'my' | 'fav'>('my');
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);

  // Form States
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [category, setCategory] = useState<string>(PROMPT_CATEGORIES[0]);
  const [collectionId, setCollectionId] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [currentAIScore, setCurrentAIScore] = useState<any>(null);
  
  const stats = [
    { label: 'Total Vault', value: prompts.length, icon: TrendingUp, color: 'text-indigo-400' },
    { label: 'Shared', value: prompts.filter(p => p.isPublic).length, icon: Shield, color: 'text-emerald-400' },
    { label: 'Hidden', value: prompts.filter(p => !p.isPublic).length, icon: ShieldOff, color: 'text-orange-400' },
    { label: 'Favorites', value: favoritePrompts.length, icon: Heart, color: 'text-rose-400' },
  ];

  useEffect(() => {
    if (!user) return;

    const fetchAllData = async () => {
      try {
        const [promptsData, favoritesData, collectionsData] = await Promise.all([
          dbService.getPrompts(user.uid),
          dbService.getFavorites(user.uid),
          dbService.getCollections(user.uid)
        ]);
        setPrompts(promptsData);
        setFavoritePrompts(favoritesData);
        setCollections(collectionsData);
      } catch (err) {
        console.error('Failed to fetch data:', err);
      }
    };

    fetchAllData();
  }, [user]);

  const refreshPrompts = async () => {
    if (!user) return;
    try {
      const [promptsData, favoritesData] = await Promise.all([
        dbService.getPrompts(user.uid),
        dbService.getFavorites(user.uid)
      ]);
      setPrompts(promptsData);
      setFavoritePrompts(favoritesData);
    } catch (err) {
      console.error(err);
    }
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setIsPublic(false);
    setCategory(PROMPT_CATEGORIES[0]);
    setCollectionId('');
    setTags([]);
    setCurrentAIScore(null);
    setEditingPrompt(null);
  };

  const openEdit = (prompt: Prompt) => {
    setEditingPrompt(prompt);
    setTitle(prompt.title);
    setContent(prompt.content);
    setIsPublic(prompt.isPublic);
    setCategory(prompt.category || PROMPT_CATEGORIES[0]);
    setCollectionId(prompt.collectionId || '');
    setTags(prompt.tags);
    setCurrentAIScore(prompt.aiScore || null);
    setIsModalOpen(true);
  };

  const handleClone = (prompt: Prompt) => {
    setTitle(`Clone of ${prompt.title}`);
    setContent(prompt.content);
    setCategory(prompt.category || PROMPT_CATEGORIES[0]);
    setTags(prompt.tags);
    setIsPublic(false);
    setIsModalOpen(true);
  };

  const handleApplyLab = (refinedContent: string, score: any) => {
    setContent(refinedContent);
    if (score) setCurrentAIScore(score);
    setIsAILabOpen(false);
    if (!isModalOpen) setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const data: any = {
      title,
      content,
      isPublic,
      category,
      collectionId: collectionId || null,
      tags,
      userId: user.uid,
      userName: user.displayName || 'Anonymous',
      likesCount: editingPrompt ? (editingPrompt.likesCount || 0) : 0,
      aiScore: currentAIScore,
      updatedAt: new Date().toISOString(),
      createdAt: editingPrompt ? editingPrompt.createdAt : new Date().toISOString()
    };

    try {
      if (editingPrompt) {
        await dbService.updatePrompt(editingPrompt.id!, data);
        toast.success('Vault entry updated (MongoDB)');
      } else {
        await dbService.createPrompt(data);
        toast.success('Added to prompt bank (MongoDB)');
      }
      await refreshPrompts();
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error(err);
      toast.error('Vault synchronization failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this prompt from the vault?')) return;
    try {
      await dbService.deletePrompt(id);
      toast.success('Prompt removed from registry');
      await refreshPrompts();
    } catch (err) {
      console.error(err);
      toast.error('Deletion failed');
    }
  };

  const filteredPrompts = activeTab === 'my' 
    ? prompts.filter(p => !selectedCollection || p.collectionId === selectedCollection)
    : favoritePrompts;

  return (
    <div className="min-h-screen bg-[#0A0A0A] px-4 py-8 sm:px-6 lg:px-8">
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
        <header className="mb-12 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center border-b border-[#2A2A2A] pb-8">
          <div>
            <h1 className="font-sans text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">Advanced Treasury</h1>
            <p className="mt-1 text-gray-500 font-medium tracking-tight">Precision prompt engineering and storage.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <button
               onClick={() => setIsAIComposerOpen(true)}
               className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-md border border-indigo-500/20 bg-indigo-500/5 px-6 py-4 text-sm font-bold text-indigo-400 transition-all hover:bg-indigo-500/10 active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              AI Architect
            </button>
            <button
              onClick={() => setIsAILabOpen(true)}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-md border border-[#2A2A2A] bg-indigo-900/10 px-6 py-4 text-sm font-bold text-indigo-400 transition-all hover:bg-indigo-900/20 active:scale-95"
            >
              <Beaker className="h-4 w-4" />
              Open Lab
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-md bg-indigo-600 px-8 py-4 text-sm font-bold text-white transition-all hover:bg-indigo-500 active:scale-95 shadow-lg shadow-indigo-900/20"
            >
              <Plus className="h-5 w-5" />
              Forge Prompt
            </button>
          </div>
        </header>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar: Collections */}
          <aside className="w-full lg:w-64 space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-500">Vault Segments</h3>
              <button 
                onClick={() => setIsCollectionModalOpen(true)}
                className="p-1 rounded-md hover:bg-[#1A1A1A] text-indigo-500 transition-colors"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            </div>
            
            <div className="space-y-1">
              <button
                onClick={() => setSelectedCollection(null)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-4 py-3 text-sm font-bold transition-all",
                  !selectedCollection ? "bg-indigo-500/10 text-indigo-400" : "text-gray-500 hover:bg-[#121212] hover:text-gray-300"
                )}
              >
                <LayoutGrid className="h-4 w-4" />
                Main Repository
              </button>
              {collections.map(coll => (
                <button
                  key={coll.id}
                  onClick={() => setSelectedCollection(coll.id!)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md px-4 py-3 text-sm font-bold transition-all",
                    selectedCollection === coll.id ? "bg-indigo-500/10 text-indigo-400" : "text-gray-500 hover:bg-[#121212] hover:text-gray-300"
                  )}
                >
                  <Folder className={cn("h-4 w-4", coll.color || "text-gray-600")} />
                  {coll.name}
                </button>
              ))}
            </div>

            <div className="pt-6 border-t border-[#2A2A2A]">
               <div className="mb-4 grid grid-cols-2 gap-4">
                {stats.map((stat, i) => (
                  <div key={i} className="rounded-xl border border-[#2A2A2A] bg-[#121212] p-4 text-center">
                    <stat.icon className={cn("h-4 w-4 mx-auto mb-1", stat.color)} />
                    <span className="block text-lg font-black text-white leading-tight">{stat.value}</span>
                    <p className="text-[8px] font-bold uppercase tracking-widest text-gray-600">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-grow">
            <div className="mb-8 flex gap-4 border-b border-[#2A2A2A]">
              <button 
                onClick={() => setActiveTab('my')}
                className={cn(
                  "px-6 py-3 text-sm font-bold transition-all border-b-2",
                  activeTab === 'my' ? "border-indigo-500 text-white" : "border-transparent text-gray-500 hover:text-gray-300"
                )}
              >
                Core Vault
              </button>
              <button 
                onClick={() => setActiveTab('fav')}
                className={cn(
                  "px-6 py-3 text-sm font-bold transition-all border-b-2",
                  activeTab === 'fav' ? "border-indigo-500 text-white" : "border-transparent text-gray-500 hover:text-gray-300"
                )}
              >
                Favorites
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {filteredPrompts.map(prompt => (
                <PromptCard
                  key={prompt.id}
                  prompt={prompt}
                  isOwner={prompt.userId === user?.uid}
                  isFavorite={favoritePrompts.some(f => f.id === prompt.id)}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onRefresh={refreshPrompts}
                  onClone={handleClone}
                />
              ))}
              {filteredPrompts.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center rounded-xl border-dashed border-2 border-[#2A2A2A] py-24 text-center bg-[#121212]/50">
                  <ListFilter className="h-12 w-12 mx-auto text-[#2A2A2A] mb-4" />
                  <h3 className="text-lg font-bold text-white">Registry Empty</h3>
                  <p className="max-w-xs text-sm text-gray-500 mx-auto mt-2">Initialize your bank by adding your first masterpiece.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isAILabOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAILabOpen(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-5xl overflow-hidden"
            >
              <div className="absolute left-4 top-4 z-10 flex items-center gap-4">
                <button 
                  onClick={() => setIsAILabOpen(false)} 
                  className="flex items-center gap-2 rounded-md bg-[#121212] px-3 py-1.5 border border-[#2A2A2A] text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-white transition-colors"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back
                </button>
              </div>
              <div className="absolute right-4 top-4 z-10">
                <button onClick={() => setIsAILabOpen(false)} className="rounded-full bg-[#121212] p-2 border border-[#2A2A2A] text-gray-500 hover:text-white transition-colors">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <AILab initialContent={content || ''} onApply={handleApplyLab} />
            </motion.div>
          </div>
        )}

        {isCollectionModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
             <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCollectionModalOpen(false)}
              className="absolute inset-0 bg-black/80"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative w-full max-w-md rounded-xl border border-[#2A2A2A] bg-[#121212] p-8"
            >
              <button 
                onClick={() => setIsCollectionModalOpen(false)}
                className="mb-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-white"
              >
                <ArrowLeft className="h-3 w-3" />
                Back to Treasury
              </button>
              <h2 className="mb-6 font-sans text-xl font-black text-white">Initialize Vault Segment</h2>
              <form onSubmit={async (e) => {
                e.preventDefault();
                const name = (e.target as any).elements.name.value;
                if (!user || !name) return;
                try {
                  await dbService.createCollection({
                    name,
                    description: '',
                    userId: user.uid,
                    color: 'text-indigo-500',
                    createdAt: new Date().toISOString()
                  });
                  const colls = await dbService.getCollections(user.uid);
                  setCollections(colls);
                  toast.success('Vault synchronized (MongoDB)');
                  setIsCollectionModalOpen(false);
                } catch (err) {
                  toast.error('Sync failed');
                }
              }}>
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-gray-500">Segment Identity</label>
                    <input name="name" required className="w-full rounded-md border border-[#2A2A2A] bg-[#1A1A1A] p-4 text-white outline-none focus:border-indigo-500/30" placeholder="e.g. System Tools, Expert Lab" />
                  </div>
                  <button type="submit" className="w-full rounded-md bg-indigo-600 py-4 font-bold text-white hover:bg-indigo-500 transition-all">Establish Sector</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsModalOpen(false); resetForm(); }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 40 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-xl border border-[#2A2A2A] bg-[#121212] flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-[#2A2A2A] bg-[#181818] px-4 sm:px-8 py-4 sm:py-6">
                <div className="flex flex-col gap-1">
                   <button 
                    onClick={() => { setIsModalOpen(false); resetForm(); }}
                    className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-indigo-400"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Back
                  </button>
                  <h2 className="font-sans text-lg sm:text-xl font-black text-white">
                    {editingPrompt ? 'Modify Protocol' : 'Develop Protocol'}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                   <button 
                      type="button"
                      onClick={() => setIsAILabOpen(true)}
                      className="hidden sm:flex items-center gap-2 rounded-md bg-indigo-900/40 px-3 py-2 text-xs font-bold text-indigo-400 border border-indigo-500/30 hover:bg-indigo-900/60"
                    >
                      <Beaker className="h-3.5 w-3.5" />
                      Lab
                    </button>
                  <button onClick={() => { setIsModalOpen(false); resetForm(); }} className="rounded-md bg-[#121212] p-2 border border-[#2A2A2A] text-gray-500 hover:text-white">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSave} className="p-4 sm:p-8 overflow-y-auto max-h-[80vh] space-y-6">
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-gray-500">Title</label>
                  <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-3 text-sm text-white outline-none focus:border-indigo-500/50" placeholder="e.g. Professional Coding Assistant" />
                </div>

                <div>
                   <div className="flex justify-between items-end mb-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Content</label>
                      <button type="button" onClick={() => setIsAILabOpen(true)} className="text-[10px] font-black text-indigo-400 flex items-center gap-1"><Beaker className="h-3 w-3" /> Lab</button>
                   </div>
                  <textarea required value={content} onChange={(e) => setContent(e.target.value)} className="h-48 w-full resize-none rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-3 font-mono text-sm leading-relaxed text-white outline-none focus:border-indigo-500/50" placeholder="Paste instructions..." />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="mb-2 block text-[10px] font-black tracking-widest text-gray-500 uppercase">Category</label>
                    <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-3 text-sm text-white appearance-none outline-none">
                      {PROMPT_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-[10px] font-black tracking-widest text-gray-500 uppercase">Vault</label>
                    <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="w-full rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-3 text-sm text-white appearance-none outline-none">
                      <option value="">Standalone</option>
                      {collections.map(coll => <option key={coll.id} value={coll.id}>{coll.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-[10px] font-black tracking-widest text-gray-500 uppercase">Privacy</label>
                    <button type="button" onClick={() => setIsPublic(!isPublic)} className={cn("w-full rounded-md py-3 text-xs font-bold transition-all border", isPublic ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-[#1E1E1E] border-[#2A2A2A] text-gray-500")}>
                      {isPublic ? 'Public Access' : 'Encrypted Private'}
                    </button>
                  </div>
                </div>

                <button type="submit" className="w-full rounded-md bg-indigo-600 px-10 py-5 font-black text-white hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-900/20">
                  {editingPrompt ? 'Update Vault Data' : 'Secure to Bank'}
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {isAIComposerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAIComposerOpen(false)} className="absolute inset-0 bg-black/80" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-3xl overflow-hidden">
               <button onClick={() => setIsAIComposerOpen(false)} className="absolute right-4 top-4 z-10 rounded-full bg-[#121212] p-2 border border-[#2A2A2A] text-gray-500 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              <AIComposer 
                onBack={() => setIsAIComposerOpen(false)}
                onApply={(txt, topic) => { 
                  setContent(txt); 
                  setTitle(topic || 'AI Generated Prompt');
                  setIsAIComposerOpen(false); 
                  setIsModalOpen(true); 
                }} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
