'use client';

import { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter, Agent } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { FileDiff } from 'lucide-react';
import { VoterCard } from '@/components/voter-card';

export default function CrossIdentificationsPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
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

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, role]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, role]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const crossIdentifiedVoters = useMemo(() => {
    if (!voters) return [];
    // A voter is cross-identified if they have an identifier AND that identifier is not the same as their assignee.
    // This includes unassigned voters that have been identified.
    return voters.filter(voter => voter.identifiedByAgentId && voter.assignedAgentId !== voter.identifiedByAgentId);
  }, [voters]);
  
  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  if (isRoleLoading || votersLoading || agentsLoading || agentProfile?.requiresPasswordChange || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card className="border-blue-400">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10">
              <FileDiff className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <CardTitle>Cross-Identifications Report ({crossIdentifiedVoters.length})</CardTitle>
              <CardDescription>
                Voters identified by one agent but assigned to another (or unassigned). Review and reassign if necessary.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {crossIdentifiedVoters.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {crossIdentifiedVoters.map((voter) => (
                    <VoterCard
                        key={voter.id}
                        voter={voter}
                        variant="basic"
                        agents={agents || []}
                        agentName={agentsMap.get(voter.assignedAgentId || '') || 'Unassigned'}
                    />
                ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-lg font-medium">No Cross-Identifications Found</p>
              <p className="text-muted-foreground">The system did not find any voters identified by an agent other than their assigned one.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
