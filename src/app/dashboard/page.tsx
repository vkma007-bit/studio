'use client';
import { useEffect } from 'react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const { user, role, agentProfile, isRoleLoading, isUserLoading } = useAuthRole();
  const router = useRouter();

  useEffect(() => {
    if (isUserLoading || isRoleLoading) {
      return; // Wait until loading is complete
    }
    
    const hasSkipped = sessionStorage.getItem('hasSkippedPhotoUpload') === 'true';

    if (!user) {
      router.replace('/login');
    } else if (agentProfile?.requiresPasswordChange) {
      router.replace('/setup-account');
    } else if (agentProfile && !agentProfile.photoUrl && !hasSkipped) {
      router.replace('/upload-profile-photo');
    } else if (role === 'admin' || role === 'superadmin') {
      router.replace('/admin');
    } else if (role === 'manager') {
      router.replace('/manager');
    } else if (role === 'agent') {
      router.replace('/my-voters');
    } else {
        // Fallback for any other case or if role is null for a logged-in user
        router.replace('/my-voters');
    }
  }, [user, role, agentProfile, isUserLoading, isRoleLoading, router]);

  return (
    <div className="flex items-center justify-center h-screen">
        <p>Redirecting...</p>
    </div>
  );
}
