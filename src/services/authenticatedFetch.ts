import { auth } from '../lib/firebase';

function checkSession(user: NonNullable<typeof auth.currentUser>) {
  // Compare the session object, not just its UID (sign-out/sign-in can reuse a UID).
  if (auth.currentUser !== user) throw new Error('Account changed; check the active account before continuing');
}

export async function authenticatedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to access your prompt bank');
  const token = await user.getIdToken();
  checkSession(user);
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers });
  checkSession(user);
  return response;
}

/** JSON consumers must use this boundary rather than parse an unguarded Response. */
export async function authenticatedJson<T = any>(
  path: string,
  options: RequestInit,
  errorForStatus: (status: number) => Error,
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to access your prompt bank');
  const response = await authenticatedFetch(path, options);
  checkSession(user);
  if (!response.ok) throw errorForStatus(response.status);
  const data = await response.json();
  // Fetch resolves at headers; a streamed JSON body may complete much later.
  checkSession(user);
  return data;
}
