'use client';
import { useState, useMemo, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterCard } from '@/components/voter-card';
import { Voter, Agent } from '@/lib/types';
import { collection, query } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { PhoneOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function UnassignedVotersPage() {
  const { user, role, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<keyof Voter>('name');

  const allowedRoles = ['admin', 'superadmin'];

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
      return;
    }
    if (role && !allowedRoles.includes(role)) {
      router.push('/my-voters');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);

  const allVotersQuery = useMemoFirebase(() => {
    if (!firestore || !user || isRoleLoading || !role || !allowedRoles.includes(role)) return null;
    return query(collection(firestore, 'voters'));
  }, [firestore, user, role, isRoleLoading]);

  const { data: allVoters, isLoading: votersLoading } = useCollection<Voter>(allVotersQuery);

  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user || isRoleLoading) return null;
    return query(collection(firestore, 'agents'));
  }, [firestore, user, isRoleLoading]);

  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);

  // Client-side filter for voters who are unassigned and have a phone number.
  const votersWithPhone = useMemo(() => {
    if (!allVoters) return [];
    return allVoters.filter(voter => 
        (!voter.assignedAgentId) && (voter.phone && voter.phone.trim() !== '')
    );
  }, [allVoters]);

  const filteredVoters = useMemo(() => {
    if (!votersWithPhone) return [];
    if (!searchTerm.trim()) return votersWithPhone;

    const trimmedSearchTerm = searchTerm.toLowerCase().trim();
    return votersWithPhone.filter((voter) => {
      if (searchField === 'address') {
        const address = voter.address?.toLowerCase() || '';
        const fullAddress = voter.fullAddress?.toLowerCase() || '';
        return address.includes(trimmedSearchTerm) || fullAddress.includes(trimmedSearchTerm);
      }
      const value = voter[searchField];
      if (value) {
        return String(value).toLowerCase().includes(trimmedSearchTerm);
      }
      return false;
    });
  }, [votersWithPhone, searchTerm, searchField]);

  if (isUserLoading || isRoleLoading || votersLoading || agentsLoading || !user || agentProfile?.requiresPasswordChange || (role && !allowedRoles.includes(role))) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <PhoneOff className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Unassigned Voters with Phone ({filteredVoters.length})</CardTitle>
              <CardDescription>
                A list of voters who have a contact number but are not yet assigned to any agent.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
            <div className="flex justify-end items-center mb-6 gap-2">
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
                    className="max-w-xs"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
          {filteredVoters.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredVoters.map((voter) => (
                <VoterCard
                  key={voter.id}
                  voter={voter}
                  variant="basic"
                  agentName="Unassigned"
                  agents={agents || []}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card/80 py-20 text-center">
              <p className="text-lg font-medium text-foreground">No Matching Voters Found</p>
              <p className="mt-2 text-sm text-muted-foreground">
                There are no voters with phone numbers who are currently unassigned or match your search.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
