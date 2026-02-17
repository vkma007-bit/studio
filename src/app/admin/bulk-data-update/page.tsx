'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, getDocs, writeBatch, documentId } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Database, UploadCloud } from 'lucide-react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { Voter } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type UpdateSummary = {
    total: number;
    updated: number;
    notFound: number;
    errors: number;
};

export default function BulkDataUpdatePage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  // States for Division Update
  const [selectedPartNo, setSelectedPartNo] = useState<string>('');
  const [divisionValue, setDivisionValue] = useState('');
  const [isProcessingDivision, setIsProcessingDivision] = useState(false);
  const [divisionProgress, setDivisionProgress] = useState(0);

  // States for Landmark Update
  const [landmarkVoterIds, setLandmarkVoterIds] = useState('');
  const [landmarkValue, setLandmarkValue] = useState('');
  const [isProcessingLandmark, setIsProcessingLandmark] = useState(false);
  const [landmarkProgress, setLandmarkProgress] = useState(0);
  const [landmarkSummary, setLandmarkSummary] = useState<UpdateSummary | null>(null);

  // States for Community Update
  const [communityVoterIds, setCommunityVoterIds] = useState('');
  const [communityValue, setCommunityValue] = useState('');
  const [isProcessingCommunity, setIsProcessingCommunity] = useState(false);
  const [communityProgress, setCommunityProgress] = useState(0);
  const [communitySummary, setCommunitySummary] = useState<UpdateSummary | null>(null);
  
  // Generic confirmation dialog state
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmDetails, setConfirmDetails] = useState({ title: '', description: '' });

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role !== 'admin' && role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const uniquePartNos = useMemo(() => {
    if (!voters) return [];
    const partNos = new Set(voters.map(v => v.partNo));
    return Array.from(partNos).sort((a, b) => {
        const numA = parseInt(a, 10);
        const numB = parseInt(b, 10);
        if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
        return a.localeCompare(b);
    });
  }, [voters]);

  const handleUpdateByEpicId = async (
    ids: string, 
    value: string, 
    field: 'landmark' | 'community',
    setIsProcessing: (is: boolean) => void,
    setProgress: (p: number) => void,
    setSummary: (s: UpdateSummary | null) => void
  ) => {
    if (!ids.trim() || !value.trim()) {
      toast({ variant: 'destructive', title: 'Missing Information', description: 'Please provide both EPIC IDs and a value to set.' });
      return;
    }
    
    setIsProcessing(true);
    setProgress(0);
    setSummary(null);

    const epicIds = ids.split(',').map(id => id.trim().toUpperCase()).filter(id => id);
    const votersRef = collection(firestore, 'voters');
    let summary: UpdateSummary = { total: epicIds.length, updated: 0, notFound: 0, errors: 0 };
    const foundEpicIds = new Set<string>();

    const epicIdChunks: string[][] = [];
    for (let i = 0; i < epicIds.length; i += 30) {
        epicIdChunks.push(epicIds.slice(i, i + 30));
    }

    for (let i = 0; i < epicIdChunks.length; i++) {
        const chunk = epicIdChunks[i];
        try {
            const q = query(votersRef, where('epicId', 'in', chunk));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                const batch = writeBatch(firestore);
                querySnapshot.forEach(docSnap => {
                    batch.update(docSnap.ref, { [field]: value });
                    const voter = docSnap.data() as Voter;
                    foundEpicIds.add(voter.epicId.toUpperCase());
                });
                await batch.commit();
                summary.updated += querySnapshot.size;
            }
        } catch (e) {
            console.error("Error processing chunk:", chunk, e);
            summary.errors += chunk.length;
        }
        setProgress(Math.round(((i + 1) / epicIdChunks.length) * 100));
    }

    summary.notFound = epicIds.filter(id => !foundEpicIds.has(id)).length;
    setSummary(summary);
    toast({ title: 'Update Complete', description: `Updated: ${summary.updated}, Not Found: ${summary.notFound}, Errors: ${summary.errors}` });
    setIsProcessing(false);
  };

  const handleUpdateDivision = async () => {
    setShowConfirmDialog(false);
    if (!selectedPartNo || !divisionValue.trim()) {
      toast({ variant: 'destructive', title: 'Missing Information', description: 'Please select a Part No. and enter a Division value.' });
      return;
    }

    setIsProcessingDivision(true);
    setDivisionProgress(0);
    
    const votersRef = collection(firestore, 'voters');
    const q = query(votersRef, where('partNo', '==', selectedPartNo));
    const querySnapshot = await getDocs(q);
    const totalDocs = querySnapshot.size;
    let processedCount = 0;

    if (totalDocs === 0) {
        toast({ title: 'No voters found', description: `No voters found for Part No. ${selectedPartNo}.`});
        setIsProcessingDivision(false);
        return;
    }

    try {
        const batchSize = 500;
        for (let i = 0; i < querySnapshot.docs.length; i += batchSize) {
            const batch = writeBatch(firestore);
            const chunk = querySnapshot.docs.slice(i, i + batchSize);
            chunk.forEach(doc => batch.update(doc.ref, { division: divisionValue }));
            await batch.commit();
            processedCount += chunk.length;
            setDivisionProgress(Math.round((processedCount / totalDocs) * 100));
        }
        toast({ title: 'Update Successful', description: `Updated ${processedCount} voters in Part No. ${selectedPartNo}.`});
    } catch (error: any) {
        toast({ variant: 'destructive', title: 'Update Error', description: error.message });
    } finally {
        setIsProcessingDivision(false);
    }
  };

  const triggerConfirm = (action: () => void, title: string, description: string) => {
    setConfirmAction(() => action); // Ensure a new function reference
    setConfirmDetails({ title, description });
    setShowConfirmDialog(true);
  };

  if (isRoleLoading || votersLoading || agentProfile?.requiresPasswordChange || (role !== 'admin' && role !== 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirmDetails.title}</AlertDialogTitle>
                <AlertDialogDescription>
                   {confirmDetails.description} This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => confirmAction && confirmAction()}>Yes, Update</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

      <Card className="max-w-4xl mx-auto">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Database className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Bulk Data Update</CardTitle>
              <CardDescription>Update voter data in batches using various methods.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="division">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="division">Division</TabsTrigger>
              <TabsTrigger value="landmark">Landmark</TabsTrigger>
              <TabsTrigger value="community" disabled={role !== 'superadmin'}>Community</TabsTrigger>
            </TabsList>
            
            {/* Division Update Tab */}
            <TabsContent value="division" className="mt-6">
              <div className="space-y-6">
                <div>
                  <Label htmlFor="part-no-select">Part Number</Label>
                  <Select onValueChange={setSelectedPartNo} value={selectedPartNo} disabled={isProcessingDivision || votersLoading}>
                    <SelectTrigger id="part-no-select">
                      <SelectValue placeholder={votersLoading ? "Loading parts..." : "Select a part number"} />
                    </SelectTrigger>
                    <SelectContent>
                      {uniquePartNos.map(partNo => (<SelectItem key={partNo} value={partNo}>{partNo}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="division-value">Division Name</Label>
                  <Input id="division-value" value={divisionValue} onChange={(e) => setDivisionValue(e.target.value)} placeholder="e.g., Ward 5, Sector A" disabled={isProcessingDivision} />
                </div>
                {isProcessingDivision && (
                  <div className="space-y-2">
                    <Progress value={divisionProgress} />
                    <p className="text-sm text-muted-foreground text-center">Updating... {divisionProgress}%</p>
                  </div>
                )}
                <Button className="w-full" disabled={!selectedPartNo || !divisionValue.trim() || isProcessingDivision} onClick={() => triggerConfirm(handleUpdateDivision, `Update Division for Part No. ${selectedPartNo}?`, `This will set the Division to "${divisionValue}" for ALL voters in Part No. ${selectedPartNo}.`)}>
                    <UploadCloud className="mr-2" /> Update Division
                </Button>
              </div>
            </TabsContent>

            {/* Landmark Update Tab */}
            <TabsContent value="landmark" className="mt-6">
               <div className="space-y-6">
                <div>
                  <Label htmlFor="landmark-ids">Voter EPIC IDs</Label>
                  <Textarea id="landmark-ids" placeholder="Paste comma-separated EPIC IDs here" className="h-32" value={landmarkVoterIds} onChange={(e) => setLandmarkVoterIds(e.target.value)} disabled={isProcessingLandmark} />
                </div>
                <div>
                  <Label htmlFor="landmark-value">Landmark Name</Label>
                  <Input id="landmark-value" value={landmarkValue} onChange={(e) => setLandmarkValue(e.target.value)} placeholder="e.g., Near City Hall" disabled={isProcessingLandmark} />
                </div>
                {isProcessingLandmark && (
                  <div className="space-y-2">
                    <Progress value={landmarkProgress} />
                    <p className="text-sm text-muted-foreground text-center">Updating... {landmarkProgress}%</p>
                  </div>
                )}
                {landmarkSummary && (
                    <Card>
                        <CardHeader className='p-4'><CardTitle className='text-base'>Update Summary</CardTitle></CardHeader>
                        <CardContent className='p-4 pt-0 text-sm grid grid-cols-3 gap-2 text-center'>
                            <p>Total: <span className='font-bold'>{landmarkSummary.total}</span></p>
                            <p>Updated: <span className='font-bold text-green-600'>{landmarkSummary.updated}</span></p>
                            <p>Not Found: <span className='font-bold text-red-600'>{landmarkSummary.notFound}</span></p>
                        </CardContent>
                    </Card>
                )}
                <Button className="w-full" disabled={!landmarkVoterIds.trim() || !landmarkValue.trim() || isProcessingLandmark} onClick={() => triggerConfirm(() => handleUpdateByEpicId(landmarkVoterIds, landmarkValue, 'landmark', setIsProcessingLandmark, setLandmarkProgress, setLandmarkSummary), `Update Landmark?`, `This will set the Landmark to "${landmarkValue}" for ${landmarkVoterIds.split(',').length} provided EPIC IDs.`)}>
                    <UploadCloud className="mr-2" /> Update Landmark
                </Button>
               </div>
            </TabsContent>
            
            {/* Community Update Tab */}
            <TabsContent value="community" className="mt-6">
              {role === 'superadmin' ? (
                <div className="space-y-6">
                  <div>
                    <Label htmlFor="community-ids">Voter EPIC IDs</Label>
                    <Textarea id="community-ids" placeholder="Paste comma-separated EPIC IDs here" className="h-32" value={communityVoterIds} onChange={(e) => setCommunityVoterIds(e.target.value)} disabled={isProcessingCommunity} />
                  </div>
                  <div>
                    <Label htmlFor="community-value">Community Name</Label>
                    <Input id="community-value" value={communityValue} onChange={(e) => setCommunityValue(e.target.value)} placeholder="e.g., Community A" disabled={isProcessingCommunity} />
                  </div>
                  {isProcessingCommunity && (
                    <div className="space-y-2">
                      <Progress value={communityProgress} />
                      <p className="text-sm text-muted-foreground text-center">Updating... {communityProgress}%</p>
                    </div>
                  )}
                  {communitySummary && (
                      <Card>
                          <CardHeader className='p-4'><CardTitle className='text-base'>Update Summary</CardTitle></CardHeader>
                          <CardContent className='p-4 pt-0 text-sm grid grid-cols-3 gap-2 text-center'>
                              <p>Total: <span className='font-bold'>{communitySummary.total}</span></p>
                              <p>Updated: <span className='font-bold text-green-600'>{communitySummary.updated}</span></p>
                              <p>Not Found: <span className='font-bold text-red-600'>{communitySummary.notFound}</span></p>
                          </CardContent>
                      </Card>
                  )}
                  <Button className="w-full" disabled={!communityVoterIds.trim() || !communityValue.trim() || isProcessingCommunity} onClick={() => triggerConfirm(() => handleUpdateByEpicId(communityVoterIds, communityValue, 'community', setIsProcessingCommunity, setCommunityProgress, setCommunitySummary), `Update Community?`, `This will set the Community to "${communityValue}" for ${communityVoterIds.split(',').length} provided EPIC IDs.`)}>
                      <UploadCloud className="mr-2" /> Update Community
                  </Button>
                </div>
              ) : (
                <p className="text-muted-foreground text-center mt-12">This feature is only available to Super Admins.</p>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
