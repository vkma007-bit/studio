'use client';
import { useMemo, useEffect, useState } from 'react';
import { useCollection, useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { VoterCard } from '@/components/voter-card';
import { notFound, useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, User } from 'lucide-react';
import { Agent, Voter } from '@/lib/types';
import { collection, doc, query, where } from 'firebase/firestore';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


export default function AgentPage() {
  const params = useParams();
  const agentId = params.agentId as string;
  const firestore = useFirestore();
  const { user, isUserLoading } = useAuthRole();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');

  useEffect(() => {
    if (isUserLoading) return;
    if (!user) {
      router.push('/login');
    }
  }, [isUserLoading, user, router]);

  const agentRef = useMemoFirebase(() => {
    if (!firestore || !agentId || !user) return null;
    return doc(firestore, 'agents', agentId);
  }, [firestore, agentId, user]);
  
  const { data: agent, isLoading: isAgentLoading } = useDoc<Agent>(agentRef);

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !agentId || !user) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', agentId));
  }, [firestore, agentId, user]);
  
  const { data: assignedVoters, isLoading: isVotersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user]);
  const { data: agents, isLoading: isAgentsLoading } = useCollection<Agent>(agentsQuery);

  const filteredVoters = useMemo(() => {
    if (!assignedVoters) return [];
    if (!searchTerm.trim()) return assignedVoters;
    
    const trimmedSearchTerm = searchTerm.toLowerCase().trim();
    return assignedVoters.filter((voter) => {
      if (searchField === 'address') {
        const address = voter.address?.toLowerCase() || '';
        const fullAddress = voter.fullAddress?.toLowerCase() || '';
        return address.includes(trimmedSearchTerm) || fullAddress.includes(trimmedSearchTerm);
      }
      
      const value = voter[searchField];
      if (value) {
        return String(value).toLowerCase().includes(trimmedSearchTerm);
      }
      return false;
    });
  }, [assignedVoters, searchTerm, searchField]);

  if (isAgentLoading || isVotersLoading || isUserLoading || !user || isAgentsLoading) {
    return <div className="container mx-auto p-4 md:p-8">Loading agent data...</div>
  }

  if (!agent) {
    notFound();
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="mb-8">
        <Button asChild variant="ghost" className="mb-4 -ml-4">
          <Link href="/directory">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Directory
          </Link>
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <User className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Voters assigned to</p>
            <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
              {agent.name}
            </h1>
          </div>
        </div>
      </div>

      <div className="flex justify-end items-center mb-4 gap-2">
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
      </div>

      {filteredVoters && filteredVoters.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredVoters.map((voter) => (
            <VoterCard key={voter.id} voter={voter} variant="detailed" agents={agents || []} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
          <p className="text-lg font-medium text-foreground">No Voters Assigned</p>
          <p className="mt-2 text-sm text-muted-foreground">
            This agent does not have any voters assigned to them yet.
          </p>
        </div>
      )}
    </div>
  );
}
