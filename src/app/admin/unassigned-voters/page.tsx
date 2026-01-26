'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { PhoneOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function UnassignedVotersPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const allowedRoles = ['admin', 'superadmin'];

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
      return;
    }
    if (role && !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);

  // Query for voters that are not assigned to any agent. Firestore represents this as null.
  const unassignedVotersQuery = useMemoFirebase(() => {
    if (!firestore || !user || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', null));
  }, [firestore, user, role]);

  const { data: unassignedVoters, isLoading: votersLoading } = useCollection<Voter>(unassignedVotersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user]);

  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  // Client-side filter for voters who have a phone number.
  const votersWithPhone = useMemo(() => {
    if (!unassignedVoters) return [];
    return unassignedVoters.filter(voter => voter.phone && voter.phone.trim() !== '');
  }, [unassignedVoters]);

  if (isUserLoading || isRoleLoading || votersLoading || agentsLoading || !user || agentProfile?.requiresPasswordChange || (role && !allowedRoles.includes(role))) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <PhoneOff className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Unassigned Voters with Phone</CardTitle>
              <CardDescription>
                A list of voters who have a contact number but are not yet assigned to any agent.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {votersWithPhone.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {votersWithPhone.map((voter) => (
                <VoterCard
                  key={voter.id}
                  voter={voter}
                  variant="basic"
                  agentName="Unassigned"
                  agents={agents || []}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
              <p className="text-lg font-medium text-foreground">No Matching Voters Found</p>
              <p className="mt-2 text-sm text-muted-foreground">
                There are no voters with phone numbers who are currently unassigned.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
