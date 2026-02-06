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
import { Download, Printer } from 'lucide-react';
import Papa from 'papaparse';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const ITEMS_PER_PAGE = 20;

const STATUS_OPTIONS: VoterStatus[] = [
    "New",
    "Identified",
    "Not Contacted",
    "Contacted Once",
    "Contacted Twice",
    "Contacted Thrice",
    "Supportive",
    "Not Supportive",
    "Absent Vote",
    "Ready for Vote",
    "Polling Completed"
];


export default function DirectoryPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter | 'assignedAgentName'>('name');
  const [statusFilter, setStatusFilter] = useState<VoterStatus | 'All'>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [reportKeyword, setReportKeyword] = useState('');
  
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user]);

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
      return;
    }
    
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
      return;
    }

    const canView = role === 'admin' || role === 'superadmin' || role === 'manager' || (role === 'agent' && agentProfile?.canViewDirectory);

    if (!canView) {
      toast({
        variant: 'destructive',
        title: 'Access Denied',
        description: 'The voter directory is not available for your role.',
      });
      router.push('/my-voters');
    }
}, [isUserLoading, isRoleLoading, user, role, agentProfile, router, toast]);

  const isAdmin = role === 'admin' || role === 'superadmin';

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    
    let filtered = voters;

    // 1. Filter by status
    if (isAdmin && statusFilter !== 'All') {
      filtered = filtered.filter(voter => voter.status === statusFilter);
    }
    
    // 2. Filter by search term
    if (searchTerm.trim()) {
        const trimmedSearchTerm = searchTerm.toLowerCase().trim();

        if (searchField === 'assignedAgentName') {
            const agentNameMatches = agents
                ?.filter(a => a.name.toLowerCase().includes(trimmedSearchTerm))
                .map(a => a.id) ?? [];
            
            const isSearchingUnassigned = 'unassigned'.includes(trimmedSearchTerm);

            filtered = filtered.filter(voter => {
                const isAssignedToMatchingAgent = voter.assignedAgentId ? agentNameMatches.includes(voter.assignedAgentId) : false;
                const isUnassignedAndMatches = isSearchingUnassigned && !voter.assignedAgentId;
                return isAssignedToMatchingAgent || isUnassignedAndMatches;
            });
        } else {
            filtered = filtered.filter((voter) => {
                if (searchField === 'address') {
                    const address = voter.address?.toLowerCase() || '';
                    const fullAddress = voter.fullAddress?.toLowerCase() || '';
                    return address.includes(trimmedSearchTerm) || fullAddress.includes(trimmedSearchTerm);
                }

                const valueToSearch = voter[searchField as keyof Voter];
                if (valueToSearch !== undefined && valueToSearch !== null) {
                    const stringValue = String(valueToSearch).toLowerCase();
                    
                    if (searchField === 'partNo' || searchField === 'serialNo') {
                        // Exact match for partNo and serialNo
                        return stringValue === trimmedSearchTerm;
                    } else {
                        // "Contains" match for other fields
                        return stringValue.includes(trimmedSearchTerm);
                    }
                }
                return false;
            });
        }
    }

    // 3. Sort the result
    const dataToSort = [...filtered];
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
    
    return dataToSort;
  }, [voters, searchTerm, searchField, statusFilter, isAdmin, agents]);

  const paginatedVoters = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredVoters.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredVoters, currentPage]);

  const totalPages = Math.ceil(filteredVoters.length / ITEMS_PER_PAGE);

  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);
  
  const canSeeContactInfo = (voter: Voter) => {
    const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'manager';
    const isAssigned = user && user.uid === voter.assignedAgentId;
    return isPrivileged || isAssigned;
  }

  const handleExport = () => {
    if (!filteredVoters) return;
    const dataToExport = filteredVoters.map(v => ({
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
    link.setAttribute('download', 'voters-export.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleAddressReport = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'Voters not loaded', description: 'Please wait for the voter list to load.' });
      return;
    }
    if (!reportKeyword.trim()) {
      toast({
        variant: 'destructive',
        title: 'Keyword Required',
        description: 'Please enter an address keyword to generate the report.',
      });
      return;
    }

    const keyword = reportKeyword.toLowerCase().trim();
    const reportVoters = voters.filter(v =>
      (v.address && v.address.toLowerCase().includes(keyword)) ||
      (v.fullAddress && v.fullAddress.toLowerCase().includes(keyword))
    );

    if (reportVoters.length === 0) {
      toast({
        title: 'No Results Found',
        description: `No voters found with an address containing "${reportKeyword}".`,
      });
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
    const sanitizedKeyword = keyword.replace(/[^a-z0-9]/gi, '_');
    link.setAttribute('href', url);
    link.setAttribute('download', `address_report_${sanitizedKeyword}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
        title: 'Report Generated',
        description: `Your download for "${reportKeyword}" has started. Found ${reportVoters.length} voters.`
    })
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ variant: 'destructive', title: 'Could not open print window. Please disable your pop-up blocker.' });
        return;
    }

    const tableRows = filteredVoters.map(v => `
      <tr>
        <td>${v.partNo}</td>
        <td>${v.serialNo}</td>
        <td>${v.name}</td>
        <td>${v.fatherName}</td>
        <td>${v.epicId}</td>
        <td>${v.age}</td>
        <td>${v.gender}</td>
        <td>${canSeeContactInfo(v) ? v.phone || '' : 'Protected'}</td>
        <td>${v.status}</td>
        <td>${v.status === 'Ready for Vote' ? v.subStatus || '' : ''}</td>
        <td>${v.assignedAgentId ? agentsMap.get(v.assignedAgentId) || 'N/A' : 'Unassigned'}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>Voter List</title>
          <style>
            body { font-family: sans-serif; -webkit-print-color-adjust: exact; }
            table { width: 100%; border-collapse: collapse; font-size: 10px; }
            th, td { border: 1px solid #dddddd; text-align: left; padding: 4px; word-break: break-word; }
            tr:nth-child(even) { background-color: #f2f2f2; }
            h2 { font-size: 16px; }
            @media print {
              #print-button { display: none; }
            }
          </style>
        </head>
        <body>
          <h2>Voter List (${filteredVoters.length} records)</h2>
          <button id="print-button" onclick="window.print()">Print</button>
          <table>
            <thead>
              <tr>
                <th>Part No</th>
                <th>Serial No</th>
                <th>Name</th>
                <th>Father Name</th>
                <th>Voter ID</th>
                <th>Age</th>
                <th>Gender</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Sub Status</th>
                <th>Assigned To</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
  };

  if (isUserLoading || isRoleLoading || !user || agentProfile?.requiresPasswordChange) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex justify-between items-center mb-4 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Voter Directory ({filteredVoters.length})
        </h1>
        <div className='flex gap-2 items-center flex-wrap'>
            {isAdmin && (
              <Select value={statusFilter} onValueChange={(value) => {
                setStatusFilter(value as VoterStatus | 'All');
                setCurrentPage(1);
              }}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                  {STATUS_OPTIONS.map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={searchField} onValueChange={(value) => {
              setSearchField(value as keyof Voter | 'assignedAgentName');
              setSearchTerm('');
              setCurrentPage(1);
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
                    <SelectItem value="assignedAgentName">Assigned Agent</SelectItem>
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
            {isAdmin && (
                <>
                    <Button variant="outline" onClick={handleExport} disabled={filteredVoters.length === 0}>
                        <Download className="mr-2" />
                        Export
                    </Button>
                    <Button variant="outline" onClick={handlePrint} disabled={filteredVoters.length === 0}>
                        <Printer className="mr-2" />
                        Print
                    </Button>
                </>
            )}
            {(role === 'admin' || role === 'manager' || role === 'superadmin') && agents && (
              <AddVoterDialog agents={agents} currentUserRole={role} />
            )}
        </div>
      </div>

      {isAdmin && (
        <Card className="mb-8">
            <CardHeader>
                <CardTitle>Generate Address Report</CardTitle>
                <CardDescription>Enter a keyword to generate and download a CSV report of all voters whose address contains that keyword.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-2">
                <Input 
                    placeholder="e.g., 'Main Street', 'Apartment', a town name, etc."
                    value={reportKeyword}
                    onChange={(e) => setReportKeyword(e.target.value)}
                />
                <Button onClick={handleAddressReport} className="w-full sm:w-auto">
                    <Download className="mr-2" />
                    Generate & Download
                </Button>
            </CardContent>
        </Card>
      )}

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
