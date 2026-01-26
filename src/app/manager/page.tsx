'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { Users, FileDiff } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

const STATUS_ORDER: VoterStatus[] = [
    "New", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice", "Identified",
    "Supportive", "Not Supportive", "Coordination needed on the polling day", "Polling Completed"
];

export default function ManagerDashboardPage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (role && role !== 'manager') {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);
  
  // 1. Get agents managed by the current user
  const myAgentsQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'manager') return null;
    return query(collection(firestore, 'agents'), where('managerId', '==', user.uid));
  }, [firestore, user, role]);
  const { data: myAgents, isLoading: agentsLoading } = useCollection<Agent>(myAgentsQuery);

  const myAgentIds = useMemo(() => myAgents?.map(a => a.id) || [], [myAgents]);

  // 2. Get all voters assigned to those agents (for top report)
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || myAgentIds.length === 0) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', 'in', myAgentIds));
  }, [firestore, myAgentIds]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  // 3. Get all agents to map IDs to names for the new report
  const allAgentsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore]);
  const { data: allAgents, isLoading: allAgentsLoading } = useCollection<Agent>(allAgentsQuery);

  const agentsMap = useMemo(() => {
    if (!allAgents) return new Map<string, string>();
    return new Map(allAgents.map(a => [a.id, a.name]));
  }, [allAgents]);

  // 4. Get all voters identified by my agents (for new report)
  const identifiedVotersQuery = useMemoFirebase(() => {
    if (!firestore || myAgentIds.length === 0) return null;
    return query(collection(firestore, 'voters'), where('identifiedByAgentId', 'in', myAgentIds));
  }, [firestore, myAgentIds]);
  const { data: identifiedVoters, isLoading: identifiedVotersLoading } = useCollection<Voter>(identifiedVotersQuery);

  const agentStats = useMemo(() => {
    if (!myAgents || !voters) return [];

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

    return myAgents.map(agent => ({
        id: agent.id,
        name: agent.name,
        totalVoters: voters.filter(v => v.assignedAgentId === agent.id).length,
        statusCounts: getStats(voters.filter(v => v.assignedAgentId === agent.id)),
    }));
  }, [myAgents, voters]);

  const crossIdentifiedVoters = useMemo(() => {
    if (!identifiedVoters) return [];
    return identifiedVoters.filter(voter => voter.assignedAgentId !== voter.identifiedByAgentId);
  }, [identifiedVoters]);

  if (isUserLoading || isRoleLoading || agentsLoading || votersLoading || identifiedVotersLoading || allAgentsLoading || role !== 'manager') {
    return <div className="flex items-center justify-center h-screen">Loading Manager Dashboard...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-8">
       <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Manager Dashboard
        </h1>
        <p className="text-muted-foreground">Oversee your team's progress.</p>
      </div>
      
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
                <CardTitle>My Team's Assignments & Status</CardTitle>
                <CardDescription>
                    Review the performance and voter status for each of your assigned agents.
                </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!myAgents || myAgents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-lg font-medium">No Agents Assigned</p>
              <p className="text-muted-foreground">You do not have any agents assigned to you. Please contact an administrator.</p>
            </div>
          ) : (
            <Accordion type="single" collapsible className="w-full">
              {agentStats.map(stat => (
                <AccordionItem value={stat.id} key={stat.id}>
                  <AccordionTrigger>
                    <div className="flex justify-between items-center w-full pr-4">
                      <span className="font-medium">{stat.name}</span>
                      <div className='flex items-center gap-4'>
                        <Button asChild variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                          <Link href={`/agents/${stat.id}`}>View Agent's Voters</Link>
                        </Button>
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
                      <p className="text-muted-foreground text-sm px-4 py-2">This agent has no voters assigned.</p>
                    )}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </CardContent>
      </Card>

      <Card className="border-blue-400">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10">
              <FileDiff className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <CardTitle>Cross-Identification Report</CardTitle>
              <CardDescription>
                Voters identified by your agents who are assigned to someone else (or unassigned).
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {crossIdentifiedVoters.length > 0 ? (
            <Accordion type="multiple" className="w-full space-y-2">
              {crossIdentifiedVoters.map((voter) => (
                <AccordionItem value={voter.id} key={voter.id} className="border rounded-lg px-4 bg-card-foreground/5">
                  <AccordionTrigger>
                    <div className="flex justify-between items-center w-full pr-4">
                      <div className='text-left'>
                        <p className="font-medium">{voter.name}</p>
                        <p className="text-sm font-mono text-muted-foreground">Voter ID: {voter.epicId}</p>
                      </div>
                      <Badge variant="secondary">Assigned to: {agentsMap.get(voter.assignedAgentId || '') || 'Unassigned'}</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="flex justify-between items-center p-2 rounded-md border text-sm">
                        <div>
                          <p><span className="font-semibold">Part No:</span> {voter.partNo}</p>
                          <p><span className="font-semibold">Serial No:</span> {voter.serialNo}</p>
                        </div>
                        <div className='text-right'>
                            <p className="font-semibold text-blue-600">Identified by: {agentsMap.get(voter.identifiedByAgentId || '')}</p>
                        </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <div className="text-center py-12">
              <p className="text-lg font-medium">No Cross-Identifications Found</p>
              <p className="text-muted-foreground">Your team has not identified any voters assigned to other agents.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
