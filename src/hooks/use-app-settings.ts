'use client';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { doc } from 'firebase/firestore';

export interface AppSettings {
  isVoterDirectoryEnabledForAgents: boolean;
  isDeviceLockEnabled: boolean;
}

export function useAppSettings() {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();

  const settingsRef = useMemoFirebase(() => {
    // Only attempt to fetch settings if the user is logged in.
    if (!firestore || !user) return null;
    return doc(firestore, 'settings', 'features');
  }, [firestore, user]);

  const { data, isLoading: isDocLoading } = useDoc<AppSettings>(settingsRef);
  
  const settings: AppSettings = {
    // Default to a safe value. Access control is ultimately handled by rules and page logic.
    isVoterDirectoryEnabledForAgents: data?.isVoterDirectoryEnabledForAgents ?? true,
    isDeviceLockEnabled: data?.isDeviceLockEnabled ?? false,
  };

  // The final loading state is true if we are waiting for the user OR waiting for the doc (if a user exists).
  const isLoadingSettings = isUserLoading || (!!user && isDocLoading);

  return { settings, isLoadingSettings };
}
