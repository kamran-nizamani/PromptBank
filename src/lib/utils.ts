import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const handleFirestoreError = (error: any, operation: string, path: string | null = null) => {
  console.error(`Firestore Error [${operation}]:`, error);
  // In a real app, you might want to show a toast or throw a specific error
  throw error;
};
