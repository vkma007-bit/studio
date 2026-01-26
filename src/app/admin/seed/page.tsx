'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useFirestore } from '@/firebase';
import { seedDatabase } from '@/lib/seed';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Database, Terminal, Trash2, AlertTriangle } from 'lucide-react';
import { collection, getDocs, query, writeBatch } from 'firebase/firestore';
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


export default function SeedPage() {
  const { role, isRoleLoading, user } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const [isSeeding, setIsSeeding] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (role !== 'admin') {
      router.push('/my-voters');
    }
  }, [isRoleLoading, user, role, router]);

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      await seedDatabase(firestore);
      toast({
        title: 'Database Seeded',
        description: 'Sample agents and voters have been added where collections were empty.',
      });
      router.push('/'); // Redirect to home to see the data
    } catch (error: any) {
      console.error(error);
      toast({
        variant: 'destructive',
        title: 'Seeding Failed',
        description: error.message || 'An unexpected error occurred.',
      });
    } finally {
      setIsSeeding(false);
    }
  };

  const handleClearVoters = async () => {
    setIsClearing(true);
    try {
      const votersCollection = collection(firestore, 'voters');
      const querySnapshot = await getDocs(query(votersCollection));

      if (querySnapshot.empty) {
        toast({ title: 'No voters to clear', description: 'The voters collection is already empty.' });
        setIsClearing(false);
        return;
      }
      
      const batchSize = 500;
      const totalDocs = querySnapshot.size;

      for (let i = 0; i < totalDocs; i += batchSize) {
        const batch = writeBatch(firestore);
        const chunk = querySnapshot.docs.slice(i, i + batchSize);
        chunk.forEach(doc => {
          batch.delete(doc.ref);
        });
        await batch.commit();
      }

      toast({
        title: 'Voters Cleared',
        description: `Successfully deleted ${totalDocs} voter documents.`,
      });
    } catch (error: any) {
      console.error(error);
      toast({
        variant: 'destructive',
        title: 'Clearing Failed',
        description: error.message || 'An unexpected error occurred.',
      });
    } finally {
      setIsClearing(false);
    }
  };


  if (isRoleLoading || !user || role !== 'admin') {
      return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="max-w-2xl mx-auto space-y-8">
        <Card>
            <CardHeader>
            <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Database className="h-6 w-6 text-primary" />
                </div>
                <div>
                    <CardTitle>Seed Database</CardTitle>
                    <CardDescription>
                        Populate your database with sample data for testing.
                    </CardDescription>
                </div>
            </div>
            </CardHeader>
            <CardContent>
            <Alert className="mb-6">
                <Terminal className="h-4 w-4" />
                <AlertTitle>Important Information</AlertTitle>
                <AlertDescription>
                    <ul className="list-disc pl-5 space-y-1">
                    <li>This action can add 2 sample agents and 4 sample voters.</li>
                    <li>To prevent data duplication, this process will only add data to a collection ('agents' or 'voters') if it is currently empty. If a collection already has data, it will be skipped.</li>
                    <li>The sample agents use placeholder IDs. To make them functional, create users in Firebase Authentication and update the document IDs in the `agents` collection to match the new User UIDs.</li>
                    </ul>
                </AlertDescription>
            </Alert>

            <Button onClick={handleSeed} disabled={isSeeding || isClearing} className="w-full">
                {isSeeding ? 'Seeding...' : 'Seed Database with Sample Data'}
            </Button>
            </CardContent>
        </Card>

        <Card className="border-destructive">
            <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                        <Trash2 className="h-6 w-6 text-destructive" />
                    </div>
                    <div>
                        <CardTitle>Clear Voter Data</CardTitle>
                        <CardDescription>
                            Permanently delete all documents from the voters collection.
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <Alert variant="destructive" className="mb-6">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Warning: Destructive Action</AlertTitle>
                    <AlertDescription>
                        This will permanently delete all voter data from your database. This action is irreversible and the data cannot be recovered. Proceed with caution.
                    </AlertDescription>
                </Alert>

                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant="destructive" className="w-full" disabled={isSeeding || isClearing}>
                          {isClearing ? 'Clearing Data...' : 'Clear All Voter Data'}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This will permanently delete all voter records. This action cannot be undone. Are you sure you want to proceed?
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleClearVoters} className="bg-destructive hover:bg-destructive/90">
                                Yes, delete all voters
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </CardContent>
        </Card>
       </div>
    </div>
  );
}
