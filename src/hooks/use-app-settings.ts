'use client';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';

export interface AppSettings {
  isVoterDirectoryEnabledForAgents: boolean;
}

export function useAppSettings() {
  const firestore = useFirestore();

  const settingsRef = useMemoFirebase(() => {
    if (!firestore) return null;
    // Use a fixed document ID for app settings
    return doc(firestore, 'settings', 'features');
  }, [firestore]);

  const { data, isLoading } = useDoc<AppSettings>(settingsRef);
  
  const settings: AppSettings = {
    // Default to true if the document doesn't exist or field is missing
    isVoterDirectoryEnabledForAgents: data?.isVoterDirectoryEnabledForAgents ?? true,
  };

  return { settings, isLoadingSettings: isLoading };
}
