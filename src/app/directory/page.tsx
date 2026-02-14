'use client';
import { useState, useMemo, useEffect, useCallback } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query, getDocs, getCountFromServer, limit, orderBy, where, startAfter, DocumentData, DocumentSnapshot, Query } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Printer, AlertTriangle } from 'lucide-react';
import Papa from 'papaparse';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

const ITEMS_PER_PAGE = 20;

const STATUS_OPTIONS: VoterStatus[] = [
    "New", "Identified", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice",
    "Supportive", "Not Supportive", "Absent Vote", "Ready for Vote", "Polling Completed"
];

// Debounce hook to prevent excessive queries while typing
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
}


function DirectoryContent() {
  const { user, role } = useAuthRole();
  const firestore = useFirestore();
  const { toast } = useToast();

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter | 'assignedAgentName'>('name');
  const [statusFilter, setStatusFilter] = useState<VoterStatus | 'All'>('All');
  const debouncedSearchTerm = useDebounce(searchTerm, 500);

  // Data and loading state
  const [voters, setVoters] = useState<Voter[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSnapshots, setPageSnapshots] = useState<{ [page: number]: DocumentSnapshot<DocumentData> }>({});

  const isAdmin = role === 'admin' || role === 'superadmin';

  // Fetch agents separately for mapping names
  const agentsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'agents')) : null, [firestore]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);
  
  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  const buildQuery = useCallback((forCount: boolean): Query<DocumentData> | null => {
    if (!firestore) return null;

    // Do not query if there's no search or filter.
    if (!debouncedSearchTerm && statusFilter === 'All') {
      return null;
    }

    let q = query(collection(firestore, 'voters'));

    // Status Filter (Admins only)
    if (isAdmin && statusFilter !== 'All') {
      q = query(q, where('status', '==', statusFilter));
    }

    // Search Term Filter
    if (debouncedSearchTerm) {
        if (searchField === 'partNo' || searchField === 'serialNo') {
            q = query(q, where(searchField, '==', debouncedSearchTerm));
        } else if (searchField === 'assignedAgentName') {
            const agentIds = agents
                ?.filter(a => a.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()))
                .map(a => a.id) ?? [];
            if (agentIds.length > 0) {
              q = query(q, where('assignedAgentId', 'in', agentIds));
            } else {
              // No agents match, so query for a non-existent ID to return no results
              q = query(q, where('assignedAgentId', '==', 'no-agent-found'));
            }
        } else if (searchField === 'address') {
            const searchTermLower = debouncedSearchTerm.toLowerCase();
            q = query(q, where('address', '>=', searchTermLower), where('address', '<=', searchTermLower + '\uf8ff'));
        } else if (searchField === 'name' || searchField === 'fatherName' || searchField === 'epicId' || searchField === 'phone') {
            const searchTermLower = debouncedSearchTerm.toLowerCase();
            q = query(q, where(searchField, '>=', searchTermLower), where(searchField, '<=', searchTermLower + '\uf8ff'));
        }
    }
    
    // Order by is required for pagination
    if (!forCount) {
      q = query(q, orderBy('partNo'), orderBy('serialNo'));
    }

    return q;
  }, [firestore, isAdmin, statusFilter, debouncedSearchTerm, searchField, agents]);

  useEffect(() => {
    const executeQuery = async () => {
      const baseQuery = buildQuery(false);
      
      if (!baseQuery) {
        setVoters([]);
        setTotalCount(0);
        setIsLoading(false);
        setHasSearched(false);
        return;
      }
      
      setIsLoading(true);
      setHasSearched(true);

      try {
        // Get total count
        const countQuery = buildQuery(true);
        if (countQuery) {
            const countSnap = await getCountFromServer(countQuery);
            setTotalCount(countSnap.data().count);
        } else {
            setTotalCount(0);
        }

        // Paginate and get docs
        let paginatedQuery = baseQuery;
        if (currentPage > 1 && pageSnapshots[currentPage]) {
          paginatedQuery = query(paginatedQuery, startAfter(pageSnapshots[currentPage]));
        }
        paginatedQuery = query(paginatedQuery, limit(ITEMS_PER_PAGE));
        
        const docSnap = await getDocs(paginatedQuery);
        
        if (!docSnap.empty) {
          const lastVisible = docSnap.docs[docSnap.docs.length - 1];
          setPageSnapshots(prev => ({ ...prev, [currentPage + 1]: lastVisible }));
        }

        const fetchedVoters = docSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as Voter));
        setVoters(fetchedVoters);

      } catch (error: any) {
        console.error("Error fetching voters:", error);
        toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch voters. You may not have permission.'});
        setVoters([]);
        setTotalCount(0);
      } finally {
        setIsLoading(false);
      }
    };
    
    executeQuery();
  }, [buildQuery, currentPage, toast]);

  // Reset pagination when search/filter changes
  useEffect(() => {
    setCurrentPage(1);
    setPageSnapshots({});
  }, [debouncedSearchTerm, searchField, statusFilter]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  const canSeeContactInfo = (voter: Voter) => {
    const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'manager';
    const isAssigned = user && user.uid === voter.assignedAgentId;
    return isPrivileged || isAssigned;
  }

  const handleExport = async () => {
    const fullQuery = buildQuery(false);
    if (!fullQuery) return;

    toast({ title: 'Preparing Export', description: 'Fetching all matching voters, please wait...' });
    
    const snapshot = await getDocs(fullQuery);
    const dataToExport = snapshot.docs.map(doc => doc.data() as Voter).map(v => ({
      'Part No': v.partNo, 'Serial No': v.serialNo, 'Name': v.name, 'Father Name': v.fatherName,
      'Voter ID': v.epicId, 'Gender': v.gender, 'Age': v.age,
      'Phone': canSeeContactInfo(v) ? v.phone || '' : '',
      'Address': v.address || '', 'Full Address': v.fullAddress || '',
      'Polling Station': v.pollingStationName || '', 'Polling Station Address': v.pollingStationAddress || '',
      'Assigned To': v.assignedAgentId ? agentsMap.get(v.assignedAgentId) || 'N/A' : 'Unassigned',
      'Status': v.status, 'Sub Status': v.status === 'Ready for Vote' ? v.subStatus || '' : '',
      'Notes': v.notes || '',
      'Identified By': v.identifiedByAgentId ? agentsMap.get(v.identifiedByAgentId) || 'N/A' : '',
    }));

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

  const handlePrint = () => {
    toast({ title: 'Print function is disabled for now.'});
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex justify-between items-center mb-4 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Voter Directory ({totalCount})
        </h1>
        <div className='flex gap-2 items-center flex-wrap'>
            {isAdmin && (
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as VoterStatus | 'All')}>
                <SelectTrigger className="w-[180px]"><SelectValue placeholder="Filter by status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                  {STATUS_OPTIONS.map(status => (<SelectItem key={status} value={status}>{status}</SelectItem>))}
                </SelectContent>
              </Select>
            )}
            <Select value={searchField} onValueChange={(value) => setSearchField(value as keyof Voter | 'assignedAgentName')}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Search by" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="name">Name</SelectItem><SelectItem value="partNo">Part No.</SelectItem>
                    <SelectItem value="serialNo">Serial No.</SelectItem><SelectItem value="epicId">Voter ID</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem><SelectItem value="address">Address</SelectItem>
                    <SelectItem value="assignedAgentName">Assigned Agent</SelectItem>
                </SelectContent>
            </Select>
            <Input
              placeholder={`Search by ${searchField}...`}
              className="max-w-xs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {isAdmin && (<>
                <Button variant="outline" onClick={handleExport} disabled={totalCount === 0}><Download className="mr-2" />Export</Button>
                <Button variant="outline" onClick={handlePrint} disabled={totalCount === 0}><Printer className="mr-2" />Print</Button>
            </>)}
            {(isAdmin || role === 'manager') && agents && (<AddVoterDialog agents={agents} currentUserRole={role} />)}
        </div>
      </div>

      {isLoading ? (
        <p>Loading voters...</p>
      ) : (
        <>
          {voters.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {voters.map((voter) => (
                  <VoterCard 
                    key={voter.id} voter={voter} variant="basic"
                    agentName={voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId) : undefined}
                    agents={agents || []}
                  />
                ))}
              </div>
          ) : (
             <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
              <p className="text-lg font-medium text-foreground">
                {hasSearched ? 'No Voters Found' : 'Begin a Search'}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {hasSearched
                  ? 'Your search or filter returned no results. Try a different search term.'
                  : 'Use the search bar and filters above to find voters in the directory.'}
              </p>
            </div>
          )}
          
          {totalCount > ITEMS_PER_PAGE && (
            <div className="flex justify-center items-center gap-4 mt-8">
              <Button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Previous</Button>
              <span>Page {currentPage} of {totalPages}</span>
              <Button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}


export default function DirectoryPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const router = useRouter();

  if (isUserLoading || isRoleLoading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  if (!user) {
    router.push('/login');
    return <div className="flex items-center justify-center h-screen">Redirecting...</div>;
  }
  
  if (agentProfile?.requiresPasswordChange) {
    router.push('/setup-account');
    return <div className="flex items-center justify-center h-screen">Redirecting...</div>;
  }

  const canView = role === 'admin' || role === 'superadmin' || role === 'manager' || (role === 'agent' && agentProfile?.canViewDirectory);

  if (!canView) {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <Card className="max-w-2xl mx-auto border-destructive">
          <CardHeader className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 mb-4">
                <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              The voter directory is not available for your role. Please contact an administrator if you believe this is an error.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }
  
  return <DirectoryContent />;
}
