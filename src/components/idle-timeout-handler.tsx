'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

export function IdleTimeoutHandler({ children }: { children: React.ReactNode }) {
  const { user } = useAuthRole();
  const auth = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleLogout = useCallback(() => {
    if (!auth.currentUser) return;

    signOut(auth).then(() => {
      // Check if we are already on the login page to avoid redundant navigation
      if (window.location.pathname !== '/login') {
        router.push('/login');
        toast({
          title: 'Session Timed Out',
          description: 'You have been logged out due to inactivity.',
        });
      }
    });
  }, [auth, router, toast]);

  useEffect(() => {
    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

    const resetTimeout = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(handleLogout, IDLE_TIMEOUT_MS);
    };

    if (user) {
      // User is logged in, set up the idle timer.
      resetTimeout();
      events.forEach(event => window.addEventListener(event, resetTimeout));
    } else {
      // User is not logged in, clear any existing timer.
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    }

    // Cleanup function: remove listeners when component unmounts or user state changes.
    return () => {
      events.forEach(event => window.removeEventListener(event, resetTimeout));
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [user, handleLogout]);

  return <>{children}</>;
}
