'use client';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Agent } from '@/lib/types';

export function useAuthRole() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const [role, setRole] = useState<'superadmin' | 'admin' | 'manager' | 'campaign_manager' | 'agent' | null>(null);
  const [agentProfile, setAgentProfile] = useState<Agent | null>(null);
  const [isRoleLoading, setIsRoleLoading] = useState(true);

  useEffect(() => {
    if (isUserLoading) {
      setIsRoleLoading(true);
      return;
    }
    if (!user) {
      setRole(null);
      setAgentProfile(null);
      setIsRoleLoading(false);
      return;
    }

    const checkRoleAndProfile = async () => {
      setIsRoleLoading(true);

      try {
        const agentRef = doc(firestore, 'agents', user.uid);
        const agentSnap = await getDoc(agentRef);
        if (agentSnap.exists()) {
          setAgentProfile(agentSnap.data() as Agent);
        } else {
          setAgentProfile(null);
        }

        const superAdminRoleDoc = doc(firestore, 'roles_superadmin', user.uid);
        const superAdminSnap = await getDoc(superAdminRoleDoc);
        if (superAdminSnap.exists()) {
          setRole('superadmin');
          return;
        }

        const adminRoleDoc = doc(firestore, 'roles_admin', user.uid);
        const adminSnap = await getDoc(adminRoleDoc);
        if (adminSnap.exists()) {
          setRole('admin');
          return;
        }

        const managerRoleDoc = doc(firestore, 'roles_manager', user.uid);
        const managerSnap = await getDoc(managerRoleDoc);
        if (managerSnap.exists()) {
          setRole('manager');
          return;
        }
        
        const campaignManagerRoleDoc = doc(firestore, 'roles_campaign_manager', user.uid);
        const campaignManagerSnap = await getDoc(campaignManagerRoleDoc);
        if (campaignManagerSnap.exists()) {
            setRole('campaign_manager');
            return;
        }
        
        setRole('agent');
      } catch (error) {
        console.error("Error fetching user role or profile:", error);
        setRole(null);
        setAgentProfile(null);
      } finally {
        setIsRoleLoading(false);
      }
    };

    checkRoleAndProfile();
  }, [user, isUserLoading, firestore]);

  return { user, isUserLoading, role, agentProfile, isRoleLoading };
}
