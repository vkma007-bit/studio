'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useFirestore } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';

type Theme = 'light' | 'dark' | 'system';

type ThemeProviderProps = {
  children: React.ReactNode;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({ children }: ThemeProviderProps) {
  const { agentProfile, user } = useAuthRole();
  const firestore = useFirestore();

  // Initialize theme from agentProfile or default to 'system'
  const [theme, setThemeState] = useState<Theme>(agentProfile?.theme || 'system');

  useEffect(() => {
    // Update state if agentProfile changes (e.g., after login)
    if (agentProfile?.theme) {
      setThemeState(agentProfile.theme);
    }
  }, [agentProfile?.theme]);

  useEffect(() => {
    const root = window.document.documentElement;

    root.classList.remove('light', 'dark');

    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
      return;
    }

    root.classList.add(theme);
  }, [theme]);
  
  const setTheme = (newTheme: Theme) => {
    if (user && firestore) {
      const agentRef = doc(firestore, 'agents', user.uid);
      updateDoc(agentRef, { theme: newTheme }).catch((error) => {
          console.error("Failed to save theme preference:", error);
      });
    }
    setThemeState(newTheme);
  };

  const value = {
    theme,
    setTheme,
  };

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error('useTheme must be used within a ThemeProvider');

  return context;
};
