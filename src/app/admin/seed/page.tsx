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
import { Database, Terminal } from 'lucide-react';

export default function SeedPage() {
  const { role, isRoleLoading, user } = useAuthRole();
  const router = useRouter();
  const firestore = useFirestore();
  const [isLoading, setIsLoading] = useState(false);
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
    setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  if (isRoleLoading || !user || role !== 'admin') {
      return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="max-w-2xl mx-auto">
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
                    <li>This action can add 2 sample agents and 12 sample voters.</li>
                    <li>To prevent data duplication, this process will only add data to a collection ('agents' or 'voters') if it is currently empty. If a collection already has data, it will be skipped.</li>
                    <li>The sample agents use placeholder IDs. To make them functional, create users in Firebase Authentication and update the document IDs in the `agents` collection to match the new User UIDs.</li>
                    </ul>
                </AlertDescription>
            </Alert>

            <Button onClick={handleSeed} disabled={isLoading} className="w-full">
                {isLoading ? 'Seeding...' : 'Seed Database with Sample Data'}
            </Button>
            </CardContent>
        </Card>
       </div>
    </div>
  );
}
