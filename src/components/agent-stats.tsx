'use client';

import { useMemo } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { Voter, VoterStatus } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { Skeleton } from './ui/skeleton';

const STATUS_ORDER: VoterStatus[] = [
    "New", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice", "Identified",
    "Supportive", "Not Supportive", "Coordination needed on the polling day", "Polling Completed"
];

export function AgentStats({ agentId }: { agentId: string }) {
  const firestore = useFirestore();

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !agentId) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', agentId));
  }, [firestore, agentId]);

  const { data: voters, isLoading } = useCollection<Voter>(votersQuery);

  const stats = useMemo(() => {
    if (!voters) return null;

    const initialCounts = STATUS_ORDER.reduce((acc, status) => {
        acc[status] = 0;
        return acc;
    }, {} as Record<VoterStatus, number>);

    return voters.reduce((acc, voter) => {
        if (voter.status) {
          acc[voter.status] = (acc[voter.status] || 0) + 1;
        }
        return acc;
    }, initialCounts);
  }, [voters]);

  if (isLoading) {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 p-2">
            {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-10 rounded-md" />
            ))}
        </div>
    );
  }

  if (!stats || !voters || voters.length === 0) {
      return <p className="text-muted-foreground text-sm px-4 py-2">This agent has no voters assigned.</p>;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 text-sm p-2">
      {STATUS_ORDER.map(status => (
        <div key={status} className="flex justify-between items-center bg-muted/50 p-2 rounded-md">
          <span className="text-muted-foreground">{status}</span>
          <span className="font-bold">{stats[status] || 0}</span>
        </div>
      ))}
    </div>
  );
}
