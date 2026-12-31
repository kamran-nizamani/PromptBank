import { Prompt, Collection } from '../types';
import { authenticatedJson } from './authenticatedFetch';

export const dbService = {
  async getPrompts(userId: string): Promise<Prompt[]> {
    const data = await authenticatedJson(`/api/prompts?userId=${encodeURIComponent(userId)}`, {}, () => new Error('Failed to fetch prompts'));
    return data.map((p: any) => ({ ...p, id: p._id }));
  },

  async createPrompt(prompt: Omit<Prompt, 'id'>): Promise<Prompt> {
    const data = await authenticatedJson('/api/prompts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prompt),
    }, () => new Error('Failed to create prompt'));
    return { ...data, id: data._id };
  },

  async updatePrompt(id: string, prompt: Partial<Prompt>): Promise<Prompt> {
    const data = await authenticatedJson(`/api/prompts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prompt),
    }, () => new Error('Failed to update prompt'));
    return { ...data, id: data._id };
  },

  async deletePrompt(id: string): Promise<{ success: boolean }> {
    return authenticatedJson(`/api/prompts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }, () => new Error('Failed to delete prompt'));
  },

  async getCollections(userId: string): Promise<Collection[]> {
    const data = await authenticatedJson(`/api/collections?userId=${encodeURIComponent(userId)}`, {}, () => new Error('Failed to fetch collections'));
    return data.map((c: any) => ({ ...c, id: c._id }));
  },

  async createCollection(collection: Omit<Collection, 'id'>): Promise<Collection> {
    const data = await authenticatedJson('/api/collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(collection),
    }, () => new Error('Failed to create collection'));
    return { ...data, id: data._id };
  },

  async getFavorites(userId: string): Promise<Prompt[]> {
    const data = await authenticatedJson(`/api/favorites?userId=${encodeURIComponent(userId)}`, {}, () => new Error('Failed to fetch favorites'));
    return data.map((p: any) => ({ ...p, id: p._id }));
  },

  async toggleFavorite(userId: string, promptId: string): Promise<{ favorited: boolean }> {
    return authenticatedJson('/api/favorites/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, promptId }),
    }, () => new Error('Failed to toggle favorite'));
  }
};
