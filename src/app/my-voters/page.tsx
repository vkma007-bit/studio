'use client';

import { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';

export default function MyVotersPage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (role === 'admin') {
      router.push('/'); 
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', user.uid));
  }, [firestore, user]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  if (isUserLoading || isRoleLoading || !user || role === 'admin') {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <h1 className="text-3xl md:text-4xl font-headline font-bold mb-8 text-foreground">
        My Assigned Voters
      </h1>
      
      {votersLoading ? (
        <p>Loading your voters...</p>
      ) : voters && voters.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {voters.map((voter) => (
            <VoterCard key={voter.id} voter={voter} variant="detailed" />
          ))}
        </div>
      ) : (
         <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
          <p className="text-lg font-medium text-foreground">No Voters Assigned</p>
          <p className="mt-2 text-sm text-muted-foreground">
            You do not have any voters assigned to you yet.
          </p>
        </div>
      )}
    </div>
  );
}
