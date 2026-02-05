'use client';
import { useMemo, useState } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { Voter, Agent } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { VoterCard } from '@/components/voter-card';
import { ScrollArea } from './ui/scroll-area';
import { AgentStats } from './agent-stats';

interface AgentVotersDialogProps {
  agentId: string;
  agentName: string;
}

export function AgentVotersDialog({ agentId, agentName }: AgentVotersDialogProps) {
  const [open, setOpen] = useState(false);
  const firestore = useFirestore();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');

  // Only fetch when the dialog is open for performance.
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !agentId || !open) return null;
    return query(collection(firestore, 'voters'), where('assignedAgentId', '==', agentId));
  }, [firestore, agentId, open]);
  
  const { data: assignedVoters, isLoading: isVotersLoading } = useCollection<Voter>(votersQuery);

  // We need all agents to pass to VoterCard for potential re-assignment.
  const allAgentsQuery = useMemoFirebase(() => {
    if (!firestore || !open) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, open]);
  const { data: allAgents, isLoading: isAgentsLoading } = useCollection<Agent>(allAgentsQuery);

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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>View Voters</Button>
      </DialogTrigger>
      <DialogContent className="max-w-7xl h-[90vh] flex flex-col">
        <div className="flex-shrink-0">
            <DialogHeader>
              <DialogTitle>Voters assigned to {agentName}</DialogTitle>
              <DialogDescription>
                {filteredVoters ? `${filteredVoters.length} voters found.` : 'Loading voters...'}
              </DialogDescription>
            </DialogHeader>
            <div className="border-b pb-4 pt-4">
                <div className="flex justify-end items-center gap-2 mb-4 px-1">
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
                <h3 className="text-base font-semibold mb-2 px-2 text-muted-foreground">Status Breakdown</h3>
                <AgentStats agentId={agentId} />
            </div>
        </div>
        <ScrollArea className="flex-1 mt-4">
          <div className="pr-6">
            {(isVotersLoading || isAgentsLoading) && open ? (
              <p>Loading voters...</p>
            ) : filteredVoters && filteredVoters.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredVoters.map((voter) => (
                  <VoterCard key={voter.id} voter={voter} variant="detailed" agents={allAgents || []} />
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
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}