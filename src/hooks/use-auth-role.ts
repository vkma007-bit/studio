'use client';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';

export function useAuthRole() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const [role, setRole] = useState<'superadmin' | 'admin' | 'manager' | 'agent' | null>(null);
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

    const checkRole = async () => {
      setIsRoleLoading(true);

      const superAdminRoleDoc = doc(firestore, 'roles_superadmin', user.uid);
      const superAdminSnap = await getDoc(superAdminRoleDoc);
      if (superAdminSnap.exists()) {
        setRole('superadmin');
        setIsRoleLoading(false);
        return;
      }

      const adminRoleDoc = doc(firestore, 'roles_admin', user.uid);
      const adminSnap = await getDoc(adminRoleDoc);
      if (adminSnap.exists()) {
        setRole('admin');
        setIsRoleLoading(false);
        return;
      }

      const managerRoleDoc = doc(firestore, 'roles_manager', user.uid);
      const managerSnap = await getDoc(managerRoleDoc);
      if (managerSnap.exists()) {
        setRole('manager');
        setIsRoleLoading(false);
        return;
      }
      
      setRole('agent');
      setIsRoleLoading(false);
    };

    checkRole();
  }, [user, isUserLoading, firestore]);

  return { user, isUserLoading, role, isRoleLoading };
}
