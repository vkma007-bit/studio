'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Download, Printer, Ban, Search, Loader2 } from 'lucide-react';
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
  
  const [searchedVoters, setSearchedVoters] = useState<Voter[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const canView = useMemo(() => {
    if (isRoleLoading) return false;
    return role === 'admin' || role === 'superadmin' || role === 'manager' || (role === 'agent' && agentProfile?.canViewDirectory === true);
  }, [isRoleLoading, role, agentProfile]);

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    }
  }, [isUserLoading, isRoleLoading, user, agentProfile, router]);
  
  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  const handleSearch = async () => {
    if (!canView || !firestore) return;
    if (!searchTerm.trim()) {
        toast({
            variant: "destructive",
            title: "Search term required",
            description: "Please enter a value to search for.",
        });
        return;
    }
    
    setIsSearching(true);
    setSearchedVoters(null);

    try {
        let q;
        const votersRef = collection(firestore, 'voters');
        const trimmedSearchTerm = searchTerm.trim();
        const lowercasedTerm = trimmedSearchTerm.toLowerCase();

        if (searchField === 'partNo' || searchField === 'serialNo') {
            q = query(votersRef, where(searchField, '==', trimmedSearchTerm), limit(100));
        } else if (searchField === 'assignedAgentName') {
            toast({ title: "Coming soon", description: "Search by assigned agent name is not yet implemented." });
            setIsSearching(false);
            return;
        } else {
             q = query(votersRef, 
                where(searchField, '>=', lowercasedTerm), 
                where(searchField, '<=', lowercasedTerm + '\uf8ff'),
                limit(100)
            );
        }
        
        const querySnapshot = await getDocs(q);
        const results = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Voter));
        setSearchedVoters(results);

    } catch (e: any) {
        console.error("Search error:", e);
        toast({ variant: 'destructive', title: "Search Error", description: e.message });
        setSearchedVoters([]);
    } finally {
        setIsSearching(false);
    }
  };

  const canSeeContactInfo = (voter: Voter) => {
    const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'manager';
    const isAssigned = user && user.uid === voter.assignedAgentId;
    return isPrivileged || isAssigned;
  };

  const handleExport = () => {
    if (!searchedVoters || searchedVoters.length === 0) {
      toast({ title: 'No data to export', description: 'Perform a search to get data to export.' });
      return;
    }

    const dataToExport = searchedVoters.map(v => ({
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

    const csv = Papa.unparse(dataToExport);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `voters-search-results.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handlePrint = () => {
    if (!searchedVoters || searchedVoters.length === 0) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ variant: 'destructive', title: 'Could not open print window. Please disable your pop-up blocker.' });
        return;
    }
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
          Voter Directory
        </h1>
        <div className='flex gap-2 items-center flex-wrap'>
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
                    <SelectItem value="assignedAgentName" disabled>Assigned Agent</SelectItem>
                </SelectContent>
            </Select>
            <Input
              placeholder={`Search by ${searchField}...`}
              className="max-w-xs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <Button onClick={handleSearch} disabled={isSearching}>
                {isSearching ? <Loader2 className='animate-spin' /> : <Search />}
                Search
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
                <CardDescription>Export current search results to a CSV file.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-4">
                 <div className='flex gap-2'>
                    <Button variant="outline" onClick={handleExport} disabled={!searchedVoters || searchedVoters.length === 0}>
                        <Download className="mr-2" />
                        Export Results
                    </Button>
                    <Button variant="outline" onClick={handlePrint} disabled={!searchedVoters || searchedVoters.length === 0}>
                        <Printer className="mr-2" />
                        Print Results
                    </Button>
                 </div>
            </CardContent>
        </Card>
      )}
      
      {isSearching ? (
        <div className="text-center py-10">
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-lg font-semibold">Searching...</p>
        </div>
      ) : searchedVoters ? (
        <>
            <p className="mb-4 text-muted-foreground">{searchedVoters.length > 99 ? 'Over 100' : searchedVoters.length} voter(s) found for your search. Results are limited to 100 for performance.</p>
            {searchedVoters.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {searchedVoters.map((voter) => (
                    <VoterCard 
                        key={voter.id} 
                        voter={voter} 
                        variant="basic"
                        agentName={voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId) : 'Unassigned'}
                        agents={agents || []}
                    />
                    ))}
                </div>
            ) : (
                 <div className="text-center py-10">
                    <p className="text-lg font-semibold">
                        No voters found
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                        There are no voters that match your search criteria.
                    </p>
                </div>
            )}
        </>
      ) : (
        <div className="text-center py-10 border-2 border-dashed rounded-lg">
            <p className="text-lg font-semibold">
                Search the Voter Directory
            </p>
            <p className="text-sm text-muted-foreground mt-1">
                Enter a search term above to find voters.
            </p>
        </div>
      )}
    </div>
  );
}
