'use client';

import { useState, useMemo, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { Voter } from '@/lib/types';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Trash2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Label } from '@/components/ui/label';

export default function BulkDeletePage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [selectedPartNo, setSelectedPartNo] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [progress, setProgress] = useState(0);
  const [votersInPart, setVotersInPart] = useState(0);

  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (role !== 'superadmin') {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

  const uniquePartNos = useMemo(() => {
    if (!voters) return [];
    const partNos = new Set(voters.map(v => v.partNo));
    return Array.from(partNos).sort((a, b) => {
        const numA = parseInt(a, 10);
        const numB = parseInt(b, 10);
        if (!isNaN(numA) && !isNaN(numB)) {
            return numA - numB;
        }
        return a.localeCompare(b);
    });
  }, [voters]);

  useEffect(() => {
    if (selectedPartNo && voters) {
        const count = voters.filter(v => v.partNo === selectedPartNo).length;
        setVotersInPart(count);
    } else {
        setVotersInPart(0);
    }
  }, [selectedPartNo, voters]);

  const handleDelete = async () => {
    setShowConfirmDialog(false);
    if (!selectedPartNo) {
      toast({ variant: 'destructive', title: 'No Part No. Selected', description: 'Please select a part number to delete.' });
      return;
    }
    setIsProcessing(true);
    setProgress(0);

    const votersRef = collection(firestore, 'voters');
    const q = query(votersRef, where('partNo', '==', selectedPartNo));
    const querySnapshot = await getDocs(q);
    const totalDocsToDelete = querySnapshot.size;
    let deletedCount = 0;

    if (totalDocsToDelete === 0) {
        toast({ title: 'No Voters Found', description: `No voters found for Part No. ${selectedPartNo}.` });
        setIsProcessing(false);
        return;
    }

    try {
        const batchSize = 500;
        for (let i = 0; i < querySnapshot.docs.length; i += batchSize) {
            const batch = writeBatch(firestore);
            const chunk = querySnapshot.docs.slice(i, i + batchSize);
            chunk.forEach(doc => batch.delete(doc.ref));
            await batch.commit();
            deletedCount += chunk.length;
            setProgress(Math.round((deletedCount / totalDocsToDelete) * 100));
        }

        toast({
            title: 'Deletion Successful',
            description: `Successfully deleted ${deletedCount} voters from Part No. ${selectedPartNo}.`,
        });
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Deletion Error',
            description: error.message || 'An unexpected error occurred.',
        });
    } finally {
        setIsProcessing(false);
        setSelectedPartNo('');
        setProgress(0);
    }
  };

  if (isRoleLoading || votersLoading || agentProfile?.requiresPasswordChange || role !== 'superadmin') {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will permanently delete ALL {votersInPart} voter records from Part No. <span className="font-bold">{selectedPartNo}</span>. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className='bg-destructive hover:bg-destructive/90'>Yes, Delete Voters</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <Trash2 className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <CardTitle>Bulk Delete by Part No.</CardTitle>
              <CardDescription>Select a part number to permanently delete all associated voters.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label htmlFor="part-no-select">Part Number</Label>
            <Select
              onValueChange={setSelectedPartNo}
              value={selectedPartNo}
              disabled={isProcessing || votersLoading}
            >
              <SelectTrigger id="part-no-select">
                <SelectValue placeholder={votersLoading ? "Loading parts..." : "Select a part number"} />
              </SelectTrigger>
              <SelectContent>
                {uniquePartNos.map(partNo => (
                  <SelectItem key={partNo} value={partNo}>{partNo}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {selectedPartNo && !isProcessing && (
              <p className="text-center text-sm text-muted-foreground">
                  Found <span className="font-bold text-foreground">{votersInPart}</span> voters in Part No. <span className="font-bold text-foreground">{selectedPartNo}</span>.
              </p>
          )}

          {isProcessing && (
            <div className="space-y-2">
                <Progress value={progress} className="w-full" />
                <p className="text-sm text-muted-foreground text-center">
                    Deleting... {progress}%
                </p>
            </div>
          )}

          <Button
            variant="destructive"
            className="w-full"
            disabled={!selectedPartNo || isProcessing}
            onClick={() => setShowConfirmDialog(true)}
          >
            <Trash2 className="mr-2" />
            Delete Voters from Part No. {selectedPartNo || ''}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
