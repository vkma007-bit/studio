'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent, VoterStatus } from '@/lib/types';
import { collection, query, doc } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useRouter } from 'next/navigation';
import { AddVoterDialog } from '@/components/add-voter-dialog';
import { Users, AlertCircle } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';

const ITEMS_PER_PAGE = 12;

const STATUS_ORDER: VoterStatus[] = [
    "New", "Not Contacted", "Contacted Once", "Contacted Twice", "Contacted Thrice", "Identified",
    "Supportive", "Not Supportive", "Coordination needed on the polling day", "Polling Completed"
];

export default function HomePage() {
  const { user, role, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');
  const [currentPage, setCurrentPage] = useState(1);
  const [filterAgentId, setFilterAgentId] = useState<string>('all');
  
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

  const managersQuery = useMemoFirebase(() => {
    if (!firestore || !user || role !== 'admin') return null;
    return query(collection(firestore, 'roles_manager'));
  }, [firestore, user, role]);
  const { data: managersData, isLoading: managersLoading } = useCollection(managersQuery);


  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    } else if (role && role !== 'admin') {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, router]);
  
  const groupedAgentStats = useMemo(() => {
    if (!agents || !voters || !managersData) return [];

    const getStats = (voterList: Voter[]) => {
      const initialCounts = STATUS_ORDER.reduce((acc, status) => {
          acc[status] = 0;
          return acc;
      }, {} as Record<VoterStatus, number>);

      return voterList.reduce((acc, voter) => {
          if (voter.status) { // Ensure status exists
            acc[voter.status] = (acc[voter.status] || 0) + 1;
          }
          return acc;
      }, initialCounts);
    };
    
    const managerIds = new Set(managersData.map(m => m.id));
    const agentMap = new Map(agents.map(a => [a.id, a]));

    const groups: Map<string, {name: string, agents: Agent[]}> = new Map();
    
    // Initialize groups for each manager
    managerIds.forEach(managerId => {
        const manager = agentMap.get(managerId);
        if (manager) {
            groups.set(managerId, { name: `${manager.name} (Manager)`, agents: [] });
        }
    });
    // Group for unmanaged agents
    groups.set('unmanaged', { name: 'Unmanaged Agents', agents: [] });

    // Assign agents to groups
    agents.forEach(agent => {
        // if agent is a manager, they dont appear as a sub-agent
        if (managerIds.has(agent.id)) return;

        if (agent.managerId && managerIds.has(agent.managerId)) {
            groups.get(agent.managerId)?.agents.push(agent);
        } else {
            groups.get('unmanaged')?.agents.push(agent);
        }
    });

    // Convert map to array and calculate stats
    const result = Array.from(groups.entries()).map(([groupId, groupData]) => {
        return {
            id: groupId,
            name: groupData.name,
            agents: groupData.agents.map(agent => ({
                id: agent.id,
                name: agent.name,
                totalVoters: voters.filter(v => v.assignedAgentId === agent.id).length,
                statusCounts: getStats(voters.filter(v => v.assignedAgentId === agent.id)),
            })).sort((a, b) => a.name.localeCompare(b.name)) // Sort agents alphabetically
        };
    }).sort((a,b) => a.name.localeCompare(b.name)); // Sort managers alphabetically

    // Handle unassigned voters separately
    const unassignedVoters = voters.filter(v => !v.assignedAgentId);
    if (unassignedVoters.length > 0) {
        const unassignedStat = {
            id: 'unassigned-group',
            name: 'Unassigned Voters',
            agents: [{
                id: 'unassigned',
                name: 'Unassigned Voters',
                totalVoters: unassignedVoters.length,
                statusCounts: getStats(unassignedVoters),
            }]
        };
        result.push(unassignedStat);
    }
    
    return result.filter(g => g.agents.length > 0); // Only show groups that have agents

}, [agents, voters, managersData]);

  const duplicateVoters = useMemo(() => {
    if (!voters) return [];

    const votersByEpicId: { [epicId: string]: Voter[] } = {};

    // Group voters by non-empty, lowercase, trimmed epicId
    voters.forEach(voter => {
      if (voter.epicId && voter.epicId.trim() !== '') {
        const cleanedEpicId = voter.epicId.trim().toLowerCase();
        if (!votersByEpicId[cleanedEpicId]) {
          votersByEpicId[cleanedEpicId] = [];
        }
        votersByEpicId[cleanedEpicId].push(voter);
      }
    });

    const duplicates: { epicId: string; voters: Voter[] }[] = [];

    // Filter for groups with more than one unique partNo
    for (const epicId in votersByEpicId) {
      const group = votersByEpicId[epicId];
      if (group.length > 1) {
        const partNos = new Set(group.map(v => v.partNo));
        if (partNos.size > 1) {
          duplicates.push({ epicId, voters: group });
        }
      }
    }

    return duplicates;
  }, [voters]);

  const filteredVoters = useMemo(() => {
    if (!voters) return [];
    let result = voters;

    if (filterAgentId !== 'all') {
        if (filterAgentId === 'unassigned') {
            result = result.filter(voter => !voter.assignedAgentId);
        } else {
            result = result.filter(voter => voter.assignedAgentId === filterAgentId);
        }
    }

    if (searchTerm.trim()) {
        result = result.filter((voter) => {
            const value = voter[searchField];
            if (value) {
                return String(value).toLowerCase().includes(searchTerm.toLowerCase().trim());
            }
            return false;
        });
    }
    return result;
  }, [voters, searchTerm, searchField, filterAgentId]);
  
  const filterAgentName = useMemo(() => {
    if (filterAgentId === 'all') return null;
    if (filterAgentId === 'unassigned') return 'Unassigned Voters';
    return agents?.find(a => a.id === filterAgentId)?.name || null;
  }, [filterAgentId, agents]);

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
      
      {duplicateVoters.length > 0 && (
        <Card className="mb-8 border-accent">
            <CardHeader>
              <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
                      <AlertCircle className="h-6 w-6 text-accent" />
                  </div>
                  <div>
                      <CardTitle>Duplicate Records Detected</CardTitle>
                      <CardDescription>
                      The following voters appear in multiple parts based on their Voter ID (EPIC).
                      </CardDescription>
                  </div>
              </div>
            </CardHeader>
            <CardContent>
                <Accordion type="multiple" className="w-full space-y-2">
                    {duplicateVoters.map(({ epicId, voters }) => (
                        <AccordionItem value={epicId} key={epicId} className="border rounded-lg px-4 bg-card-foreground/5">
                            <AccordionTrigger>
                                <div className="flex justify-between items-center w-full pr-4">
                                    <div className='text-left'>
                                        <p className="font-medium">{voters[0].name}</p>
                                        <p className="text-sm font-mono text-muted-foreground">{epicId}</p>
                                    </div>
                                    <Badge variant="destructive">{voters.length} Records</Badge>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                               <div className="space-y-2 pt-2">
                                 {voters.map(voter => (
                                     <div key={voter.id} className="flex justify-between items-center p-2 rounded-md border text-sm">
                                         <div>
                                             <p><span className="font-semibold">Part No:</span> {voter.partNo}</p>
                                             <p><span className="font-semibold">Serial No:</span> {voter.serialNo}</p>
                                         </div>
                                         <p className="text-muted-foreground truncate max-w-xs">{voter.address}</p>
                                     </div>
                                 ))}
                               </div>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </CardContent>
        </Card>
      )}

      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
                <CardTitle>Agent Assignments & Status</CardTitle>
                <CardDescription>
                    Click an agent's row to filter the directory below, or click 'View Voters' to see their specific list.
                </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {agentsLoading || votersLoading || managersLoading ? <p>Loading agent stats...</p> : (
            <div className="space-y-4">
              {groupedAgentStats.map(group => (
                <div key={group.id}>
                    <h3 className="text-lg font-semibold mb-2 px-2">{group.name}</h3>
                    <Accordion type="single" collapsible className="w-full border rounded-md" value={filterAgentId} onValueChange={(value) => setFilterAgentId(value || 'all')}>
                        {group.agents.map(stat => (
                        <AccordionItem value={stat.id} key={stat.id}>
                            <AccordionTrigger>
                            <div className="flex justify-between items-center w-full pr-4">
                                <span className="font-medium">{stat.name}</span>
                                <div className='flex items-center gap-4'>
                                {stat.id !== 'unassigned' && (
                                    <Button asChild variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                                        <Link href={`/agents/${stat.id}`}>View Voters</Link>
                                    </Button>
                                )}
                                <Badge variant={filterAgentId === stat.id ? 'default' : 'secondary'}>
                                    {stat.totalVoters} Voters
                                </Badge>
                                </div>
                            </div>
                            </AccordionTrigger>
                            <AccordionContent>
                            {stat.totalVoters > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2 text-sm p-2">
                                {STATUS_ORDER.map(status => (
                                    <div key={status} className="flex justify-between items-center bg-muted/50 p-2 rounded-md">
                                    <span className="text-muted-foreground">{status}</span>
                                    <span className="font-bold">{stat.statusCounts[status] || 0}</span>
                                    </div>
                                ))}
                                </div>
                            ) : (
                                <p className="text-muted-foreground text-sm px-4 py-2">No voters to show.</p>
                            )}
                            </AccordionContent>
                        </AccordionItem>
                        ))}
                    </Accordion>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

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
        <h2 className="text-2xl font-bold">
            {filterAgentName ? `Voter Directory (for ${filterAgentName})` : 'Voter Directory'}
            {' '}
            ({filteredVoters.length})
        </h2>
        <div className="flex gap-2 items-center">
            <Select value={searchField} onValueChange={(value) => {
              setSearchField(value as keyof Voter);
              setSearchTerm('');
            }}>
                <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Search by" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="partNo">Part No.</SelectItem>
                    <SelectItem value="serialNo">Serial No.</SelectItem>
                    <SelectItem value="epicId">Voter ID</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="address">Address</SelectItem>
                </SelectContent>
            </Select>
            <Input
              placeholder={`Search by ${searchField}...`}
              className="max-w-sm"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
        </div>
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
