/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Prompt {
  id?: string;
  title: string;
  content: string;
  tags: string[];
  category: string;
  userId: string;
  userName: string;
  isPublic: boolean;
  likesCount: number;
  clonedFrom?: string; // ID of the original prompt
  collectionId?: string; // ID of the collection it belongs to
  aiScore?: {
    total: number;
    clarity: number;
    specificity: number;
    structure: number;
    feedback: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Collection {
  id?: string;
  name: string;
  description: string;
  userId: string;
  color: string;
  createdAt: string;
}

export interface UserFavorite {
  id?: string;
  userId: string;
  promptId: string;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

export const PROMPT_CATEGORIES = [
  'General',
  'Coding',
  'Creative Writing',
  'Marketing',
  'Business',
  'Academic',
  'Analysis',
  'Roleplay'
] as const;
