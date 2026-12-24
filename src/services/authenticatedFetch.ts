import { auth } from '../lib/firebase';

export async function authenticatedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to access your prompt bank');
  const token = await user.getIdToken();
  if (auth.currentUser?.uid !== user.uid) throw new Error('Account changed; retry the request');
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers });
  if (auth.currentUser?.uid !== user.uid) throw new Error('Account changed; retry the request');
  return response;
}
