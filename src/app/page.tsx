'use client';
import React, { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Agent, Voter, VoterStatus } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Users } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { AgentVotersDialog } from '@/components/agent-voters-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PhotoViewerDialog } from '@/components/photo-viewer-dialog';

const STATUS_ORDER: VoterStatus[] = [
    "New", "Identified", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice",
    "Supportive", "Not Supportive", "Coordination needed on the polling day", "Polling Completed", "Absent vote"
];

export default function HomePage() {
  const { user, role, agentProfile, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user || (role !== 'admin' && role !== 'superadmin')) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user, role]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const managersQuery = useMemoFirebase(() => {
    if (!firestore || !user || (role !== 'admin' && role !== 'superadmin')) return null;
    return query(collection(firestore, 'roles_manager'));
  }, [firestore, user, role]);
  const { data: managersData, isLoading: managersLoading } = useCollection(managersQuery);

  const votersQuery = useMemoFirebase(() => {
      if (!firestore || !user || (role !== 'admin' && role !== 'superadmin')) return null;
      return query(collection(firestore, 'voters'));
  }, [firestore, user, role]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);


  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role && role !== 'admin' && role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);
  
  const groupedAgents = useMemo(() => {
    if (!agents || !managersData || !voters) return [];
    
    const managerIds = new Set(managersData.map(m => m.id));
    const agentMap = new Map(agents.map(a => [a.id, a]));

    const statsByAgentId = new Map<string, { totalVoters: number, statusCounts: Record<VoterStatus, number> }>();
    
    const getStats = (voterList: Voter[]) => {
        const initialCounts = STATUS_ORDER.reduce((acc, status) => {
            acc[status] = 0;
            return acc;
        }, {} as Record<VoterStatus, number>);

        return voterList.reduce((acc, voter) => {
            if (voter.status) {
                acc[voter.status] = (acc[voter.status] || 0) + 1;
            }
            return acc;
        }, initialCounts);
    };

    agents.forEach(agent => {
        const agentVoters = voters.filter(v => v.assignedAgentId === agent.id);
        statsByAgentId.set(agent.id, {
            totalVoters: agentVoters.length,
            statusCounts: getStats(agentVoters)
        });
    });

    type AgentWithStats = Agent & { stats: { totalVoters: number; statusCounts: Record<VoterStatus, number>; } | undefined; };

    const groups: Map<string, {name: string, agents: AgentWithStats[]}> = new Map();
    
    managerIds.forEach(managerId => {
        const manager = agentMap.get(managerId);
        if (manager) {
            groups.set(managerId, { name: `${manager.name} (Manager)`, agents: [] });
        }
    });
    groups.set('unmanaged', { name: 'Unmanaged Agents', agents: [] });

    agents.forEach(agent => {
        if (managerIds.has(agent.id)) return;

        const agentWithStats: AgentWithStats = { ...agent, stats: statsByAgentId.get(agent.id) };

        if (agent.managerId && managerIds.has(agent.managerId)) {
            groups.get(agent.managerId)?.agents.push(agentWithStats);
        } else {
            groups.get('unmanaged')?.agents.push(agentWithStats);
        }
    });

    const result = Array.from(groups.entries()).map(([groupId, groupData]) => {
        return {
            id: groupId,
            name: groupData.name,
            agents: groupData.agents.sort((a, b) => a.name.localeCompare(b.name))
        };
    }).sort((a,b) => a.name.localeCompare(b.name));

    return result.filter(g => g.agents.length > 0 || g.name.includes('(Manager)'));

}, [agents, managersData, voters]);

  if (isUserLoading || isRoleLoading || agentsLoading || managersLoading || votersLoading || !user || agentProfile?.requiresPasswordChange || (role !== 'admin' && role !== 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Admin Dashboard
        </h1>
        {agents && <AddVoterDialog agents={agents} currentUserRole={role} />}
      </div>
      
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
                <CardTitle>Agent Assignments & Status</CardTitle>
                <CardDescription>
                    Review your team structure and their progress. Click 'View Voters' to see an agent's specific list.
                </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {agentsLoading || managersLoading || votersLoading ? <p>Loading agent stats...</p> : (
            <div className="space-y-4">
              {groupedAgents.map(group => (
                <div key={group.id}>
                    <h3 className="text-lg font-semibold mb-2 px-2">{group.name}</h3>
                     {group.agents.length > 0 ? (
                        <Accordion type="single" collapsible className="w-full border rounded-md">
                            {group.agents.map(agent => (
                            <AccordionItem value={agent.id} key={agent.id}>
                                <AccordionTrigger>
                                    <div className="flex justify-between items-center w-full pr-4">
                                        <span className="font-medium flex items-center gap-3">
                                            <PhotoViewerDialog photoUrl={agent.photoUrl} name={agent.name}>
                                              <Avatar className="h-8 w-8">
                                                  {agent.photoUrl ? (
                                                      <AvatarImage src={agent.photoUrl} alt={agent.name} />
                                                  ) : (
                                                      <AvatarFallback>{agent.name.charAt(0)}</AvatarFallback>
                                                  )}
                                              </Avatar>
                                            </PhotoViewerDialog>
                                            {agent.name}
                                        </span>
                                        <div className='flex items-center gap-2'>
                                            <AgentVotersDialog agentId={agent.id} agentName={agent.name} />
                                            <Badge variant={'secondary'}>
                                              {agent.stats?.totalVoters || 0} Voters
                                            </Badge>
                                        </div>
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent>
                                  {agent.stats && agent.stats.totalVoters > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 text-sm p-2">
                                      {STATUS_ORDER.map(status => (
                                        <div key={status} className="flex justify-between items-center bg-muted/50 p-2 rounded-md">
                                          <span className="text-muted-foreground">{status}</span>
                                          <span className="font-bold">{agent.stats?.statusCounts[status] || 0}</span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-muted-foreground text-sm px-4 py-2">This agent has no voters assigned.</p>
                                  )}
                                </AccordionContent>
                            </AccordionItem>
                            ))}
                        </Accordion>
                     ) : (
                        <p className="text-sm text-muted-foreground px-4 py-2">No agents assigned to this manager.</p>
                     )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
