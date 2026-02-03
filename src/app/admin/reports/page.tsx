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
  const [exportingReport, setExportingReport] = useState<string | null>(null);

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

  const exportData = (data: Voter[], reportName: string, fileName: string) => {
    if (data.length === 0) {
      toast({ title: 'No matching voters found', description: `No voters found for the ${reportName} report.` });
      return;
    }
    
    const dataToExport = data.map(v => ({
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
    link.setAttribute('download', fileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({ title: 'Export Successful', description: `${data.length} records exported.` });
  };
  
  const handleExportLancoVoters = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('lanco');

    const lancoRegex = /\b(lanco|l\s?h|lh\s?\d+|lh-\d+)\b/i;
    const lancoVoters = voters.filter(voter => 
        (voter.address && lancoRegex.test(voter.address)) || 
        (voter.fullAddress && lancoRegex.test(voter.fullAddress))
    );
    
    exportData(lancoVoters, 'Lanco Voters', 'lanco-voters-report.csv');
    setExportingReport(null);
  };

  const handleExportMyHomeAvatar = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('my-home-avatar');
    const keywordRegex = /My Home Avatar/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'My Home Avatar', 'my-home-avatar-report.csv');
    setExportingReport(null);
  };

  const handleExportPrestigeHighFields = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('prestige-high-fields');
    const keywordRegex = /Prestige High Fields/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Prestige High Fields', 'prestige-high-fields-report.csv');
    setExportingReport(null);
  };

  const handleExportLansumEtania = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('lansum-etania');
    const keywordRegex = /Lansum Etania/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Lansum Etania', 'lansum-etania-report.csv');
    setExportingReport(null);
  };
  
  const handleExportHallmarkSilvanus = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('hallmark-silvanus');
    const keywordRegex = /Hallmark Silvanus/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Hallmark Silvanus', 'hallmark-silvanus-report.csv');
    setExportingReport(null);
  };

  const handleExportHallmarkTranquil = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('hallmark-tranquil');
    const keywordRegex = /Hallmark Tranquil/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Hallmark Tranquil', 'hallmark-tranquil-report.csv');
    setExportingReport(null);
  };

  const handleExportHallmarkPrimera = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('hallmark-primera');
    const keywordRegex = /Hallmark Primera/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Hallmark Primera', 'hallmark-primera-report.csv');
    setExportingReport(null);
  };

  const handleExportFortuneGreenHomes = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('fortune-green-homes');
    const keywordRegex = /Fortune Green Homes/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Fortune Green Homes', 'fortune-green-homes-report.csv');
    setExportingReport(null);
  };

  const handleExportAparnaWestside = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('aparna-westside');
    const keywordRegex = /Aparna Westside/i;
    const filteredVoters = voters.filter(voter => 
        (voter.address && keywordRegex.test(voter.address)) || 
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
    );
    exportData(filteredVoters, 'Aparna Westside', 'aparna-westside-report.csv');
    setExportingReport(null);
  };

  const createKeywordHandler = (keyword: string) => {
    return () => {
      if (!voters) {
        toast({ variant: 'destructive', title: 'No voters loaded' });
        return;
      }
      const stateName = keyword.toLowerCase().replace(/\s+/g, '-');
      setExportingReport(stateName);
      const keywordRegex = new RegExp(keyword, 'i');
      const filteredVoters = voters.filter(voter =>
        (voter.address && keywordRegex.test(voter.address)) ||
        (voter.fullAddress && keywordRegex.test(voter.fullAddress))
      );
      exportData(filteredVoters, keyword, `${stateName}-report.csv`);
      setExportingReport(null);
    };
  };

  const gatedCommunityKeywords = [
    'lanco hills', 'anuhar nature', 'harivillu', 'art of living', 'prestige highfields', 'anuhar art', 'begonia homes', 'hallmark gardenia', 'lansum etania apartments', 'anuhar colors', 'lanco hills apartments', 'aditya fort view', 'hallmark rain', 'r k residency', 'tvs lake view', 'sri sai nandanam', 'cyber e park', 'hallmark empyrean', 'anuhar morning', 'bm shreya homes', 'rami reddy towers', 'sai ram towers', 'amrutha sai residency', 'fortune nest', 'sai srinivasa nilayam', 'sri sai avenue', 'aryamitra aerium', 'siri balaji residency', 'dr ysr enclave', 'classic pearl residency', 'green living apartments', 'sri balaji residency', 'hallmark rainbow', 'the nest', 'harivillu apartments', 'ajr residency', 'hallmark vicinia', 'anuhar exotica', 'fortune greenhomes', 'jewel crown apartment', 'the nest apartment', 'aryamitra crest', 'vajra jasmine county', 'green living', 'riddhis golden nest', 'aparna elixir', 'hallmark rai', 'sai ram residency', 'aryamitra orchids', 'vaishnavi enclave', 'hallmark rejoice', 'smr harmika', 'hallmark rain valley', 'fortune sidha', 'sai ram plaza', 'primark high view', 'r k county', 'sree sai avenue', 'myhome avatar', 'sri sai balaji', 'aryamitra flowers', 'golden oriole apartments', 'hallmark palm', 'aryamitra pine', 'palm breeze villas', 'rv fortune nest', 'pinnacle hill view', 'm shreya homes', 'capital green apartment', 'sai veera enclave', 'anuhar timbre', 'aryamitra oaktree', 'manasa aishita enclave', 'kalyans anshita pride', 'sri sai sannidhi', 'medha sk homes', 'hallmark ruby', 'suja hill paradise', 'sunyuga hill view', 'sai kishore residency', 'sai balaji heights', 'om sai residency', 'kalyans platinum valley', 'eternal ramesh villa', 'ask prajwal enclave', 'hallmark raintree', 'jai hind valley', 'akshaya enclave', 'aditya enclave', 'mana lake view', 'sree ganesh residency', 'sai krishna residency', 'ssd y3 apartments', 'aditya arcade', 'aryamitra butterfly', 'elite fort apartment', 'green space pride', 'satyam hill view', 'aryamitra flemingo', 'anuhar woods', 'r r village', 'hallmark green living', 'sai sannidhi enclave', 'aryamitra magnolia', 'western plaza', 'lotus homes', 'sai baba residency', 'dns pride', 'syams vintage towers', 'sri sairam residency', 'g s heights', 'aditya athena', 'the royale suites', 'sai ram heights', 'sri sahiti enclave', 'sai akil residency', 'svs gurukrupa heights', 'n 7 heights', 'aryamitra pinetree', 'fortune apartments', 'star sree nilayam', 'chandeeswara unique residency', 'sandy springs', 'kavuri ridge apartments', 'ashoka liviano apartments', 'hallmark ridge', 'central park apartment', 'anuhar rhythm', 'vikram ria heights', 'navya pride apartment', 'rk residency', 'indra chandra enclave', 'vss shree homes', 'akruti senor heights', '9 star plaza', 'kalyans priyanka towers', 'la wonder apartment', 'sai sudarshan enclave', 'anuhar ramireddy', 'block3 myhome avatar', 'cosy homes', 'river shades apartments', 'aryamitra alpine', 'hill crest apartment', 'aditya residency', 'curious homes', 'manzil residency', 'star woods', 'sree rama residency', 'kbs sai residency', 'jayakrishna towers', 'green space residency', 'hallmark reed', 'hallmark reedtree', 'ruchi palace', 'hallmark rainvalley', 'sri laxmi residency', 'prime highland park', 'amrutha sai nilayam', 'swarna palace', 'floatilla apartments', 'fort view residency', 'jaihind valley', 'hallmark springfield', 'dhyanish homes', 'jaihind asr heights', 'sri varsha residency', 'r vrindavan enclave', 'anuhar naturewalk', 'sampada residency', 'sai shanthi residency', 'high view apartment', 'ananda palm springs', 'sk karthik heights', 'tulip residency'
  ];

  const reportHandlers = useMemo(() => {
    const handlers: { [key: string]: () => void } = {};
    for (const keyword of gatedCommunityKeywords) {
      handlers[keyword] = createKeywordHandler(keyword);
    }
    return handlers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voters]);
  
  const handleExportMuslimVoters = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('muslims');

    const muslimNames = [
      'mohammed', 'mohd', 'shaik', 'sheik', 'sheikh', 'sayed', 'mirza', 'ali', 'khan',
      'pathan', 'pasha', 'hussain', 'ahmed', 'baig', 'uddin', 'bin', 'aziz', 'basha',
      'begum', 'fatima', 'fathima', 'sultana', 'jabeen', 'farheen', 'malik', 'taratr',
      'qureshi', 'ansari', 'abdullah', 'hussein', 'bilal', 'sarah', 'ibrahim', 'mustafa',
      'osman', 'rahman', 'rehman', 'saleem', 'shah', 'siddiqui', 'farooqi', 'yusuf',
      'muhammad', 'zoya', 'abdul', 'syed', 'md', 'ibn', 'aisha', 'mariam'
    ];

    const muslimNameRegex = new RegExp(`\\b(${muslimNames.join('|')})\\b`, 'i');

    const muslimVoters = voters.filter(voter => 
        (voter.name && muslimNameRegex.test(voter.name)) || 
        (voter.fatherName && muslimNameRegex.test(voter.fatherName))
    );
    
    exportData(muslimVoters, 'Muslim Voters', 'muslim-voters-report.csv');
    setExportingReport(null);
  };

  const handleExportReddyVoters = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('reddy');

    const reddyRegex = /reddy/i;

    const reddyVoters = voters.filter(voter => 
        (voter.name && reddyRegex.test(voter.name)) || 
        (voter.fatherName && reddyRegex.test(voter.fatherName))
    );
    
    exportData(reddyVoters, 'Reddy Voters', 'reddy-voters-report.csv');
    setExportingReport(null);
  };

  const handleExportKammaVoters = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('kamma');

    const kammaSurnames = [
      'Abbineni', 'Abburi', 'Achanta', 'Adusumilli', 'Akkineni', 'Alapati', 'Alluri', 'Anumolu', 'Appasani', 'Arekapudi', 'Atluri', 'Attaluri', 'Avula', 'Balina', 'Balineni', 'Balusu', 'Bandaru', 'Bandlamudi', 'Bapatla', 'Bellamkonda', 'Bobba', 'Chalasani', 'Challagundla', 'Chaparala', 'Chennupati', 'Cherukuri', 'Chigurupati', 'Chirumamilla', 'Chittineni', 'Chowdary', 'Daggubati', 'Damacherla', 'Dammalapati', 'Dandamudi', 'Devineni', 'Gadde', 'Galla', 'Gangineni', 'Ganne', 'Garapati', 'Garikapati', 'Gavini', 'Gogineni', 'Goli', 'Guntupalli', 'Gurram', 'Guthikonda', 'Inavolu', 'Inturi', 'Jagarlamudi', 'Jampala', 'Jonnalagadda', 'Kadiyala', 'Kakani', 'Kakarla', 'Kakollu', 'Kakumanu', 'Kalagara', 'Kamepalli', 'Kamineni', 'Kanagala', 'Kanakamedala', 'Kanneganti', 'Kantamneni', 'Kantamaneni', 'Kanumuri', 'Karumanchi', 'Katragadda', 'Kavuru', 'Kaza', 'Kilaru', 'Kodali', 'Koduru', 'Koganti', 'Kolla', 'Kommineni', 'Koneru', 'Kosaraju', 'Lagadapati', 'Madala', 'Maganti', 'Malineni', 'Malyala', 'Mandava', 'Mullapudi', 'Musunuru', 'Myneni', 'Nadendla', 'Nandamuri', 'Nimmagadda', 'Padmanabhuni', 'Paladugu', 'Paruchuri', 'Patibandla', 'Pemmasani', 'Pinnamaneni', 'Potluri', 'Rama', 'Ramineni', 'Ravella', 'Rayapati', 'Samineni', 'Sayapaneni', 'Talluri', 'Thotakura', 'Vallabhaneni', 'Vasireddy', 'Veeramachaneni', 'Venigalla', 'Yaragadda', 'Yarlagadda', 'Yelamanchili', 'kamma', 'chundru', 'marni', 'naidu'
    ];
    const kammaRegex = new RegExp(`\\b(${kammaSurnames.join('|')})\\b`, 'i');

    const kammaVoters = voters.filter(voter => {
        const name = voter.name || '';
        const fatherName = voter.fatherName || '';
        return kammaRegex.test(name) || kammaRegex.test(fatherName);
    });
    
    exportData(kammaVoters, 'Kamma Voters', 'kamma-voters-report.csv');
    setExportingReport(null);
  };

  const handleExportCommonNames = () => {
    if (!voters) {
      toast({ variant: 'destructive', title: 'No voters loaded' });
      return;
    }
    setExportingReport('common-names');

    const commonNames = ['venkat', 'lakshmi', 'rao', 'srinu', 'srinivas', 'kumar', 'laxmi', 'sandhya', 'keerthi', 'sneha', 'tulasi', 'sunitha', 'manideep', 'bhargavi', 'mounika'];
    const commonNamesRegex = new RegExp(`\\b(${commonNames.join('|')})\\b`, 'i');

    const commonNamesVoters = voters.filter(voter => 
        (voter.name && commonNamesRegex.test(voter.name)) || 
        (voter.fatherName && commonNamesRegex.test(voter.fatherName))
    );
    
    exportData(commonNamesVoters, 'Common Names Voters', 'common-names-voters-report.csv');
    setExportingReport(null);
  };

  if (isRoleLoading || votersLoading || agentsLoading || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <FileSpreadsheet className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold">Export Reports</h1>
          <p className="text-muted-foreground">Generate and download specific voter reports in CSV format.</p>
        </div>
      </div>

      <div className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>Gated Communities</CardTitle>
            <CardDescription>Reports for specific gated communities based on address.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Lanco Voters Report</CardTitle>
                <CardDescription className="flex-grow">
                  Exports a list of all voters whose address contains "Lanco", "LH", or similar variations.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportLancoVoters} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'lanco' ? 'Exporting...' : 'Export Lanco Voters'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">My Home Avatar Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "My Home Avatar" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportMyHomeAvatar} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'my-home-avatar' ? 'Exporting...' : 'Export My Home Avatar'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Prestige High Fields Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Prestige High Fields" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportPrestigeHighFields} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'prestige-high-fields' ? 'Exporting...' : 'Export Prestige High Fields'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Lansum Etania Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Lansum Etania" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportLansumEtania} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'lansum-etania' ? 'Exporting...' : 'Export Lansum Etania'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Hallmark Silvanus Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Hallmark Silvanus" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportHallmarkSilvanus} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'hallmark-silvanus' ? 'Exporting...' : 'Export Hallmark Silvanus'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Hallmark Tranquil Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Hallmark Tranquil" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportHallmarkTranquil} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'hallmark-tranquil' ? 'Exporting...' : 'Export Hallmark Tranquil'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Hallmark Primera Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Hallmark Primera" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportHallmarkPrimera} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'hallmark-primera' ? 'Exporting...' : 'Export Hallmark Primera'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Fortune Green Homes Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Fortune Green Homes" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportFortuneGreenHomes} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'fortune-green-homes' ? 'Exporting...' : 'Export Fortune Green Homes'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Aparna Westside Report</CardTitle>
                <CardDescription className="flex-grow">Exports voters with "Aparna Westside" in their address.</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportAparnaWestside} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'aparna-westside' ? 'Exporting...' : 'Export Aparna Westside'}
                </Button>
              </CardContent>
            </Card>
            {gatedCommunityKeywords.map(keyword => {
              const stateName = keyword.toLowerCase().replace(/\s+/g, '-');
              const title = keyword.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
              return (
                <Card className="flex flex-col" key={keyword}>
                  <CardHeader>
                    <CardTitle className="text-lg">{title} Report</CardTitle>
                    <CardDescription className="flex-grow">Exports voters with "{title}" in their address.</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto">
                    <Button onClick={reportHandlers[keyword]} disabled={!!exportingReport} className="w-full">
                      {exportingReport === stateName ? 'Exporting...' : `Export ${title}`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Community/Caste Reports</CardTitle>
            <CardDescription>Reports based on voter name or father's name analysis.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Muslim Names Report</CardTitle>
                <CardDescription className="flex-grow">
                  Exports voters whose name or father's name matches common Muslim naming patterns.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportMuslimVoters} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'muslims' ? 'Exporting...' : 'Export Muslim Voters'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Reddy Report</CardTitle>
                <CardDescription className="flex-grow">
                  Exports voters whose name or father's name contains "Reddy".
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportReddyVoters} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'reddy' ? 'Exporting...' : 'Export Reddy Voters'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Kamma Report</CardTitle>
                <CardDescription className="flex-grow">
                  Exports voters whose name or father's name matches an extensive list of Kamma community surnames.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportKammaVoters} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'kamma' ? 'Exporting...' : 'Export Kamma Voters'}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Common Names Report</CardTitle>
                <CardDescription className="flex-grow">
                  Exports voters whose name or father's name contains common names like Venkat, Lakshmi, Rao, etc.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button onClick={handleExportCommonNames} disabled={!!exportingReport} className="w-full">
                  {exportingReport === 'common-names' ? 'Exporting...' : 'Export Common Names'}
                </Button>
              </CardContent>
            </Card>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
