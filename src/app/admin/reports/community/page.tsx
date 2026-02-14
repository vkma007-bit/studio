'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { Voter, Agent } from '@/lib/types';
import { Download, Users } from 'lucide-react';
import Papa from 'papaparse';

export default function CommunityReportPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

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
  
  const handleGenerateReddyReport = () => {
    if (!voters) {
        toast({ variant: 'destructive', title: 'Voters not loaded', description: 'Please wait for voters to load before generating a report.' });
        return;
    }

    setIsProcessing(true);

    const keyword = 'reddy';
    const filteredVoters = voters.filter(voter => {
        const name = voter.name?.toLowerCase() || '';
        const fatherName = voter.fatherName?.toLowerCase() || '';
        return name.includes(keyword) || fatherName.includes(keyword);
    });

    if (filteredVoters.length === 0) {
        toast({ title: 'No Voters Found', description: 'No voters with "Reddy" in their name or father\'s name were found.' });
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
    
    const fileName = `reddy_report.csv`;
    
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
              <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Community Reports</CardTitle>
              <CardDescription>Generate reports based on community names found in voter profiles.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 border rounded-lg">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="font-semibold">Reddy Community Report</h3>
                    <p className="text-sm text-muted-foreground">Finds all voters with 'Reddy' in their name or father's name.</p>
                </div>
                <Button
                    disabled={isProcessing || votersLoading}
                    onClick={handleGenerateReddyReport}
                >
                    <Download className="mr-2" />
                    {isProcessing ? 'Generating...' : 'Generate Report'}
                </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
