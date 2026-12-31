/** Keep authentication state independent of slow, optional profile initialization. */
export function watchAuthSession<T extends object>(options: {
  subscribe: (listener: (user: T | null) => void) => () => void;
  current: () => T | null;
  publish: (user: T | null) => void;
  profileExists: (user: T) => Promise<boolean>;
  createProfile: (user: T) => Promise<void>;
  onProfileError: () => void;
}): () => void {
  let active = true;
  let revision = 0;
  const unsubscribe = options.subscribe(user => {
    // An obsolete notification must not replace the current session.
    if (!active || options.current() !== user) return;
    const observed = ++revision;
    options.publish(user);
    if (!user) return;

    const isCurrent = () => active && revision === observed && options.current() === user;
    void (async () => {
      try {
        const exists = await options.profileExists(user);
        if (!exists && isCurrent()) await options.createProfile(user);
      } catch {
        if (isCurrent()) options.onProfileError();
      }
    })();
  });

  return () => {
    active = false;
    revision++;
    unsubscribe();
  };
}
