'use client';
import React, { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useRouter } from 'next/navigation';
import { PieChart as PieChartIcon } from 'lucide-react';

export default function VoterStatsPage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user || role !== 'admin') {
      router.push('/login');
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);

  const partNoStats = useMemo(() => {
    if (!voters) return [];
    const stats: { [key: string]: number } = {};
    voters.forEach((voter) => {
      stats[voter.partNo] = (stats[voter.partNo] || 0) + 1;
    });
    return Object.entries(stats)
      .map(([partNo, count]) => ({ partNo, count }))
      .sort((a, b) => {
        const numA = parseInt(a.partNo, 10);
        const numB = parseInt(b.partNo, 10);
        if (!isNaN(numA) && !isNaN(numB)) {
            return numA - numB;
        }
        return a.partNo.localeCompare(b.partNo);
      });
  }, [voters]);

  if (isUserLoading || isRoleLoading || votersLoading || role !== 'admin') {
    return <div className="flex items-center justify-center h-screen">Loading stats...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
        <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
            <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
                Voter Statistics
            </h1>
            <p className="text-muted-foreground">A breakdown of voter data across different metrics.</p>
        </div>
      <Card>
        <CardHeader>
             <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <PieChartIcon className="h-6 w-6 text-primary" />
                </div>
                <div>
                    <CardTitle>Voter Count by Part Number</CardTitle>
                    <CardDescription>This chart shows the distribution of voters across all part numbers in the database.</CardDescription>
                </div>
            </div>
        </CardHeader>
        <CardContent className='pt-6'>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={partNoStats}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="partNo" angle={-45} textAnchor="end" height={80} interval={0} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend verticalAlign="top" />
              <Bar dataKey="count" fill="hsl(var(--primary))" name="Voters" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
