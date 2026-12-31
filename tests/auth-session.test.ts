import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchAuthSession } from '../src/contexts/authSession.ts';

type User = { uid: string };
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

function fixture() {
  let current: User | null = null;
  let listener!: (user: User | null) => void;
  const published: Array<User | null> = [];
  const reads: Array<{ user: User; result: ReturnType<typeof deferred<boolean>> }> = [];
  const writes: User[] = [];
  let errors = 0;
  let stopped = false;
  const stop = watchAuthSession<User>({
    subscribe: callback => { listener = callback; return () => { stopped = true; }; },
    current: () => current,
    publish: user => published.push(user),
    profileExists: user => {
      const result = deferred<boolean>();
      reads.push({ user, result });
      return result.promise;
    },
    createProfile: async user => { writes.push(user); },
    onProfileError: () => { errors++; },
  });
  return { published, reads, writes, stop, errors: () => errors, stopped: () => stopped,
    emit(user: User | null) { current = user; listener(user); },
    stale(user: User | null) { listener(user); },
  };
}

test('profile reads never delay auth publication or restore an obsolete login', async () => {
  const f = fixture();
  const alice = { uid: 'alice' };
  f.emit(alice);
  assert.deepEqual(f.published, [alice]);
  f.emit(null);
  f.reads[0].result.resolve(false);
  await settle();
  assert.deepEqual(f.published, [alice, null]);
  assert.deepEqual(f.writes, []);
  f.stop();
});

test('different account and same-UID replacement both invalidate pending profile reads', async () => {
  const f = fixture();
  const alice = { uid: 'alice' }, bob = { uid: 'bob' }, replacementBob = { uid: 'bob' };
  f.emit(alice);
  f.emit(bob);
  f.emit(replacementBob);
  f.reads[0].result.resolve(false);
  f.reads[1].result.resolve(false);
  f.reads[2].result.resolve(false);
  await settle();
  assert.deepEqual(f.published, [alice, bob, replacementBob]);
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0], replacementBob);
  f.stop();
});

test('profile failure does not invalidate sign-in or report obsolete errors', async () => {
  const f = fixture();
  const alice = { uid: 'alice' }, bob = { uid: 'bob' };
  f.emit(alice);
  f.emit(bob);
  f.reads[0].result.reject(Error('old failure'));
  f.reads[1].result.reject(Error('current failure'));
  await settle();
  assert.deepEqual(f.published, [alice, bob]);
  assert.equal(f.errors(), 1);
  assert.deepEqual(f.writes, []);
  f.stop();
});

test('unsubscribed and obsolete notifications do not publish or create profiles', async () => {
  const f = fixture();
  const alice = { uid: 'alice' };
  f.emit(alice);
  f.stale(null);
  f.stop();
  f.stale(alice);
  f.reads[0].result.resolve(false);
  await settle();
  assert.equal(f.stopped(), true);
  assert.deepEqual(f.published, [alice]);
  assert.deepEqual(f.writes, []);
});

test('existing profile publishes the account without rewriting it', async () => {
  const f = fixture();
  const alice = { uid: 'alice' };
  f.emit(null);
  assert.equal(f.reads.length, 0);
  f.emit(alice);
  f.reads[0].result.resolve(true);
  await settle();
  assert.deepEqual(f.published, [null, alice]);
  assert.deepEqual(f.writes, []);
  f.stop();
});
