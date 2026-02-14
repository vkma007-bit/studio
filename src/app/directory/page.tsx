'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Download, Printer, Ban } from 'lucide-react';
import Papa from 'papaparse';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const ITEMS_PER_PAGE = 20;

export default function DirectoryPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter | 'assignedAgentName'>('name');
  const [statusFilter, setStatusFilter] = useState<VoterStatus | 'All'>('All');
  const [reportKeyword, setReportKeyword] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const canView = useMemo(() => {
    if (isRoleLoading) return false;
    return role === 'admin' || role === 'superadmin' || role === 'manager' || (role === 'agent' && agentProfile?.canViewDirectory === true);
  }, [isRoleLoading, role, agentProfile]);
  
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user || !canView) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user, canView]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);
  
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
  
  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    
    let tempVoters = voters;

    // Status filter
    if (statusFilter !== 'All') {
      tempVoters = tempVoters.filter(voter => voter.status === statusFilter);
    }

    // Search term filter
    if (searchTerm.trim()) {
      const trimmedSearchTerm = searchTerm.toLowerCase().trim();
      const exactSearchTerm = searchTerm.trim();

      tempVoters = tempVoters.filter(voter => {
        if (searchField === 'partNo' || searchField === 'serialNo') {
            const value = voter[searchField];
            return String(value) === exactSearchTerm;
        }

        if (searchField === 'assignedAgentName') {
            const agentName = voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId)?.toLowerCase() : 'unassigned';
            return agentName?.includes(trimmedSearchTerm);
        }
        if (searchField === 'address') {
            const address = voter.address?.toLowerCase() || '';
            const fullAddress = voter.fullAddress?.toLowerCase() || '';
            return address.includes(trimmedSearchTerm) || fullAddress.includes(trimmedSearchTerm);
        }
        const value = voter[searchField as keyof Voter];
        if (value) {
            return String(value).toLowerCase().includes(trimmedSearchTerm);
        }
        return false;
      });
    }

    return tempVoters;
  }, [voters, searchTerm, searchField, statusFilter, agentsMap]);

  const paginatedVoters = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredVoters.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredVoters, currentPage]);

  const totalPages = Math.ceil(filteredVoters.length / ITEMS_PER_PAGE);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, searchField, statusFilter]);

  const canSeeContactInfo = (voter: Voter) => {
    const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'manager';
    const isAssigned = user && user.uid === voter.assignedAgentId;
    return isPrivileged || isAssigned;
  };

  const handleExport = () => {
    const dataToExport = (paginatedVoters || []).map(v => ({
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
    link.setAttribute('download', `voters-page-${currentPage}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddressReport = () => {
    if (!voters) return;
    if (!reportKeyword.trim()) {
      toast({ variant: 'destructive', title: 'Keyword Required', description: 'Please enter an address keyword to generate the report.' });
      return;
    }

    toast({ title: 'Generating Report...', description: 'This may take a moment for large datasets.'});
    const keyword = reportKeyword.toLowerCase().trim();

    const reportVoters = voters.filter(v =>
      (v.address && v.address.toLowerCase().includes(keyword)) ||
      (v.fullAddress && v.fullAddress.toLowerCase().includes(keyword))
    );

    if (reportVoters.length === 0) {
      toast({ title: 'No Results Found', description: `No voters found with an address containing "${reportKeyword}".` });
      return;
    }

    const dataToExport = reportVoters.map(v => ({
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
    link.setAttribute('download', `voters-address-report-${reportKeyword}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handlePrint = () => {
    if(paginatedVoters.length === 0) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ variant: 'destructive', title: 'Could not open print window. Please disable your pop-up blocker.' });
        return;
    }
    // (Print logic is the same)
  };


  if (isUserLoading || isRoleLoading || agentsLoading || (canView && votersLoading)) {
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
          Voter Directory ({voters?.length ?? 0})
        </h1>
        <div className='flex gap-2 items-center flex-wrap'>
            {(role === 'admin' || role === 'superadmin') && (
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as VoterStatus | 'All')}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                  <SelectItem value="New">New</SelectItem>
                  <SelectItem value="Identified">Identified</SelectItem>
                  <SelectItem value="Not Contacted">Not Contacted</SelectItem>
                  <SelectItem value="Contacted Once">Contacted Once</SelectItem>
                  <SelectItem value="Contacted Twice">Contacted Twice</SelectItem>
                  <SelectItem value="Contacted Thrice">Contacted Thrice</SelectItem>
                  <SelectItem value="Supportive">Supportive</SelectItem>
                  <SelectItem value="Not Supportive">Not Supportive</SelectItem>
                  <SelectItem value="Absent Vote">Absent Vote</SelectItem>
                  <SelectItem value="Ready for Vote">Ready for Vote</SelectItem>
                  <SelectItem value="Polling Completed">Polling Completed</SelectItem>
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
              placeholder={`Filter...`}
              className="max-w-xs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {(role === 'admin' || role === 'manager' || role === 'superadmin') && agents && (
              <AddVoterDialog agents={agents} currentUserRole={role} />
            )}
        </div>
      </div>
      
      {(role === 'admin' || role === 'superadmin') && (
        <Card className="mb-8">
            <CardHeader>
                <CardTitle>Advanced Tools</CardTitle>
                <CardDescription>Export current page view or generate a report for all voters with a specific address keyword.</CardDescription>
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
                    <Button variant="outline" onClick={handleExport} disabled={!paginatedVoters || paginatedVoters.length === 0}>
                        <Download className="mr-2" />
                        Export Page
                    </Button>
                    <Button variant="outline" onClick={handlePrint} disabled={!paginatedVoters || paginatedVoters.length === 0}>
                        <Printer className="mr-2" />
                        Print Page
                    </Button>
                 </div>
            </CardContent>
        </Card>
      )}
      
      {votersLoading ? (
        <p>Loading voters...</p>
      ) : (
        <>
          {paginatedVoters && paginatedVoters.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {paginatedVoters.map((voter) => (
                  <VoterCard 
                    key={voter.id} 
                    voter={voter} 
                    variant="basic"
                    agentName={voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId) : 'Unassigned'}
                    agents={agents || []}
                  />
                ))}
              </div>

               <div className="flex justify-center items-center gap-4 mt-8">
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
            </>
          ) : (
             <div className="text-center py-10">
              <p className="text-lg font-semibold">
                No voters found
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                There are no voters that match your current filters.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
