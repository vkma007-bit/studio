'use client';

import { useMemo, useEffect, useState } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter } from '@/lib/types';
import { collection, query, writeBatch, doc } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Trash, FileDiff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';

export default function DuplicateVotersPage() {
  const { role, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [isDeleting, setIsDeleting] = useState(false);

  const allowedRoles = ['admin', 'superadmin'];

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  useEffect(() => {
    if (!isRoleLoading && (!role || !allowedRoles.includes(role))) {
      router.push('/my-voters');
    }
  }, [role, isRoleLoading, router]);

  const samePartDuplicates = useMemo(() => {
    if (!voters) return [];
    const votersByPart: { [partNo: string]: Voter[] } = {};
    voters.forEach(voter => {
      if (!votersByPart[voter.partNo]) votersByPart[voter.partNo] = [];
      votersByPart[voter.partNo].push(voter);
    });

    const duplicates: { partNo: string; epicId: string; voters: Voter[] }[] = [];
    for (const partNo in votersByPart) {
      const votersByEpicIdInPart: { [epicId: string]: Voter[] } = {};
      votersByPart[partNo].forEach(voter => {
        if (voter.epicId && voter.epicId.trim() !== '') {
          const cleanedEpicId = voter.epicId.trim().toLowerCase();
          if (!votersByEpicIdInPart[cleanedEpicId]) votersByEpicIdInPart[cleanedEpicId] = [];
          votersByEpicIdInPart[cleanedEpicId].push(voter);
        }
      });
      
      for (const epicId in votersByEpicIdInPart) {
        if (votersByEpicIdInPart[epicId].length > 1) {
          duplicates.push({ partNo, epicId, voters: votersByEpicIdInPart[epicId] });
        }
      }
    }
    return duplicates;
  }, [voters]);

  const crossPartDuplicates = useMemo(() => {
    if (!voters) return [];
    const votersByEpicId: { [epicId: string]: Voter[] } = {};
    voters.forEach(voter => {
      if (voter.epicId && voter.epicId.trim() !== '') {
        const cleanedEpicId = voter.epicId.trim().toLowerCase();
        if (!votersByEpicId[cleanedEpicId]) votersByEpicId[cleanedEpicId] = [];
        votersByEpicId[cleanedEpicId].push(voter);
      }
    });

    const duplicates: { epicId: string; voters: Voter[] }[] = [];
    for (const epicId in votersByEpicId) {
      const group = votersByEpicId[epicId];
      if (group.length > 1) {
        const partNumbers = new Set(group.map(v => v.partNo));
        if (partNumbers.size > 1) {
          duplicates.push({ epicId, voters: group });
        }
      }
    }
    return duplicates;
  }, [voters]);
  
  const handleDeleteDuplicates = async () => {
    if (!firestore || samePartDuplicates.length === 0 || role !== 'superadmin') return;

    setIsDeleting(true);
    const batch = writeBatch(firestore);
    let deletedCount = 0;

    samePartDuplicates.forEach(group => {
        const sortedVoters = [...group.voters].sort((a, b) => a.id.localeCompare(b.id));
        const votersToDelete = sortedVoters.slice(1);
        votersToDelete.forEach(voter => {
            const docRef = doc(firestore, 'voters', voter.id);
            batch.delete(docRef);
            deletedCount++;
        });
    });

    try {
        await batch.commit();
        toast({
            title: 'Duplicates Deleted',
            description: `${deletedCount} duplicate voter record(s) have been removed.`,
        });
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Deletion Failed',
            description: error.message || 'An unexpected error occurred.',
        });
    } finally {
        setIsDeleting(false);
    }
  };
  
  const numDuplicatesToDelete = samePartDuplicates.reduce((acc, g) => acc + g.voters.length - 1, 0);

  if (isRoleLoading || votersLoading) {
    return <div className="flex items-center justify-center h-screen">Loading Duplicate Records...</div>;
  }
  
  if (!role || !allowedRoles.includes(role)) {
     return <div className="flex items-center justify-center h-screen">Access Denied.</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-8">
      <Card className="border-destructive">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                <AlertCircle className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <CardTitle>Same-Part Duplicates</CardTitle>
                <CardDescription>
                  Voters with the same Voter ID within the same Part No. This is a likely data error. Superadmins can remove these duplicates.
                </CardDescription>
              </div>
            </div>
            {role === 'superadmin' && samePartDuplicates.length > 0 && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={isDeleting}>
                    <Trash className="mr-2 h-4 w-4" />
                    {isDeleting ? 'Deleting...' : `Delete ${numDuplicatesToDelete} Duplicates`}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action will permanently delete {numDuplicatesToDelete} duplicate voter record(s). For each set, it keeps the oldest entry and deletes the rest. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteDuplicates} className='bg-destructive hover:bg-destructive/90'>Continue & Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {samePartDuplicates.length > 0 ? (
            <Accordion type="multiple" className="w-full space-y-2">
              {samePartDuplicates.map(({ partNo, epicId, voters }) => (
                <AccordionItem value={`${partNo}-${epicId}`} key={`${partNo}-${epicId}`} className="border rounded-lg px-4 bg-card-foreground/5">
                  <AccordionTrigger>
                    <div className="flex justify-between items-center w-full pr-4">
                      <div className='text-left'>
                        <p className="font-medium">{voters[0].name}</p>
                        <p className="text-sm font-mono text-muted-foreground">Voter ID: {epicId}</p>
                        <p className="text-sm text-muted-foreground">in Part No: {partNo}</p>
                      </div>
                      <Badge variant="destructive">{voters.length} Records</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-2 pt-2">
                      {voters.map(voter => (
                        <div key={voter.id} className="flex justify-between items-center p-2 rounded-md border text-sm">
                          <div>
                            <p><span className="font-semibold">Serial No:</span> {voter.serialNo}</p>
                            <p><span className="font-semibold">Age:</span> {voter.age}, <span className="font-semibold">Gender:</span> {voter.gender}</p>
                          </div>
                          <p className="text-muted-foreground truncate max-w-xs">{voter.address}</p>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <div className="text-center py-12">
              <p className="text-lg font-medium">No Same-Part Duplicates Found</p>
              <p className="text-muted-foreground">The system did not find any voters with the same Voter ID within the same part number.</p>
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card className="border-blue-400">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10">
              <FileDiff className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <CardTitle>Cross-Part Duplicates</CardTitle>
              <CardDescription>
                Voters with the same Voter ID found in different Part Nos. This may indicate a voter has moved or is registered in two places. This report is for review only.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {crossPartDuplicates.length > 0 ? (
            <Accordion type="multiple" className="w-full space-y-2">
              {crossPartDuplicates.map(({ epicId, voters }) => (
                <AccordionItem value={`cross-${epicId}`} key={`cross-${epicId}`} className="border rounded-lg px-4 bg-card-foreground/5">
                  <AccordionTrigger>
                    <div className="flex justify-between items-center w-full pr-4">
                      <div className='text-left'>
                        <p className="font-medium">{voters[0].name}</p>
                        <p className="text-sm font-mono text-muted-foreground">Voter ID: {epicId}</p>
                      </div>
                      <Badge variant="secondary">{voters.length} Records</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-2 pt-2">
                      {voters.map(voter => (
                        <div key={voter.id} className="flex justify-between items-start p-2 rounded-md border text-sm">
                           <div>
                            <p><span className="font-semibold">Part No:</span> {voter.partNo}</p>
                            <p><span className="font-semibold">Serial No:</span> {voter.serialNo}</p>
                          </div>
                           <div className='text-right'>
                            <p className="text-muted-foreground">{voter.pollingStationName}</p>
                            <p className="text-xs text-muted-foreground">{voter.pollingStationAddress}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <div className="text-center py-12">
              <p className="text-lg font-medium">No Cross-Part Duplicates Found</p>
              <p className="text-muted-foreground">The system did not find any voters with the same Voter ID across different part numbers.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
