'use client';

import { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { FileDiff } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function DuplicateVotersPage() {
  const { role, agentProfile, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const allowedRoles = ['admin', 'superadmin'];

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  useEffect(() => {
    if (isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!role || !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [role, agentProfile, isRoleLoading, router]);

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
  
  if (isRoleLoading || votersLoading || agentProfile?.requiresPasswordChange || !role || !allowedRoles.includes(role)) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card className="border-blue-400">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10">
              <FileDiff className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <CardTitle>Cross-Part Duplicates Report</CardTitle>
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
