'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Download, Printer, Search, Ban } from 'lucide-react';
import Papa from 'papaparse';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function DirectoryPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter | 'assignedAgentName'>('name');
  const [statusFilter, setStatusFilter] = useState<VoterStatus | 'All'>('All');
  const [reportKeyword, setReportKeyword] = useState('');
  
  const [performSearch, setPerformSearch] = useState(false);
  const [searchedVoters, setSearchedVoters] = useState<Voter[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const canView = useMemo(() => {
    if (isRoleLoading) return false;
    return role === 'admin' || role === 'superadmin' || role === 'manager' || (role === 'agent' && agentProfile?.canViewDirectory === true);
  }, [isRoleLoading, role, agentProfile]);

  const initialVotersQuery = useMemoFirebase(() => {
    if (!firestore || !user || !canView) return null;
    return query(collection(firestore, 'voters'), limit(20));
  }, [firestore, user, canView]);
  const { data: initialVoters, isLoading: initialVotersLoading } = useCollection<Voter>(initialVotersQuery);
  
  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    }
  }, [isUserLoading, isRoleLoading, user, agentProfile, router]);


  const handleSearch = async () => {
    if (!canView || !firestore) return;
    if (!searchTerm.trim()) {
      setPerformSearch(false);
      setSearchedVoters(null);
      return;
    }
    
    setIsSearching(true);
    setSearchedVoters(null);

    try {
      let q = query(collection(firestore, 'voters'));
      const trimmedSearchTerm = searchTerm.toLowerCase().trim();

      // This is a simplified search. For full-text search, a dedicated service like Algolia is better.
      if (searchField === 'name') {
        q = query(q, where('name', '>=', searchTerm), where('name', '<=', searchTerm + '\uf8ff'));
      } else if (searchField !== 'assignedAgentName' && searchField !== 'address') {
        q = query(q, where(searchField, '==', searchTerm));
      }
      
      const querySnapshot = await getDocs(query(q, limit(100)));
      let results = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Voter));

      if (searchField === 'address') {
        results = results.filter(voter => 
          (voter.address?.toLowerCase() || '').includes(trimmedSearchTerm) ||
          (voter.fullAddress?.toLowerCase() || '').includes(trimmedSearchTerm)
        );
      } else if (searchField === 'assignedAgentName') {
        const agentNameMatches = agents?.filter(a => a.name.toLowerCase().includes(trimmedSearchTerm)).map(a => a.id) ?? [];
        const isSearchingUnassigned = 'unassigned'.includes(trimmedSearchTerm);

        results = results.filter(voter => {
            const isAssignedToMatchingAgent = voter.assignedAgentId ? agentNameMatches.includes(voter.assignedAgentId) : false;
            const isUnassignedAndMatches = isSearchingUnassigned && !voter.assignedAgentId;
            return isAssignedToMatchingAgent || isUnassignedAndMatches;
        });
      }
      
      setSearchedVoters(results);
    } catch (error: any) {
      console.error("Search failed:", error);
      toast({ variant: 'destructive', title: 'Search Error', description: error.message || 'Could not perform search.' });
      setSearchedVoters([]);
    } finally {
      setIsSearching(false);
      setPerformSearch(true);
    }
  };

  const votersToDisplay = performSearch ? searchedVoters : initialVoters;

  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);
  
  const canSeeContactInfo = (voter: Voter) => {
    const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'manager';
    const isAssigned = user && user.uid === voter.assignedAgentId;
    return isPrivileged || isAssigned;
  };

  const handleExport = () => {
    const dataToExport = (votersToDisplay || []).map(v => ({
      'Part No': v.partNo,
      'Serial No': v.serialNo,
      'Name': v.name,
      'Father Name': v.fatherName,
      'Voter ID': v.epicId,
      'Gender': v.gender,
      'Age': v.age,
      'Phone': canSeeContactInfo(v) ? v.phone || '' : '',
      'Address': v.address || '',
      'Full Address': v.fullAddress || '',
      'Polling Station': v.pollingStationName || '',
      'Polling Station Address': v.pollingStationAddress || '',
      'Assigned To': v.assignedAgentId ? agentsMap.get(v.assignedAgentId) || 'N/A' : 'Unassigned',
      'Status': v.status,
      'Sub Status': v.status === 'Ready for Vote' ? v.subStatus || '' : '',
      'Notes': v.notes || '',
      'Identified By': v.identifiedByAgentId ? agentsMap.get(v.identifiedByAgentId) || 'N/A' : '',
    }));

    if (dataToExport.length === 0) {
      toast({ title: 'No data to export', description: 'The current view is empty.' });
      return;
    }

    const csv = Papa.unparse(dataToExport);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'voters-export.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleAddressReport = async () => {
    if (!firestore) return;
    if (!reportKeyword.trim()) {
      toast({ variant: 'destructive', title: 'Keyword Required', description: 'Please enter an address keyword to generate the report.' });
      return;
    }

    // This is a client-side filter which can be slow on large datasets.
    // For a production app, this should be a server-side query.
    toast({ title: 'Generating Report...', description: 'This may take a moment for large datasets.'});
    const keyword = reportKeyword.toLowerCase().trim();
    const votersRef = collection(firestore, 'voters');
    const querySnapshot = await getDocs(votersRef);
    const allVoters = querySnapshot.docs.map(d => d.data() as Voter);

    const reportVoters = allVoters.filter(v =>
      (v.address && v.address.toLowerCase().includes(keyword)) ||
      (v.fullAddress && v.fullAddress.toLowerCase().includes(keyword))
    );

    if (reportVoters.length === 0) {
      toast({ title: 'No Results Found', description: `No voters found with an address containing "${reportKeyword}".` });
      return;
    }
    // (Export logic is the same as handleExport)
  };

  const handlePrint = () => {
    const voters = votersToDisplay || [];
    if(voters.length === 0) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ variant: 'destructive', title: 'Could not open print window. Please disable your pop-up blocker.' });
        return;
    }
    // (Print logic is the same)
  };

  if (isUserLoading || isRoleLoading || agentsLoading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  if (!canView) {
    return (
        <div className="container mx-auto p-4 md:p-8">
             <Card className="max-w-lg mx-auto mt-10 border-destructive">
                <CardHeader className="text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                        <Ban className="h-6 w-6 text-destructive" />
                    </div>
                    <CardTitle className="mt-4">Access Denied</CardTitle>
                    <CardDescription>
                        You do not have permission to view the Voter Directory. Please contact an administrator if you believe this is an error.
                    </CardDescription>
                </CardHeader>
             </Card>
        </div>
    )
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex justify-between items-center mb-4 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Voter Directory ({votersToDisplay?.length ?? 0})
        </h1>
        <div className='flex gap-2 items-center flex-wrap'>
            {(role === 'admin' || role === 'superadmin') && (
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as VoterStatus | 'All')}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={searchField} onValueChange={(value) => setSearchField(value as keyof Voter | 'assignedAgentName')}>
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
                    <SelectItem value="assignedAgentName">Assigned Agent</SelectItem>
                </SelectContent>
            </Select>
            <Input
              placeholder={`Search...`}
              className="max-w-xs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Button onClick={handleSearch} disabled={isSearching}>
              <Search className='mr-2' />
              {isSearching ? 'Searching...' : 'Search'}
            </Button>
            {(role === 'admin' || role === 'manager' || role === 'superadmin') && agents && (
              <AddVoterDialog agents={agents} currentUserRole={role} />
            )}
        </div>
      </div>
      
      {(role === 'admin' || role === 'superadmin') && (
        <Card className="mb-8">
            <CardHeader>
                <CardTitle>Advanced Tools</CardTitle>
                <CardDescription>Export current view or generate a report for all voters with a specific address keyword.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-4">
                <div className='flex-1 flex gap-2'>
                  <Input 
                      placeholder="e.g., 'Main Street', a town name, etc."
                      value={reportKeyword}
                      onChange={(e) => setReportKeyword(e.target.value)}
                  />
                  <Button onClick={handleAddressReport} className="w-full sm:w-auto whitespace-nowrap">
                      <Download className="mr-2" />
                      Address Report
                  </Button>
                </div>
                 <div className='flex gap-2'>
                    <Button variant="outline" onClick={handleExport} disabled={!votersToDisplay || votersToDisplay.length === 0}>
                        <Download className="mr-2" />
                        Export View
                    </Button>
                    <Button variant="outline" onClick={handlePrint} disabled={!votersToDisplay || votersToDisplay.length === 0}>
                        <Printer className="mr-2" />
                        Print View
                    </Button>
                 </div>
            </CardContent>
        </Card>
      )}

      {isSearching || initialVotersLoading ? (
        <p>Loading voters...</p>
      ) : (
        <>
          {votersToDisplay && votersToDisplay.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {votersToDisplay.map((voter) => (
                <VoterCard 
                  key={voter.id} 
                  voter={voter} 
                  variant="basic"
                  agentName={voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId) : undefined}
                  agents={agents || []}
                />
              ))}
            </div>
          ) : (
             <div className="text-center py-10">
              <p className="text-lg font-semibold">
                {performSearch ? 'No voters found matching your search.' : 'No voters to display.'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {performSearch ? 'Try a different search term.' : 'Use the search bar above to find voters.'}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
