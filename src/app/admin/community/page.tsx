'use client';
import { useEffect } from 'react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageSquare } from 'lucide-react';

export default function CommunityPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  
  const allowedRoles = ['admin', 'superadmin'];

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!role || !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  if (isRoleLoading || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <MessageSquare className="h-6 w-6 text-primary" />
              </div>
              <div>
                  <CardTitle>Community Hub</CardTitle>
                  <CardDescription>This feature is currently under development and will be available soon.</CardDescription>
              </div>
          </div>
        </CardHeader>
        <CardContent>
            <p>The community page will provide tools for communication and engagement within your team.</p>
        </CardContent>
       </Card>
    </div>
  );
}
