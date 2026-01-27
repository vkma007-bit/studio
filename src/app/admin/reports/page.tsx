'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { collection, query } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Voter, Agent } from '@/lib/types';
import { FileSpreadsheet } from 'lucide-react';
import Papa from 'papaparse';

export default function ReportsPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const allowedRoles = ['admin', 'superadmin'];

  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'agents')) : null, [firestore]);
  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!role || !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  const canSeeContactInfo = (voter: Voter) => {
    const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'manager';
    // Since this is an admin page, we assume they can see everything.
    return isPrivileged;
  }

  const handleExportLancoVoters = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setIsExporting(true);

    const lancoRegex = /\b(lanco|lh|l\s*h)([-\s]?\d+)?\b/i;
    const lancoVoters = voters.filter(voter => 
        (voter.address && lancoRegex.test(voter.address)) || 
        (voter.fullAddress && lancoRegex.test(voter.fullAddress))
    );

    if (lancoVoters.length === 0) {
      toast({ title: 'No matching voters found', description: 'No voters found with "lanco" or "lh" in their address.' });
      setIsExporting(false);
      return;
    }
    
    const dataToExport = lancoVoters.map(v => ({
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
      'Notes': v.notes || '',
      'Identified By': v.identifiedByAgentId ? agentsMap.get(v.identifiedByAgentId) || 'N/A' : '',
    }));

    const csv = Papa.unparse(dataToExport);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'lanco-voters-report.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: 'Export Successful', description: `${lancoVoters.length} records exported.` });
    setIsExporting(false);
  };

  if (isRoleLoading || votersLoading || agentsLoading || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <FileSpreadsheet className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Export Reports</CardTitle>
              <CardDescription>Generate and download specific voter reports in CSV format.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg">Lanco Voters Report</CardTitle>
              <CardDescription className="flex-grow">
                Exports a list of all voters whose address contains "Lanco", "LH", or similar variations. This is useful for identifying voters in a specific residential area.
              </CardDescription>
            </CardHeader>
            <CardContent className="mt-auto">
              <Button onClick={handleExportLancoVoters} disabled={isExporting} className="w-full">
                {isExporting ? 'Exporting...' : 'Export Lanco Voters'}
              </Button>
            </CardContent>
          </Card>
          {/* Other report cards can be added here */}
        </CardContent>
      </Card>
    </div>
  );
}
