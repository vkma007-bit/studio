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
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';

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

  const managersQuery = useMemoFirebase(() => {
    if (!firestore || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'roles_manager'));
  }, [firestore, role]);
  const { data: managersData, isLoading: managersLoading } = useCollection(managersQuery);

  const { reportData, totalCount } = useMemo(() => {
    if (!voters || !agents || !managersData) return { reportData: [], totalCount: 0 };
    
    const crossIdentifiedVoters = voters.filter(voter => 
        voter.identifiedByAgentId && 
        voter.assignedAgentId !== voter.identifiedByAgentId
    );

    if (crossIdentifiedVoters.length === 0) return { reportData: [], totalCount: 0 };
    
    const agentsMap = new Map(agents.map(agent => [agent.id, agent]));
    const managerIds = new Set(managersData.map(m => m.id));

    const votersByIdentifyingAgent = new Map<string, Voter[]>();
    for (const voter of crossIdentifiedVoters) {
      if (voter.identifiedByAgentId) {
        if (!votersByIdentifyingAgent.has(voter.identifiedByAgentId)) {
          votersByIdentifyingAgent.set(voter.identifiedByAgentId, []);
        }
        votersByIdentifyingAgent.get(voter.identifiedByAgentId)!.push(voter);
      }
    }

    const reportByManager = new Map<string, { managerName: string, identifyingAgents: { agentId: string; agentName: string; voters: Voter[]; }[] }>();

    managerIds.forEach(managerId => {
      const manager = agentsMap.get(managerId);
      if (manager) {
        reportByManager.set(managerId, { managerName: `${manager.name} (Manager)`, identifyingAgents: [] });
      }
    });
    reportByManager.set('unmanaged', { managerName: 'Unmanaged Agents', identifyingAgents: [] });

    for (const [agentId, identifiedVoters] of votersByIdentifyingAgent.entries()) {
      const agent = agentsMap.get(agentId);
      if (!agent) continue;

      const managerId = agent.managerId && managerIds.has(agent.managerId) ? agent.managerId : 'unmanaged';
      
      const managerGroup = reportByManager.get(managerId);
      if (managerGroup) {
          managerGroup.identifyingAgents.push({
            agentId,
            agentName: agent.name,
            voters: identifiedVoters,
          });
      }
    }

    const finalReportData = Array.from(reportByManager.entries())
      .map(([managerId, data]) => ({ managerId, ...data }))
      .filter(group => group.identifyingAgents.length > 0)
      .sort((a, b) => a.managerName.localeCompare(b.managerName));

    return { reportData: finalReportData, totalCount: crossIdentifiedVoters.length };

  }, [voters, agents, managersData]);
  
  const agentsNameMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  if (isRoleLoading || votersLoading || agentsLoading || managersLoading || agentProfile?.requiresPasswordChange || !role || !allowedRoles.includes(role)) {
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
              <CardTitle>Cross-Identifications Report ({totalCount})</CardTitle>
              <CardDescription>
                Voters identified by one agent but assigned to another (or unassigned). Review and reassign if necessary.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {reportData.length > 0 ? (
            <Accordion type="multiple" className="w-full space-y-4">
              {reportData.map(managerGroup => (
                <AccordionItem value={managerGroup.managerId} key={managerGroup.managerId} className="border rounded-lg bg-card-foreground/5">
                  <AccordionTrigger className="px-4 hover:no-underline">
                    <h3 className="text-lg font-semibold">{managerGroup.managerName}</h3>
                  </AccordionTrigger>
                  <AccordionContent className="p-2">
                    <Accordion type="multiple" className="w-full space-y-2">
                      {managerGroup.identifyingAgents.map(agentGroup => (
                        <AccordionItem value={agentGroup.agentId} key={agentGroup.agentId} className="border rounded-md px-4 bg-background">
                          <AccordionTrigger>
                            <div className="flex justify-between items-center w-full pr-4">
                                <span className="font-medium">{agentGroup.agentName}</span>
                                <Badge variant="secondary">{agentGroup.voters.length} Voters</Badge>
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="pt-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {agentGroup.voters.map(voter => (
                                  <VoterCard
                                    key={voter.id}
                                    voter={voter}
                                    variant="basic"
                                    agents={agents || []}
                                    agentName={agentsNameMap.get(voter.assignedAgentId || '') || 'Unassigned'}
                                  />
                                ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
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
