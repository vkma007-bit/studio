'use client';
import React, { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Agent } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Users } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { AgentVotersDialog } from '@/components/agent-voters-dialog';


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
    if (!agents || !managersData) return [];
    
    const managerIds = new Set(managersData.map(m => m.id));
    const agentMap = new Map(agents.map(a => [a.id, a]));

    const groups: Map<string, {name: string, agents: Agent[]}> = new Map();
    
    managerIds.forEach(managerId => {
        const manager = agentMap.get(managerId);
        if (manager) {
            groups.set(managerId, { name: `${manager.name} (Manager)`, agents: [] });
        }
    });
    groups.set('unmanaged', { name: 'Unmanaged Agents', agents: [] });

    agents.forEach(agent => {
        if (managerIds.has(agent.id)) return;

        if (agent.managerId && managerIds.has(agent.managerId)) {
            groups.get(agent.managerId)?.agents.push(agent);
        } else {
            groups.get('unmanaged')?.agents.push(agent);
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

}, [agents, managersData]);

  if (isUserLoading || isRoleLoading || agentsLoading || managersLoading || !user || agentProfile?.requiresPasswordChange || (role !== 'admin' && role !== 'superadmin')) {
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
          {agentsLoading || managersLoading ? <p>Loading agent stats...</p> : (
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
                                        <span className="font-medium">{agent.name}</span>
                                        <div className='flex items-center gap-2'>
                                            <AgentVotersDialog agentId={agent.id} agentName={agent.name} />
                                        </div>
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent>
                                    <p className="text-muted-foreground text-sm px-4 py-2">
                                      Click 'View Voters' to see assigned voters and their current status breakdown.
                                    </p>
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
