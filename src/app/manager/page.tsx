'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Agent, Voter, VoterStatus } from '@/lib/types';
import { collection, query, where, doc, updateDoc } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRouter } from 'next/navigation';
import { Users, FileDiff, KeyRound } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useAppSettings } from '@/hooks/use-app-settings';
import { AgentVotersDialog } from '@/components/agent-voters-dialog';
import { ImagePreviewDialog } from '@/components/image-preview-dialog';
import { VoterCard } from '@/components/voter-card';


const STATUS_ORDER: VoterStatus[] = [
    "New", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice", "Identified",
    "Supportive", "Not Supportive", "Coordination needed on the polling day", "Polling Completed"
];

export default function ManagerDashboardPage() {
  const { user, role, agentProfile, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const { settings, isLoadingSettings } = useAppSettings();

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role && role !== 'manager') {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);
  
  const myAgentsQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'manager') return null;
    return query(collection(firestore, 'agents'), where('managerId', '==', user.uid));
  }, [firestore, user, role]);
  const { data: myAgents, isLoading: agentsLoading } = useCollection<Agent>(myAgentsQuery);

  const myAgentIds = useMemo(() => myAgents?.map(a => a.id) || [], [myAgents]);

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || myAgentIds.length === 0) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', 'in', myAgentIds));
  }, [firestore, myAgentIds]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const allAgentsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore]);
  const { data: allAgents, isLoading: allAgentsLoading } = useCollection<Agent>(allAgentsQuery);

  const agentsMap = useMemo(() => {
    if (!allAgents) return new Map<string, string>();
    return new Map(allAgents.map(a => [a.id, a.name]));
  }, [allAgents]);

  const identifiedVotersQuery = useMemoFirebase(() => {
    if (!firestore || myAgentIds.length === 0) return null;
    return query(collection(firestore, 'voters'), where('identifiedByAgentId', 'in', myAgentIds));
  }, [firestore, myAgentIds]);
  const { data: identifiedVoters, isLoading: identifiedVotersLoading } = useCollection<Voter>(identifiedVotersQuery);

  const handleUnlockDevice = async (agentToUnlock: Agent) => {
    if (!firestore) return;
    const agentRef = doc(firestore, 'agents', agentToUnlock.id);
    try {
        await updateDoc(agentRef, {
            deviceId: null,
            deviceLockActive: false,
        });
        toast({
            title: 'Device Unlocked',
            description: `${agentToUnlock.name} can now log in from a new device.`,
        });
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Unlock Failed',
            description: error.message || 'Could not unlock device.',
        });
    }
  };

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
        ...agent,
        totalVoters: voters.filter(v => v.assignedAgentId === agent.id).length,
        statusCounts: getStats(voters.filter(v => v.assignedAgentId === agent.id)),
    }));
  }, [myAgents, voters]);

  const crossIdentifiedVoters = useMemo(() => {
    if (!identifiedVoters) return [];
    return identifiedVoters.filter(voter => voter.assignedAgentId !== voter.identifiedByAgentId);
  }, [identifiedVoters]);

  if (isUserLoading || isRoleLoading || agentsLoading || votersLoading || identifiedVotersLoading || allAgentsLoading || isLoadingSettings || agentProfile?.requiresPasswordChange || role !== 'manager') {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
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
                      <span className="font-medium flex items-center gap-3">
                        <ImagePreviewDialog imageUrl={stat.photoUrl} altText={stat.name}>
                          <Avatar className={`h-8 w-8 ${stat.photoUrl ? 'cursor-pointer' : ''}`}>
                            {stat.photoUrl ? (
                                <AvatarImage src={stat.photoUrl} alt={stat.name} />
                            ) : (
                                <AvatarFallback>{stat.name.charAt(0)}</AvatarFallback>
                            )}
                          </Avatar>
                        </ImagePreviewDialog>
                        {stat.name}
                      </span>
                      <div className='flex items-center gap-2'>
                        <AgentVotersDialog agentId={stat.id} agentName={stat.name} />
                        {stat.deviceLockActive && settings.isDeviceLockEnabled && (
                          <AlertDialog>
                              <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()} className="text-amber-600 hover:text-amber-700" title="Unlock Device">
                                      <KeyRound className="mr-2 h-4 w-4" /> Unlock Device
                                  </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                  <AlertDialogHeader>
                                      <AlertDialogTitle>Unlock Device for {stat.name}?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                          This will allow the user to log in from a new device, which will become their new locked device. Are you sure?
                                      </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                      <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
                                      <AlertDialogAction onClick={(e) => { e.stopPropagation(); handleUnlockDevice(stat); }}>Yes, Unlock</AlertDialogAction>
                                  </AlertDialogFooter>
                              </AlertDialogContent>
                          </AlertDialog>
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
                      <div className="flex items-center gap-4">
                        <Badge variant="secondary">Assigned to: {agentsMap.get(voter.assignedAgentId || '') || 'Unassigned'}</Badge>
                         <p className="text-sm font-medium text-blue-600">Identified by: {agentsMap.get(voter.identifiedByAgentId || '')}</p>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-2">
                        <VoterCard 
                            voter={voter} 
                            variant="basic" 
                            agents={allAgents || []} 
                            agentName={agentsMap.get(voter.assignedAgentId || '') || 'Unassigned'} 
                        />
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
