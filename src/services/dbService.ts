import { Prompt, Collection } from '../types';

export const dbService = {
  async getPrompts(userId: string): Promise<Prompt[]> {
    const response = await fetch(`/api/prompts?userId=${userId}`);
    if (!response.ok) throw new Error('Failed to fetch prompts');
    const data = await response.json();
    return data.map((p: any) => ({ ...p, id: p._id }));
  },

  async createPrompt(prompt: Omit<Prompt, 'id'>): Promise<Prompt> {
    const response = await fetch('/api/prompts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prompt),
    });
    if (!response.ok) throw new Error('Failed to create prompt');
    const data = await response.json();
    return { ...data, id: data._id };
  },

  async updatePrompt(id: string, prompt: Partial<Prompt>): Promise<Prompt> {
    const response = await fetch(`/api/prompts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prompt),
    });
    if (!response.ok) throw new Error('Failed to update prompt');
    const data = await response.json();
    return { ...data, id: data._id };
  },

  async deletePrompt(id: string): Promise<{ success: boolean }> {
    const response = await fetch(`/api/prompts/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Failed to delete prompt');
    return response.json();
  },

  async getCollections(userId: string): Promise<Collection[]> {
    const response = await fetch(`/api/collections?userId=${userId}`);
    if (!response.ok) throw new Error('Failed to fetch collections');
    const data = await response.json();
    return data.map((c: any) => ({ ...c, id: c._id }));
  },

  async createCollection(collection: Omit<Collection, 'id'>): Promise<Collection> {
    const response = await fetch('/api/collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(collection),
    });
    if (!response.ok) throw new Error('Failed to create collection');
    const data = await response.json();
    return { ...data, id: data._id };
  },

  async getFavorites(userId: string): Promise<Prompt[]> {
    const response = await fetch(`/api/favorites?userId=${userId}`);
    if (!response.ok) throw new Error('Failed to fetch favorites');
    const data = await response.json();
    return data.map((p: any) => ({ ...p, id: p._id }));
  },

  async toggleFavorite(userId: string, promptId: string): Promise<{ favorited: boolean }> {
    const response = await fetch('/api/favorites/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, promptId }),
    });
    if (!response.ok) throw new Error('Failed to toggle favorite');
    return response.json();
  }
};
