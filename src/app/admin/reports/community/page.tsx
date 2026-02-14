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

  const [processingReport, setProcessingReport] = useState<string | null>(null);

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

  const generateReport = (filterFn: (voter: Voter) => boolean, fileName: string, noVotersFoundMessage: string) => {
    if (!voters) {
        toast({ variant: 'destructive', title: 'Voters not loaded', description: 'Please wait for voters to load before generating a report.' });
        return;
    }

    setProcessingReport(fileName);

    const filteredVoters = voters.filter(filterFn);

    if (filteredVoters.length === 0) {
        toast({ title: 'No Voters Found', description: noVotersFoundMessage });
        setProcessingReport(null);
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
    
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: 'Report Generated', description: `${filteredVoters.length} records have been downloaded.` });
    setProcessingReport(null);
  };
  
  const handleGenerateReddyReport = () => {
    const keyword = 'reddy';
    const filterFn = (voter: Voter) => {
        const name = voter.name?.toLowerCase() || '';
        const fatherName = voter.fatherName?.toLowerCase() || '';
        return name.includes(keyword) || fatherName.includes(keyword);
    };
    generateReport(filterFn, 'reddy_report.csv', 'No voters with "Reddy" in their name or father\'s name were found.');
  };

  const handleGenerateMuslimReport = () => {
    const regex = new RegExp(
      '\\b(Mohammed|Muhammad|Mohd|Md|Shaik|Sheik|Sheikh|Sayed|Syed|Mirza|Ali|Khan|Pathan|Patan|Pasha|Basha|Hussain|Hussein|Ahmed|Ahmad|Baig|Uddin|Bin|Aziz|Begum|Fatima|Fathima|Sultana|Sulthana|Jabeen|Farheen|Malik|Taratr|Qureshi|Ansari|Abdullah|Bilal|Sarah|Ibrahim|Mustafa|Osman|Rahman|Rehman|Saleem|Shah|Siddiqui|Farooqi|Yusuf|Zoya|Abdul|Abid|Aslam|Javeed|Javed|Anwar|Irfan|Imran|Farooq|Bashir|Rashid)\\b',
      'i'
    );
    const filterFn = (voter: Voter) => {
        const name = voter.name || '';
        const fatherName = voter.fatherName || '';
        return regex.test(name) || regex.test(fatherName);
    };
    generateReport(filterFn, 'muslim_community_report.csv', 'No voters matching the community criteria were found.');
  };

  const handleGenerateChowdaryReport = () => {
    const regex = new RegExp(
      '\\b(Chowdary|Choudhary|Chowdhary|Choudary|Chowdari|Kamma|Lagadapati|Mullapudi|Daggubati|Nandamuri|Akkineni|Kamineni|Yalamanchili|Yelamanchili|Gottipati|Maganti|Paritala|Rayapati|Yerramneni|Vasireddy|Kodali|Cherukuri|Chitturi|Potluri|Gummadi|Tummala|Gogineni|Atluri|Katragadda|Alapati|Devineni|Kakarla|Mandava|Paladugu|Uppalapati|Adusumilli|Chalasani|Madala|Koneru|Jasti|Kosaraju|Nimmagadda|Vallabhaneni|Koganti|Garapati|Puvvada|Sakhamuri|Chennupati|Veerapaneni|Velagapudi|Venigalla|Ratakonda|Pinnamaneni|Mikkilineni|Parvathaneni|Malineni|Nutalapati|Payyavula|Annabattula|Pidikiti|Inampudi|Kunapaneni|Donepudi|Nadendla|Chappidi|Voleti|Namburi)\\b',
      'i'
    );
    const filterFn = (voter: Voter) => {
        const name = voter.name || '';
        const fatherName = voter.fatherName || '';
        return regex.test(name) || regex.test(fatherName);
    };
    generateReport(filterFn, 'chowdary_report.csv', 'No voters matching the Chowdary community criteria were found.');
  };

  const handleGenerateCommonNameReport = () => {
    const keywords = ['rao', 'venkat', 'srinivas', 'srinu', 'nages', 'lakshmi', 'laxmi', 'suba', 'subha', 'krishna', 'ramana', 'venkata'];
    const filterFn = (voter: Voter) => {
        const name = voter.name?.toLowerCase() || '';
        const fatherName = voter.fatherName?.toLowerCase() || '';
        return keywords.some(keyword => name.includes(keyword) || fatherName.includes(keyword));
    };
    generateReport(filterFn, 'common_name_report.csv', 'No voters with common names were found.');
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
                    disabled={!!processingReport || votersLoading}
                    onClick={handleGenerateReddyReport}
                >
                    <Download className="mr-2" />
                    {processingReport === 'reddy_report.csv' ? 'Generating...' : 'Generate Report'}
                </Button>
            </div>
          </div>
          <div className="p-4 border rounded-lg">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="font-semibold">Muslim Community Report</h3>
                    <p className="text-sm text-muted-foreground">Finds voters based on a list of common names.</p>
                </div>
                <Button
                    disabled={!!processingReport || votersLoading}
                    onClick={handleGenerateMuslimReport}
                >
                    <Download className="mr-2" />
                    {processingReport === 'muslim_community_report.csv' ? 'Generating...' : 'Generate Report'}
                </Button>
            </div>
          </div>
          <div className="p-4 border rounded-lg">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="font-semibold">Chowdary Community Report</h3>
                    <p className="text-sm text-muted-foreground">Finds voters based on a list of common names.</p>
                </div>
                <Button
                    disabled={!!processingReport || votersLoading}
                    onClick={handleGenerateChowdaryReport}
                >
                    <Download className="mr-2" />
                    {processingReport === 'chowdary_report.csv' ? 'Generating...' : 'Generate Report'}
                </Button>
            </div>
          </div>
          <div className="p-4 border rounded-lg">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="font-semibold">Common Name Report</h3>
                    <p className="text-sm text-muted-foreground">Finds voters with common names like Rao, Venkat, etc.</p>
                </div>
                <Button
                    disabled={!!processingReport || votersLoading}
                    onClick={handleGenerateCommonNameReport}
                >
                    <Download className="mr-2" />
                    {processingReport === 'common_name_report.csv' ? 'Generating...' : 'Generate Report'}
                </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
