'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, writeBatch, doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { UserPlus } from 'lucide-react';
import { Voter, Agent } from '@/lib/types';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';

const ITEMS_PER_PAGE = 20;

export default function BulkAssignPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedVoterIds, setSelectedVoterIds] = useState<Set<string>>(new Set());
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'agents')) : null, [firestore]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);
  
  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role !== 'admin' && role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    
    // Create a mutable copy to sort
    const dataToSort = [...voters];

    // Sort all voters by partNo (numeric) then serialNo (numeric)
    dataToSort.sort((a, b) => {
      const partNoA = parseInt(a.partNo, 10) || 0;
      const partNoB = parseInt(b.partNo, 10) || 0;
      if (partNoA !== partNoB) {
        return partNoA - partNoB;
      }
      const serialNoA = parseInt(a.serialNo, 10) || 0;
      const serialNoB = parseInt(b.serialNo, 10) || 0;
      return serialNoA - serialNoB;
    });

    if (!searchTerm.trim()) {
        return dataToSort;
    }
    
    // Then filter the sorted list
    const trimmedSearchTerm = searchTerm.toLowerCase().trim();
    return dataToSort.filter((voter) => {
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
  }, [voters, searchTerm, searchField]);

  const paginatedVoters = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredVoters.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredVoters, currentPage]);

  const totalPages = Math.ceil(filteredVoters.length / ITEMS_PER_PAGE);

  const handleSelectAll = (checked: boolean | 'indeterminate') => {
    if (checked === true) {
      const allPageIds = new Set(paginatedVoters.map(v => v.id));
      setSelectedVoterIds(prev => new Set([...prev, ...allPageIds]));
    } else {
      const pageIds = paginatedVoters.map(v => v.id);
      setSelectedVoterIds(prev => new Set([...prev].filter(id => !pageIds.includes(id))));
    }
  };
  
  const handleSelectVoter = (voterId: string, checked: boolean) => {
    setSelectedVoterIds(prev => {
      const newSet = new Set(prev);
      if (checked) {
        newSet.add(voterId);
      } else {
        newSet.delete(voterId);
      }
      return newSet;
    });
  };

  const handleAssign = async () => {
    if (selectedVoterIds.size === 0 || !selectedAgentId) {
      toast({
        variant: 'destructive',
        title: 'Assignment Failed',
        description: 'Please select at least one voter and an agent.',
      });
      return;
    }
    setIsProcessing(true);

    if (!firestore) return;
    const batch = writeBatch(firestore);
    selectedVoterIds.forEach(voterId => {
      const voterRef = doc(firestore, 'voters', voterId);
      batch.update(voterRef, { assignedAgentId: selectedAgentId });
    });

    try {
      await batch.commit();
      toast({
        title: 'Assignment Successful',
        description: `${selectedVoterIds.size} voters have been assigned.`,
      });
      setSelectedVoterIds(new Set());
      setSelectedAgentId('');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Assignment Error',
        description: error.message || 'An unexpected error occurred.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const isPageAllSelected = paginatedVoters.length > 0 && paginatedVoters.every(v => selectedVoterIds.has(v.id));
  const isPagePartiallySelected = paginatedVoters.some(v => selectedVoterIds.has(v.id)) && !isPageAllSelected;
  const selectAllState = isPageAllSelected ? true : (isPagePartiallySelected ? 'indeterminate' : false);

  if (isRoleLoading || agentProfile?.requiresPasswordChange || (role !== 'admin' && role !== 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <UserPlus className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Bulk Voter Assignment</CardTitle>
              <CardDescription>Search for voters, select them, and assign them to an agent in bulk.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className='flex flex-grow gap-2'>
              <Select value={searchField} onValueChange={(value) => {
                setSearchField(value as keyof Voter);
                setSearchTerm('');
              }}>
                  <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Search By" />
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
                className="flex-grow"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
            <div className='flex gap-2 w-full md:w-auto'>
              <Select onValueChange={setSelectedAgentId} value={selectedAgentId} disabled={agentsLoading}>
                <SelectTrigger className="w-full md:w-[250px]">
                  <SelectValue placeholder={agentsLoading ? "Loading agents..." : "Select an agent to assign"} />
                </SelectTrigger>
                <SelectContent>
                  {agents?.map(agent => (
                    <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleAssign} disabled={isProcessing || selectedVoterIds.size === 0 || !selectedAgentId}>
                {isProcessing ? 'Assigning...' : `Assign (${selectedVoterIds.size})`}
              </Button>
            </div>
          </div>

          {votersLoading ? <p>Loading voters...</p> : (
            <>
            <div className="border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Checkbox
                        checked={selectAllState}
                        onCheckedChange={handleSelectAll}
                        aria-label="Select all on this page"
                      />
                    </TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Part/Serial No.</TableHead>
                    <TableHead>Assigned To</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedVoters.map(voter => (
                    <TableRow key={voter.id} data-state={selectedVoterIds.has(voter.id) && "selected"}>
                      <TableCell>
                        <Checkbox
                          checked={selectedVoterIds.has(voter.id)}
                          onCheckedChange={(checked) => handleSelectVoter(voter.id, !!checked)}
                          aria-label={`Select ${voter.name}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{voter.name}</TableCell>
                      <TableCell>{voter.partNo} / {voter.serialNo}</TableCell>
                      <TableCell>{agents?.find(a => a.id === voter.assignedAgentId)?.name || 'Unassigned'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
             <div className="flex justify-between items-center gap-4 mt-4">
               <p className='text-sm text-muted-foreground'>{selectedVoterIds.size} voter(s) selected across all pages.</p>
                <div className="flex justify-center items-center gap-4">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  <span>
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
            </div>
            </>
          )}

        </CardContent>
      </Card>
    </div>
  );
}
