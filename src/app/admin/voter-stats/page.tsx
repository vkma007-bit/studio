'use client';
import React, { useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { Voter } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useRouter } from 'next/navigation';
import { PieChart as PieChartIcon, Users as UsersIcon } from 'lucide-react';

export default function VoterStatsPage() {
  const { user, role, agentProfile, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user || (role !== 'admin' && role !== 'superadmin')) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!user || (role !== 'admin' && role !== 'superadmin')) {
      router.push('/login');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);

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

  const genderStats = useMemo(() => {
    if (!voters) return [];
    const stats: { [key: string]: number } = { Male: 0, Female: 0, Other: 0 };
    voters.forEach((voter) => {
      if (voter.gender && stats.hasOwnProperty(voter.gender)) {
        stats[voter.gender]++;
      }
    });
    return [
      { name: 'Male', value: stats.Male },
      { name: 'Female', value: stats.Female },
      { name: 'Other', value: stats.Other },
    ].filter(item => item.value > 0);
  }, [voters]);

  const GENDER_COLORS = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-2))',
    'hsl(var(--chart-3))',
  ];

  if (isUserLoading || isRoleLoading || votersLoading || agentProfile?.requiresPasswordChange || (role !== 'admin' && role !== 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="p-2 bg-background border rounded-md shadow-lg">
          <p className="font-bold">{`${payload[0].name}`}</p>
          <p className="text-sm text-muted-foreground">{`Voters: ${payload[0].value}`}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
        <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
            <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
                Voter Statistics
            </h1>
            <p className="text-muted-foreground">A breakdown of voter data across different metrics.</p>
        </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader>
              <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                      <UsersIcon className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                      <CardTitle>Voter Distribution by Gender</CardTitle>
                      <CardDescription>An overview of gender demographics in the voter list.</CardDescription>
                  </div>
              </div>
          </CardHeader>
          <CardContent className='pt-6'>
            <ResponsiveContainer width="100%" height={400}>
                <PieChart>
                  <Pie 
                    data={genderStats} 
                    dataKey="value"
                    nameKey="name"
                    cx="50%" 
                    cy="50%" 
                    outerRadius={150} 
                  >
                      {genderStats.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={GENDER_COLORS[index % GENDER_COLORS.length]} />
                      ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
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
    </div>
  );
}
