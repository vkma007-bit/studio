'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query, where, getDocs, limit, orderBy, getCountFromServer, startAfter, endBefore, limitToLast, QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Download, Printer, Ban, Search, Loader2 } from 'lucide-react';
import Papa from 'papaparse';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const PAGE_SIZE = 20;

export default function DirectoryPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter | 'assignedAgentName'>('name');
  
  const [searchedVoters, setSearchedVoters] = useState<Voter[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isPaginating, setIsPaginating] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalVoters, setTotalVoters] = useState<number | null>(null);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [firstDoc, setFirstDoc] = useState<QueryDocumentSnapshot | null>(null);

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

  const getOrderByField = () => {
    if (searchField === 'assignedAgentName') {
        return 'name';
    }
    // For range filters, the first orderBy must be on the same field.
    if (searchField !== 'partNo' && searchField !== 'serialNo') {
        return searchField;
    }
    // For exact matches, we can order by name.
    return 'name';
  };

  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchedVoters(null);
      setTotalVoters(null);
      setCurrentPage(1);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const debounceTimer = setTimeout(async () => {
      if (!canView || !firestore) {
        setIsSearching(false);
        return;
      }
      
      try {
        const votersRef = collection(firestore, 'voters');
        const trimmedSearchTerm = searchTerm.trim();

        if (searchField === 'address') {
            const q1 = query(votersRef, 
                where('address', '>=', trimmedSearchTerm), 
                where('address', '<=', trimmedSearchTerm + '\uf8ff'),
                limit(100)
            );
            const q2 = query(votersRef, 
                where('fullAddress', '>=', trimmedSearchTerm), 
                where('fullAddress', '<=', trimmedSearchTerm + '\uf8ff'),
                limit(100)
            );

            const [snapshot1, snapshot2] = await Promise.all([getDocs(q1), getDocs(q2)]);

            const resultsMap = new Map<string, Voter>();
            snapshot1.docs.forEach(doc => resultsMap.set(doc.id, { id: doc.id, ...doc.data() } as Voter));
            snapshot2.docs.forEach(doc => resultsMap.set(doc.id, { id: doc.id, ...doc.data() } as Voter));
            
            const results = Array.from(resultsMap.values());
            
            setSearchedVoters(results);
            setTotalVoters(results.length);
            setCurrentPage(1);
            setFirstDoc(null); // Disable pagination for combined address search
            setLastDoc(null);
        } else {
            let q;

            if (searchField === 'partNo' || searchField === 'serialNo') {
                q = query(votersRef, where(searchField, '==', trimmedSearchTerm));
            } else if (searchField === 'assignedAgentName') {
                toast({ title: "Coming soon", description: "Search by assigned agent name is not yet implemented." });
                setIsSearching(false);
                return;
            } else {
                 q = query(votersRef, 
                    where(searchField, '>=', trimmedSearchTerm), 
                    where(searchField, '<=', trimmedSearchTerm + '\uf8ff')
                );
            }
            
            // Reset pagination and get total count
            setCurrentPage(1);
            const countSnapshot = await getCountFromServer(q);
            setTotalVoters(countSnapshot.data().count);
            
            if (countSnapshot.data().count === 0) {
                setSearchedVoters([]);
                setFirstDoc(null);
                setLastDoc(null);
                return;
            }

            // Fetch first page
            const firstPageQuery = query(q, orderBy(getOrderByField()), limit(PAGE_SIZE));
            const querySnapshot = await getDocs(firstPageQuery);
            const results = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Voter));
            
            setSearchedVoters(results);
            setFirstDoc(querySnapshot.docs[0] || null);
            setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1] || null);
        }

    } catch (e: any) {
        console.error("Search error:", e);
        toast({ variant: 'destructive', title: "Search Error", description: e.message });
        setSearchedVoters([]);
        setTotalVoters(0);
    } finally {
        setIsSearching(false);
    }
    }, 500); // 500ms debounce delay

    return () => clearTimeout(debounceTimer);
  }, [searchTerm, searchField, canView, firestore, toast]);

  const handlePagination = async (direction: 'next' | 'prev') => {
      if (!firestore || searchField === 'address') return; // Do not paginate for address search
      
      const votersRef = collection(firestore, 'voters');
      const trimmedSearchTerm = searchTerm.trim();
      let q;

      if (searchField === 'partNo' || searchField === 'serialNo') {
        q = query(votersRef, where(searchField, '==', trimmedSearchTerm));
      } else {
        q = query(votersRef, 
          where(searchField, '>=', trimmedSearchTerm), 
          where(searchField, '<=', trimmedSearchTerm + '\uf8ff')
        );
      }
      
      setIsPaginating(true);
      try {
        let pageQuery;
        if (direction === 'next' && lastDoc) {
          pageQuery = query(q, orderBy(getOrderByField()), startAfter(lastDoc), limit(PAGE_SIZE));
        } else if (direction === 'prev' && firstDoc) {
          pageQuery = query(q, orderBy(getOrderByField()), endBefore(firstDoc), limitToLast(PAGE_SIZE));
        } else {
            setIsPaginating(false);
            return;
        }

        const querySnapshot = await getDocs(pageQuery);
        let results = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Voter));
        
        if(direction === 'prev') {
            // Firestore's limitToLast with endBefore needs client-side reversal
            results.reverse();
        }

        if (results.length > 0) {
            setSearchedVoters(results);
            setFirstDoc(querySnapshot.docs[0]);
            setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1]);
            setCurrentPage(prev => direction === 'next' ? prev + 1 : prev - 1);
        } else {
            toast({ title: "No more results" });
        }
      } catch (e: any) {
         toast({ variant: 'destructive', title: "Pagination Error", description: e.message });
      } finally {
        setIsPaginating(false);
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
  
  const totalPages = totalVoters ? Math.ceil(totalVoters / PAGE_SIZE) : 0;
  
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
            <div className="relative">
              <Input
                placeholder={`Search by ${searchField}...`}
                className="max-w-xs pr-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {isSearching && <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin text-muted-foreground" />}
            </div>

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
      
      {searchedVoters ? (
        <>
            <p className="mb-4 text-muted-foreground">
                Found {totalVoters} voter(s). 
                {totalVoters && totalVoters > 0 && searchField !== 'address' && ` Displaying page ${currentPage} of ${totalPages}.`}
            </p>
            {searchedVoters.length > 0 ? (
                <>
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
                {totalVoters && totalVoters > PAGE_SIZE && searchField !== 'address' && (
                    <div className="flex justify-center items-center gap-4 mt-8">
                        <Button
                            variant="outline"
                            onClick={() => handlePagination('prev')}
                            disabled={currentPage === 1 || isPaginating}
                        >
                            {isPaginating && currentPage > 1 ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Previous
                        </Button>
                        <span>
                            Page {currentPage} of {totalPages}
                        </span>
                        <Button
                            variant="outline"
                            onClick={() => handlePagination('next')}
                            disabled={currentPage === totalPages || isPaginating}
                        >
                             {isPaginating && currentPage < totalPages ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Next
                        </Button>
                    </div>
                )}
                </>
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
           <Search className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-semibold mt-4">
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
