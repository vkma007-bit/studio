'use client';

import { useMemo, useEffect, useState } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, VoterStatus } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Phone, UserCheck, UserX } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function MyVotersPage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const [filterStatus, setFilterStatus] = useState<VoterStatus | 'All'>('All');

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', user.uid));
  }, [firestore, user]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const stats = useMemo(() => {
    if (!voters) {
      return { total: 0, contacted: 0, notContacted: 0, supportive: 0 };
    }
    return {
      total: voters.length,
      contacted: voters.filter(v => v.status === 'Contacted').length,
      notContacted: voters.filter(v => v.status === 'Not Contacted').length,
      supportive: voters.filter(v => v.status === 'Supportive').length,
    };
  }, [voters]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    if (filterStatus === 'All') return voters;
    return voters.filter(voter => voter.status === filterStatus);
  }, [voters, filterStatus]);


  if (isUserLoading || isRoleLoading || !user) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <h1 className="text-3xl md:text-4xl font-headline font-bold mb-8 text-foreground">
        My Dashboard
      </h1>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card
          onClick={() => setFilterStatus('All')}
          className={cn('cursor-pointer transition-all hover:bg-card/90', {
            'ring-2 ring-primary shadow-lg': filterStatus === 'All',
          })}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assigned</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{votersLoading ? '...' : stats.total}</div>
          </CardContent>
        </Card>
        <Card
          onClick={() => setFilterStatus('Supportive')}
          className={cn('cursor-pointer transition-all hover:bg-card/90', {
            'ring-2 ring-primary shadow-lg': filterStatus === 'Supportive',
          })}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Supportive</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{votersLoading ? '...' : stats.supportive}</div>
          </CardContent>
        </Card>
        <Card
          onClick={() => setFilterStatus('Contacted')}
          className={cn('cursor-pointer transition-all hover:bg-card/90', {
            'ring-2 ring-primary shadow-lg': filterStatus === 'Contacted',
          })}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contacted</CardTitle>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{votersLoading ? '...' : stats.contacted}</div>
          </CardContent>
        </Card>
        <Card
          onClick={() => setFilterStatus('Not Contacted')}
          className={cn('cursor-pointer transition-all hover:bg-card/90', {
            'ring-2 ring-primary shadow-lg': filterStatus === 'Not Contacted',
          })}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Not Contacted</CardTitle>
            <UserX className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{votersLoading ? '...' : stats.notContacted}</div>
          </CardContent>
        </Card>
      </div>

      <h2 className="text-2xl font-bold mb-4">
         {filterStatus === 'All' ? 'My Assigned Voters' : `${filterStatus} Voters`} ({filteredVoters?.length || 0})
      </h2>
      {votersLoading ? (
        <p>Loading your voters...</p>
      ) : filteredVoters && filteredVoters.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredVoters.map((voter) => (
            <VoterCard key={voter.id} voter={voter} variant="detailed" />
          ))}
        </div>
      ) : (
         <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
          <p className="text-lg font-medium text-foreground">
            {filterStatus === 'All' ? 'No Voters Assigned' : `No voters with status "${filterStatus}"`}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {filterStatus === 'All'
              ? 'You do not have any voters assigned to you yet.'
              : 'There are no voters matching this status in your list.'
            }
          </p>
        </div>
      )}
    </div>
  );
}
