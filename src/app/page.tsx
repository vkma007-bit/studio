'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';

const ITEMS_PER_PAGE = 12;

export default function HomePage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  
  const votersQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user, role]);

  const { data: voters, isLoading: votersLoading } = useCollection<Voter>(votersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user, role]);

  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (role && role !== 'admin') {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    return voters.filter((voter) =>
      Object.values(voter).some((value) =>
        String(value).toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }, [voters, searchTerm]);

  const paginatedVoters = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredVoters.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredVoters, currentPage]);

  const totalPages = Math.ceil(filteredVoters.length / ITEMS_PER_PAGE);

  const partNoStats = useMemo(() => {
    if (!voters) return [];
    const stats: { [key: string]: number } = {};
    voters.forEach((voter) => {
      stats[voter.partNo] = (stats[voter.partNo] || 0) + 1;
    });
    return Object.entries(stats).map(([partNo, count]) => ({ partNo, count }));
  }, [voters]);

  const agentsMap = useMemo(() => {
    if (!agents) return new Map<string, string>();
    return new Map(agents.map(agent => [agent.id, agent.name]));
  }, [agents]);

  if (isUserLoading || isRoleLoading || !user || role !== 'admin') {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
          Admin Dashboard
        </h1>
        {agents && <AddVoterDialog agents={agents} currentUserRole={role} />}
      </div>
      
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Voter Stats by Part No.</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={partNoStats}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="partNo" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="hsl(var(--primary))" name="Voters" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Voter Directory ({filteredVoters.length})</h2>
        <Input
          placeholder="Search voters..."
          className="max-w-sm"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
        />
      </div>

      {votersLoading || agentsLoading ? (
        <p>Loading voters...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {paginatedVoters.map((voter) => (
              <VoterCard 
                key={voter.id} 
                voter={voter} 
                variant="basic"
                agentName={voter.assignedAgentId ? agentsMap.get(voter.assignedAgentId) : undefined}
                agents={agents || []}
              />
            ))}
          </div>
          <div className="flex justify-center items-center gap-4 mt-8">
            <Button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <Button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
