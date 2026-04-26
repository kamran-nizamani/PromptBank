import React, { useState, useEffect } from 'react';
import { Prompt } from '../types';
import { Copy, Plus, Tag, User, Heart, Share2, ClipboardCopy, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';
import Markdown from 'react-markdown';
import { toast } from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

import { dbService } from '../services/dbService';

interface PromptCardProps {
  key?: React.Key;
  prompt: Prompt;
  onEdit?: (prompt: Prompt) => void;
  onDelete?: (id: string) => void;
  onRefresh?: () => void;
  onClone?: (prompt: Prompt) => void;
  isOwner?: boolean;
  isFavorite?: boolean;
}

export default function PromptCard({ prompt, onEdit, onDelete, onRefresh, onClone, isOwner, isFavorite }: PromptCardProps) {
  const { user } = useAuth();
  const [copied, setCopied] = React.useState(false);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Sign in to like prompts');
      return;
    }

    try {
      const { favorited } = await dbService.toggleFavorite(user.uid, prompt.id!);
      if (favorited) {
        toast.success('Added to favorites');
      } else {
        toast.success('Removed from favorites');
      }
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update favorite');
    }
  };

  const copyToClipboard = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(prompt.content);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClone = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Sign in to clone prompts');
      return;
    }
    if (onClone) {
      onClone(prompt);
      toast.success('Prompt details copied to architect');
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="group relative flex flex-col h-full overflow-hidden rounded-xl border border-[#2A2A2A] bg-[#121212] p-6 transition-all hover:border-indigo-500/40 cursor-pointer shadow-lg shadow-black/20"
    >
      <div className="mb-4 flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 mb-1">
            {prompt.isPublic ? (
              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold uppercase rounded border border-emerald-500/20">Public</span>
            ) : (
              <span className="px-2 py-0.5 bg-orange-500/10 text-orange-500 text-[10px] font-bold uppercase rounded border border-orange-500/20">Private</span>
            )}
            {prompt.category && (
              <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 text-[10px] font-bold uppercase rounded border border-indigo-500/20">{prompt.category}</span>
            )}
            {prompt.aiScore && (
              <span className={cn(
                "px-2 py-0.5 text-[10px] font-bold uppercase rounded border",
                prompt.aiScore.total > 80 ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-indigo-500/10 border-indigo-500/20 text-indigo-400"
              )}>
                Score: {prompt.aiScore.total}
              </span>
            )}
            {prompt.clonedFrom && (
              <span className="flex items-center gap-1 px-2 py-0.5 bg-[#1E1E1E] text-gray-500 text-[10px] font-bold uppercase rounded border border-[#2A2A2A]">
                <Share2 className="h-2.5 w-2.5" /> Cloned
              </span>
            )}
          </div>
          <h3 className="line-clamp-1 font-sans font-bold text-lg text-white group-hover:text-indigo-400 transition-colors">
            {prompt.title}
          </h3>
        </div>
        <button 
          onClick={handleLike}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold transition-all hover:bg-[#1E1E1E]",
            isFavorite ? "text-rose-500" : "text-gray-500"
          )}
        >
          <Heart className={cn("h-4 w-4", isFavorite && "fill-current")} />
          <span>{prompt.likesCount || 0}</span>
        </button>
      </div>

      <div className="mb-6 flex-grow overflow-hidden relative">
        <div className="line-clamp-6 text-sm leading-relaxed text-gray-400 font-sans prose prose-invert prose-sm max-w-none">
          <Markdown>{prompt.content}</Markdown>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#121212] to-transparent" />
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {prompt.tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded bg-[#1E1E1E] px-2 py-0.5 text-[10px] font-medium text-gray-400 transition-colors hover:text-gray-200"
          >
            #{tag}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-[#2A2A2A] pt-4">
        <div className="flex items-center gap-2 text-gray-600 text-xs italic">
          <span className="flex items-center gap-1">
            <User className="h-3 w-3" />
            {prompt.userName || 'Unknown'}
          </span>
          <span className="opacity-60">•</span>
          <span>
            {formatDistanceToNow(new Date(prompt.createdAt))} ago
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={copyToClipboard}
            title="Copy to clipboard"
            className={cn(
              "p-2 rounded-md transition-all active:scale-95 border",
              copied ? "bg-emerald-600 text-white border-emerald-500" : "bg-[#1E1E1E] border-[#2A2A2A] text-gray-400 hover:text-white"
            )}
          >
            <ClipboardCopy className="h-4 w-4" />
          </button>
          
          <button
            onClick={handleClone}
            title="Clone this prompt"
            className="p-2 rounded-md bg-[#1E1E1E] border border-[#2A2A2A] text-gray-400 hover:text-white transition-all active:scale-95"
          >
            <Plus className="h-4 w-4" />
          </button>
          
          {isOwner && onEdit && (
            <div className="flex items-center gap-2 ml-2">
              <button
                onClick={(e) => { e.stopPropagation(); onEdit(prompt); }}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-bold transition-all px-2 py-1 rounded hover:bg-indigo-500/10"
              >
                EDIT
              </button>
              {onDelete && (
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(prompt.id!); }}
                  className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-all"
                  title="Delete prompt"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
