'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { Voter, Agent } from '@/lib/types';
import { Download, FileText } from 'lucide-react';
import { Label } from '@/components/ui/label';
import Papa from 'papaparse';

export default function AddressReportPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [keywords, setKeywords] = useState('');
  const [reportName, setReportName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'agents')) : null, [firestore]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role !== 'admin' && role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);
  
  const handleGenerateReport = () => {
    if (!keywords.trim()) {
        toast({ variant: 'destructive', title: 'Keywords Required', description: 'Please enter at least one keyword.' });
        return;
    }
    if (!reportName.trim()) {
        toast({ variant: 'destructive', title: 'Report Name Required', description: 'Please enter a name for the report file.' });
        return;
    }
    if (!voters) {
        toast({ variant: 'destructive', title: 'Voters not loaded', description: 'Please wait for voters to load before generating a report.' });
        return;
    }

    setIsProcessing(true);

    const searchKeywords = keywords.split(',').map(k => k.trim().toLowerCase()).filter(k => k);

    const filteredVoters = voters.filter(voter => {
        const address = voter.address?.toLowerCase() || '';
        const fullAddress = voter.fullAddress?.toLowerCase() || '';
        return searchKeywords.some(keyword => address.includes(keyword) || fullAddress.includes(keyword));
    });

    if (filteredVoters.length === 0) {
        toast({ title: 'No Voters Found', description: 'No voters matched the provided address keywords.' });
        setIsProcessing(false);
        return;
    }

    const dataToExport = filteredVoters.map(v => ({
      'Part No': v.partNo,
      'Serial No': v.serialNo,
      'Name': v.name,
      'Father Name': v.fatherName,
      'Voter ID': v.epicId,
      'Gender': v.gender,
      'Age': v.age,
      'Phone': v.phone || '',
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
    
    // Sanitize report name for filename
    const fileName = `${reportName.trim().replace(/[^a-z0-9_-s]/gi, '_')}.csv`;
    
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: 'Report Generated', description: `${filteredVoters.length} records have been downloaded.` });
    setIsProcessing(false);
  };

  if (isRoleLoading || votersLoading || agentsLoading || (role && role !== 'admin' && role !== 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Generate Address Report</CardTitle>
              <CardDescription>Enter keywords to generate and download a CSV report of all voters whose address contains those keywords.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="keywords">Address Keywords</Label>
            <Input
              id="keywords"
              placeholder="e.g. main street, apartment, sector 5"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              disabled={isProcessing}
            />
            <p className="text-xs text-muted-foreground">Enter one or more keywords, separated by commas.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reportName">Report File Name</Label>
            <Input
              id="reportName"
              placeholder="e.g. main_street_voters"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              disabled={isProcessing}
            />
          </div>
          
          <Button
            className="w-full"
            disabled={isProcessing || votersLoading}
            onClick={handleGenerateReport}
          >
            <Download className="mr-2" />
            {isProcessing ? 'Generating...' : 'Generate & Download Report'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
