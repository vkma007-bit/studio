'use client';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useEffect } from 'react';

// This component's sole purpose is to apply the user's theme preference.
export function ThemeApplier() {
  const { agentProfile, isRoleLoading } = useAuthRole();

  useEffect(() => {
    if (isRoleLoading) return;

    // Default to 'light' if no profile or no theme set
    const theme = agentProfile?.theme || 'light'; 
    const root = document.documentElement;

    root.classList.remove('light', 'dark');
    root.classList.add(theme);

  }, [agentProfile, isRoleLoading]);

  return null; // This component renders nothing.
}
