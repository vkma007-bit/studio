'use client';

import { useMemo, useEffect, useState } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Agent, Voter, VoterStatus } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, UserCheck, UserX, UserPlus, CheckCircle, PhoneOff, UserSearch, PhoneOutgoing, Info, UserMinus, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type FilterType = VoterStatus | 'All' | 'Contacted' | 'Needs Info';

export default function MyVotersPage() {
  const { user, role, agentProfile, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const [filterStatus, setFilterStatus] = useState<FilterType>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', user.uid));
  }, [firestore, user]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);
  
  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user]);

  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const stats = useMemo(() => {
    if (!voters) {
      return { total: 0, supportive: 0, notSupportive: 0, 'new': 0, pollingCompleted: 0, identified: 0, notContacted: 0, contacted: 0, needsInfo: 0, absentVote: 0, readyForVote: 0 };
    }
    const contactedOnce = voters.filter(v => v.status === 'Contacted Once').length;
    const contactedTwice = voters.filter(v => v.status === 'Contacted Twice').length;
    const contactedThrice = voters.filter(v => v.status === 'Contacted Thrice').length;
    
    return {
      total: voters.length,
      supportive: voters.filter(v => v.status === 'Supportive').length,
      notSupportive: voters.filter(v => v.status === 'Not Supportive').length,
      'new': voters.filter(v => v.status === 'New').length,
      pollingCompleted: voters.filter(v => v.status === 'Polling Completed').length,
      identified: voters.filter(v => v.status === 'Identified').length,
      notContacted: voters.filter(v => v.status === 'Not Contacted').length,
      contacted: contactedOnce + contactedTwice + contactedThrice,
      needsInfo: voters.filter(v => v.status === 'Identified' && (!v.phone?.trim() || !v.fullAddress?.trim())).length,
      absentVote: voters.filter(v => v.status === 'Absent Vote').length,
      readyForVote: voters.filter(v => v.status === 'Ready for Vote').length,
    };
  }, [voters]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];

    let statusFiltered = voters;
    if (filterStatus !== 'All') {
        if (filterStatus === 'Contacted') {
            statusFiltered = voters.filter(voter => 
                voter.status === 'Contacted Once' || 
                voter.status === 'Contacted Twice' || 
                voter.status === 'Contacted Thrice'
            );
        } else if (filterStatus === 'Needs Info') {
            statusFiltered = voters.filter(voter => 
                voter.status === 'Identified' && (!voter.phone?.trim() || !voter.fullAddress?.trim())
            );
        } else {
            statusFiltered = voters.filter(voter => voter.status === filterStatus);
        }
    }

    if (!searchTerm.trim()) {
        return statusFiltered;
    }

    const trimmedSearchTerm = searchTerm.toLowerCase().trim();
    return statusFiltered.filter((voter) => {
      if (searchField === 'address') {
        const address = voter.address?.toLowerCase() || '';
        const fullAddress = voter.fullAddress?.toLowerCase() || '';
        return address.includes(trimmedSearchTerm) || fullAddress.includes(trimmedSearchTerm);
      }

      const valueToSearch = voter[searchField];
      if (valueToSearch) {
        return String(valueToSearch).toLowerCase().includes(trimmedSearchTerm);
      }
      return false;
    });
  }, [voters, filterStatus, searchTerm, searchField]);


  if (isUserLoading || isRoleLoading || !user || agentProfile?.requiresPasswordChange) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  const statCards: {title: string; status: FilterType, count: number, Icon: React.ElementType}[] = [
    { title: 'Total Assigned', status: 'All', count: stats.total, Icon: Users },
    { title: 'New', status: 'New', count: stats.new, Icon: UserPlus },
    { title: 'Not Contacted', status: 'Not Contacted', count: stats.notContacted, Icon: PhoneOff },
    { title: 'Contacted', status: 'Contacted', count: stats.contacted, Icon: PhoneOutgoing },
    { title: 'Identified', status: 'Identified', count: stats.identified, Icon: UserSearch },
    { title: 'Needs Info', status: 'Needs Info', count: stats.needsInfo, Icon: Info },
    { title: 'Supportive', status: 'Supportive', count: stats.supportive, Icon: UserCheck },
    { title: 'Not Supportive', status: 'Not Supportive', count: stats.notSupportive, Icon: UserX },
    { title: 'Absent Vote', status: 'Absent Vote', count: stats.absentVote, Icon: UserMinus },
    { title: 'Ready for Vote', status: 'Ready for Vote', count: stats.readyForVote, Icon: CheckCheck },
    { title: 'Polling Done', status: 'Polling Completed', count: stats.pollingCompleted, Icon: CheckCircle },
  ];

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          My Dashboard
        </h1>
        <div className="flex items-center gap-2">
            <Select value={searchField} onValueChange={(value) => {
                setSearchField(value as keyof Voter);
                setSearchTerm('');
            }}>
                <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Search by" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="partNo">Part No.</SelectItem>
                    <SelectItem value="serialNo">Serial No.</SelectItem>
                    <SelectItem value="epicId">Voter ID</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="address">Address</SelectItem>
                </SelectContent>
            </Select>
            <Input
              placeholder={`Search by ${searchField}...`}
              className="max-w-xs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {agents && role && <AddVoterDialog agents={agents} currentUserRole={role} />}
        </div>
      </div>
      
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 mb-8">
        {statCards.map(({title, status, count, Icon}) => (
          <Card
            key={title}
            onClick={() => setFilterStatus(status)}
            className={cn('cursor-pointer transition-all hover:bg-card/90', {
              'ring-2 ring-primary shadow-lg': filterStatus === status,
            })}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{title}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{votersLoading ? '...' : count}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="text-2xl font-bold mb-4">
         {filterStatus === 'All' ? 'My Assigned Voters' : `${filterStatus} Voters`} ({filteredVoters?.length || 0})
      </h2>
      {votersLoading ? (
        <p>Loading your voters...</p>
      ) : filteredVoters && filteredVoters.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredVoters.map((voter) => (
            <VoterCard key={voter.id} voter={voter} variant="detailed" agents={agents || []} />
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
