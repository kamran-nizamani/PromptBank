import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  User, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { watchAuthSession } from './authSession';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  sessionVersion: number;
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [{ user, loading, sessionVersion }, setSession] = useState<{
    user: User | null; loading: boolean; sessionVersion: number;
  }>({ user: null, loading: true, sessionVersion: 0 });

  useEffect(() => watchAuthSession<User>({
    subscribe: listener => onAuthStateChanged(auth, listener),
    current: () => auth.currentUser,
    publish: next => setSession(previous => ({
      user: next,
      loading: false,
      // Distinct session objects, even for the same UID, must not reuse
      // a private dashboard's rendered data or unsaved form state.
      sessionVersion: previous.sessionVersion + Number(previous.user !== next),
    })),
    profileExists: async current => (await getDoc(doc(db, 'users', current.uid))).exists(),
    createProfile: async current => setDoc(doc(db, 'users', current.uid), {
      uid: current.uid,
      displayName: current.displayName || 'Anonymous',
      email: current.email,
      photoURL: current.photoURL,
      createdAt: new Date().toISOString(),
    }),
    onProfileError: () => console.warn('Could not initialize the account profile.'),
  }), []);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signUpWithEmail = async (email: string, pass: string, name: string) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(res.user, { displayName: name });
    
    // Create profile
    await setDoc(doc(db, 'users', res.user.uid), {
      uid: res.user.uid,
      displayName: name,
      email: email,
      createdAt: new Date().toISOString()
    });
  };

  const signInWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      sessionVersion,
      signInWithGoogle, 
      signUpWithEmail, 
      signInWithEmail, 
      logout 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
