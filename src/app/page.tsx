'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Users, AlertCircle, Shuffle } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

const STATUS_ORDER: VoterStatus[] = [
    "New", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice", "Identified",
    "Supportive", "Not Supportive", "Coordination needed on the polling day", "Polling Completed"
];

export default function HomePage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user, role]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const managersQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'roles_manager'));
  }, [firestore, user, role]);
  const { data: managersData, isLoading: managersLoading } = useCollection(managersQuery);


  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (role && role !== 'admin') {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);
  
  const groupedAgentStats = useMemo(() => {
    if (!agents || !voters || !managersData) return [];

    const getStats = (voterList: Voter[]) => {
      const initialCounts = STATUS_ORDER.reduce((acc, status) => {
          acc[status] = 0;
          return acc;
      }, {} as Record<VoterStatus, number>);

      return voterList.reduce((acc, voter) => {
          if (voter.status) { // Ensure status exists
            acc[voter.status] = (acc[voter.status] || 0) + 1;
          }
          return acc;
      }, initialCounts);
    };
    
    const managerIds = new Set(managersData.map(m => m.id));
    const agentMap = new Map(agents.map(a => [a.id, a]));

    const groups: Map<string, {name: string, agents: Agent[]}> = new Map();
    
    // Initialize groups for each manager
    managerIds.forEach(managerId => {
        const manager = agentMap.get(managerId);
        if (manager) {
            groups.set(managerId, { name: `${manager.name} (Manager)`, agents: [] });
        }
    });
    // Group for unmanaged agents
    groups.set('unmanaged', { name: 'Unmanaged Agents', agents: [] });

    // Assign agents to groups
    agents.forEach(agent => {
        // if agent is a manager, they dont appear as a sub-agent
        if (managerIds.has(agent.id)) return;

        if (agent.managerId && managerIds.has(agent.managerId)) {
            groups.get(agent.managerId)?.agents.push(agent);
        } else {
            groups.get('unmanaged')?.agents.push(agent);
        }
    });

    // Convert map to array and calculate stats
    const result = Array.from(groups.entries()).map(([groupId, groupData]) => {
        return {
            id: groupId,
            name: groupData.name,
            agents: groupData.agents.map(agent => ({
                id: agent.id,
                name: agent.name,
                totalVoters: voters.filter(v => v.assignedAgentId === agent.id).length,
                statusCounts: getStats(voters.filter(v => v.assignedAgentId === agent.id)),
            })).sort((a, b) => a.name.localeCompare(b.name)) // Sort agents alphabetically
        };
    }).sort((a,b) => a.name.localeCompare(b.name)); // Sort managers alphabetically

    // Handle unassigned voters separately
    const unassignedVoters = voters.filter(v => !v.assignedAgentId);
    if (unassignedVoters.length > 0) {
        const unassignedStat = {
            id: 'unassigned-group',
            name: 'Unassigned Voters',
            agents: [{
                id: 'unassigned',
                name: 'Unassigned Voters',
                totalVoters: unassignedVoters.length,
                statusCounts: getStats(unassignedVoters),
            }]
        };
        result.push(unassignedStat);
    }
    
    return result.filter(g => g.agents.length > 0); // Only show groups that have agents

}, [agents, voters, managersData]);

  const duplicateVoters = useMemo(() => {
    if (!voters) return [];

    const votersByPart: { [partNo: string]: Voter[] } = {};

    // 1. Group voters by partNo
    voters.forEach(voter => {
      if (!votersByPart[voter.partNo]) {
        votersByPart[voter.partNo] = [];
      }
      votersByPart[voter.partNo].push(voter);
    });

    const duplicates: { partNo: string; epicId: string; voters: Voter[] }[] = [];

    // 2. For each part, find duplicate epicIds
    for (const partNo in votersByPart) {
      const partVoters = votersByPart[partNo];
      const votersByEpicIdInPart: { [epicId: string]: Voter[] } = {};

      partVoters.forEach(voter => {
        if (voter.epicId && voter.epicId.trim() !== '') {
          const cleanedEpicId = voter.epicId.trim().toLowerCase();
          if (!votersByEpicIdInPart[cleanedEpicId]) {
            votersByEpicIdInPart[cleanedEpicId] = [];
          }
          votersByEpicIdInPart[cleanedEpicId].push(voter);
        }
      });
      
      for (const epicId in votersByEpicIdInPart) {
        const group = votersByEpicIdInPart[epicId];
        if (group.length > 1) {
          duplicates.push({ partNo, epicId, voters: group });
        }
      }
    }

    return duplicates;
  }, [voters]);

  const agentMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  const crossIdentifiedVoters = useMemo(() => {
    if (!voters) return [];
    return voters.filter(voter => {
      // Must be identified by someone to be in this report
      if (!voter.identifiedByAgentId) {
        return false;
      }
      // If the voter is unassigned, but was identified, include them.
      if (!voter.assignedAgentId) {
        return true;
      }
      // If the voter is assigned, include them only if the identifier is different.
      return voter.assignedAgentId !== voter.identifiedByAgentId;
    });
  }, [voters]);


  if (isUserLoading || isRoleLoading || !user || role !== 'admin') {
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
      
      {duplicateVoters.length > 0 && (
        <Card className="mb-8 border-accent">
            <CardHeader>
              <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
                      <AlertCircle className="h-6 w-6 text-accent" />
                  </div>
                  <div>
                      <CardTitle>Duplicate Records Detected</CardTitle>
                      <CardDescription>
                      The following voters have duplicate entries within the same part, based on their Voter ID (EPIC). This is likely a data entry error and should be reviewed.
                      </CardDescription>
                  </div>
              </div>
            </CardHeader>
            <CardContent>
                <Accordion type="multiple" className="w-full space-y-2">
                    {duplicateVoters.map(({ partNo, epicId, voters }) => (
                        <AccordionItem value={`${partNo}-${epicId}`} key={`${partNo}-${epicId}`} className="border rounded-lg px-4 bg-card-foreground/5">
                            <AccordionTrigger>
                                <div className="flex justify-between items-center w-full pr-4">
                                    <div className='text-left'>
                                        <p className="font-medium">{voters[0].name}</p>
                                        <p className="text-sm font-mono text-muted-foreground">Voter ID: {epicId}</p>
                                        <p className="text-sm text-muted-foreground">in Part No: {partNo}</p>
                                    </div>
                                    <Badge variant="destructive">{voters.length} Records</Badge>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                               <div className="space-y-2 pt-2">
                                 {voters.map(voter => (
                                     <div key={voter.id} className="flex justify-between items-center p-2 rounded-md border text-sm">
                                         <div>
                                             <p><span className="font-semibold">Serial No:</span> {voter.serialNo}</p>
                                             <p><span className="font-semibold">Age:</span> {voter.age}, <span className="font-semibold">Gender:</span> {voter.gender}</p>
                                         </div>
                                         <p className="text-muted-foreground truncate max-w-xs">{voter.address}</p>
                                     </div>
                                 ))}
                               </div>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </CardContent>
        </Card>
      )}

      {crossIdentifiedVoters.length > 0 && (
        <Card className="mb-8 border-blue-400">
            <CardHeader>
              <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/50">
                      <Shuffle className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                      <CardTitle>Cross-Identification Report</CardTitle>
                      <CardDescription>
                      Voters identified by an agent different from their assigned agent.
                      </CardDescription>
                  </div>
              </div>
            </CardHeader>
            <CardContent>
                <Accordion type="multiple" className="w-full space-y-2">
                    {crossIdentifiedVoters.map((voter) => (
                        <AccordionItem value={voter.id} key={voter.id} className="border rounded-lg px-4 bg-card-foreground/5">
                            <AccordionTrigger>
                                <div className="flex justify-between items-center w-full pr-4">
                                    <div className='text-left'>
                                        <p className="font-medium">{voter.name}</p>
                                        <p className="text-sm font-mono text-muted-foreground">{voter.epicId}</p>
                                    </div>
                                    <Badge variant="outline">Review Needed</Badge>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                               <div className="space-y-2 pt-2 text-sm">
                                 <div className="flex justify-between items-center p-2 rounded-md border bg-background">
                                     <p className="text-muted-foreground">Assigned To:</p>
                                     <p className="font-semibold">{voter.assignedAgentId ? (agentMap.get(voter.assignedAgentId) || 'Unknown Agent') : 'Unassigned'}</p>
                                 </div>
                                 <div className="flex justify-between items-center p-2 rounded-md border bg-background">
                                     <p className="text-muted-foreground">Identified By:</p>
                                     <p className="font-semibold">{voter.identifiedByAgentId ? (agentMap.get(voter.identifiedByAgentId) || 'Unknown Agent') : 'N/A'}</p>
                                 </div>
                               </div>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </CardContent>
        </Card>
      )}

      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
                <CardTitle>Agent Assignments & Status</CardTitle>
                <CardDescription>
                    Click 'View Voters' to see an agent's specific list of assigned voters.
                </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {agentsLoading || votersLoading || managersLoading ? <p>Loading agent stats...</p> : (
            <div className="space-y-4">
              {groupedAgentStats.map(group => (
                <div key={group.id}>
                    <h3 className="text-lg font-semibold mb-2 px-2">{group.name}</h3>
                    <Accordion type="single" collapsible className="w-full border rounded-md">
                        {group.agents.map(stat => (
                        <AccordionItem value={stat.id} key={stat.id}>
                            <AccordionTrigger>
                            <div className="flex justify-between items-center w-full pr-4">
                                <span className="font-medium">{stat.name}</span>
                                <div className='flex items-center gap-4'>
                                {stat.id !== 'unassigned' && (
                                    <Button asChild variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                                        <Link href={`/agents/${stat.id}`}>View Voters</Link>
                                    </Button>
                                )}
                                <Badge variant={'secondary'}>
                                    {stat.totalVoters} Voters
                                </Badge>
                                </div>
                            </div>
                            </AccordionTrigger>
                            <AccordionContent>
                            {stat.totalVoters > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 text-sm p-2">
                                {STATUS_ORDER.map(status => (
                                    <div key={status} className="flex justify-between items-center bg-muted/50 p-2 rounded-md">
                                    <span className="text-muted-foreground">{status}</span>
                                    <span className="font-bold">{stat.statusCounts[status] || 0}</span>
                                    </div>
                                ))}
                                </div>
                            ) : (
                                <p className="text-muted-foreground text-sm px-4 py-2">No voters to show.</p>
                            )}
                            </AccordionContent>
                        </AccordionItem>
                        ))}
                    </Accordion>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
