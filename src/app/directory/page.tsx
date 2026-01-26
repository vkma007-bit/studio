'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent } from '@/lib/types';
import { collection, query, orderBy } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppSettings } from '@/hooks/use-app-settings';
import { useToast } from '@/hooks/use-toast';

const ITEMS_PER_PAGE = 12;

export default function DirectoryPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const { settings, isLoadingSettings } = useAppSettings();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');
  const [currentPage, setCurrentPage] = useState(1);
  
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'voters'), orderBy('partNo'));
  }, [firestore, user]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user]);

  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  useEffect(() => {
    if (isUserLoading || isLoadingSettings || isRoleLoading) return;

    if (!user) {
      router.push('/login');
      return;
    }
    
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
      return;
    }

    if (role === 'agent' && !settings.isVoterDirectoryEnabledForAgents) {
      toast({
        variant: 'destructive',
        title: 'Access Denied',
        description: 'The voter directory is not available for your role.',
      });
      router.push('/my-voters');
    }
}, [isUserLoading, isLoadingSettings, isRoleLoading, user, role, agentProfile, settings, router, toast]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    if (!searchTerm.trim()) {
        return voters;
    }
    return voters.filter((voter) => {
        const valueToSearch = voter[searchField];
        if (valueToSearch) {
            return String(valueToSearch).toLowerCase().includes(searchTerm.toLowerCase().trim());
        }
        return false;
    });
  }, [voters, searchTerm, searchField]);

  const paginatedVoters = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredVoters.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredVoters, currentPage]);

  const totalPages = Math.ceil(filteredVoters.length / ITEMS_PER_PAGE);

  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  if (isUserLoading || isLoadingSettings || isRoleLoading || !user || agentProfile?.requiresPasswordChange || (role === 'agent' && !settings.isVoterDirectoryEnabledForAgents)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex justify-between items-center mb-4 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Voter Directory ({filteredVoters.length})
        </h1>
        <div className='flex gap-2 items-center'>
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
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
            {(role === 'admin' || role === 'manager' || role === 'superadmin') && agents && (
              <AddVoterDialog agents={agents} currentUserRole={role} />
            )}
        </div>
      </div>

      {votersLoading || agentsLoading ? (
        <p>Loading voters...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {paginatedVoters.map((voter) => (
              <VoterCard 
                key={voter.id} 
                voter={voter} 
                variant="basic"
                agentName={voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId) : undefined}
                agents={agents || []}
              />
            ))}
          </div>
          <div className="flex justify-center items-center gap-4 mt-8">
            <Button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <Button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
