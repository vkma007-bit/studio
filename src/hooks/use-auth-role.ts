'use client';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';

export function useAuthRole() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const [role, setRole] = useState<'admin' | 'agent' | null>(null);
  const [isRoleLoading, setIsRoleLoading] = useState(true);

  useEffect(() => {
    if (isUserLoading) {
      return;
    }
    if (!user) {
      setRole(null);
      setIsRoleLoading(false);
      return;
    }

    const checkAdmin = async () => {
      setIsRoleLoading(true);
      const adminRoleDoc = doc(firestore, 'roles_admin', user.uid);
      const docSnap = await getDoc(adminRoleDoc);
      if (docSnap.exists()) {
        setRole('admin');
      } else {
        setRole('agent');
      }
      setIsRoleLoading(false);
    };

    checkAdmin();
  }, [user, isUserLoading, firestore]);

  return { user, isUserLoading, role, isRoleLoading };
}
