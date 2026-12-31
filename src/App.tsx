import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Navigation from './components/Navigation';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Search from './pages/Search';
import Auth from './pages/Auth';
import { Loader2 } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { doc, getDocFromServer } from 'firebase/firestore';
import { db } from './lib/firebase';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, sessionVersion } = useAuth();
  
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0A0A0A]">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }
  
  if (!user) return <Navigate to="/auth" />;
  return <React.Fragment key={sessionVersion}>{children}</React.Fragment>;
}

export default function App() {
  React.useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'system', 'connection_test')).catch(err => {
          if (err.code !== 'permission-denied') throw err;
        });
      } catch (error: any) {
        if (error.message?.includes('offline') || error.message?.includes('network')) {
          toast.error("Firebase connection error. Check configuration.", { duration: 10000 });
        }
      }
    }
    testConnection();
  }, []);

  return (
    <AuthProvider>
      <Router>
        <Toaster position="bottom-right" toastOptions={{
          style: {
            background: '#121212',
            color: '#fff',
            border: '1px solid #2A2A2A',
          },
          success: {
            iconTheme: {
              primary: '#10b981',
              secondary: '#fff',
            },
          },
        }} />
        <div className="min-h-screen bg-[#0A0A0A] text-gray-200 selection:bg-indigo-600 selection:text-white">
          <Navigation />
          <main>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<Search />} />
              <Route path="/auth" element={<Auth />} />
              <Route 
                path="/dashboard" 
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                } 
              />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
          
          <footer className="border-t border-[#2A2A2A] py-12 px-4 sm:px-6 lg:px-8 bg-[#121212]">
            <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-2 font-sans font-black text-xl tracking-tighter text-white">
                <div className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse" />
                PromptBank
              </div>
              <p className="text-sm text-gray-500 font-medium font-sans text-center">
                Built with precision as a full-stack AI showcase. © 2026 PromptBank.
              </p>
              <div className="flex gap-8 text-xs font-bold uppercase tracking-widest text-gray-500 font-sans">
                <a href="#" className="hover:text-indigo-400 transition-colors">Terms</a>
                <a href="#" className="hover:text-indigo-400 transition-colors">Vault</a>
                <a href="#" className="hover:text-indigo-400 transition-colors">Connect</a>
              </div>
            </div>
          </footer>
        </div>
      </Router>
    </AuthProvider>
  );
}
