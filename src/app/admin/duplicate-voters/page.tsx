'use client';

import { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function DuplicateVotersPage() {
  const { role, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || role !== 'admin') return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  useEffect(() => {
    if (!isRoleLoading && role !== 'admin') {
      router.push('/my-voters');
    }
  }, [role, isRoleLoading, router]);

  const duplicateVoters = useMemo(() => {
    if (!voters) return [];

    const votersByPart: { [partNo: string]: Voter[] } = {};

    // 1. Group voters by partNo
    voters.forEach(voter => {
      if (!votersByPart[voter.partNo]) {
        votersByPart[voter.partNo] = [];
      }
      votersByPart[voter.partNo].push(voter);
    });

    const duplicates: { partNo: string; epicId: string; voters: Voter[] }[] = [];

    // 2. For each part, find duplicate epicIds
    for (const partNo in votersByPart) {
      const partVoters = votersByPart[partNo];
      const votersByEpicIdInPart: { [epicId: string]: Voter[] } = {};

      partVoters.forEach(voter => {
        if (voter.epicId && voter.epicId.trim() !== '') {
          const cleanedEpicId = voter.epicId.trim().toLowerCase();
          if (!votersByEpicIdInPart[cleanedEpicId]) {
            votersByEpicIdInPart[cleanedEpicId] = [];
          }
          votersByEpicIdInPart[cleanedEpicId].push(voter);
        }
      });
      
      for (const epicId in votersByEpicIdInPart) {
        const group = votersByEpicIdInPart[epicId];
        if (group.length > 1) {
          duplicates.push({ partNo, epicId, voters: group });
        }
      }
    }

    return duplicates;
  }, [voters]);

  if (isRoleLoading || votersLoading) {
    return <div className="flex items-center justify-center h-screen">Loading Duplicate Records...</div>;
  }
  
  if (role !== 'admin') {
     return <div className="flex items-center justify-center h-screen">Access Denied.</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card className="border-accent">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
              <AlertCircle className="h-6 w-6 text-accent" />
            </div>
            <div>
              <CardTitle>Duplicate Voter Records</CardTitle>
              <CardDescription>
                The following voters have duplicate entries within the same part, based on their Voter ID (EPIC). This is likely a data entry error and should be reviewed.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {duplicateVoters.length > 0 ? (
            <Accordion type="multiple" className="w-full space-y-2">
              {duplicateVoters.map(({ partNo, epicId, voters }) => (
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
              <p className="text-lg font-medium">No Duplicate Records Found</p>
              <p className="text-muted-foreground">The system did not find any voters with the same Voter ID within the same part number.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
