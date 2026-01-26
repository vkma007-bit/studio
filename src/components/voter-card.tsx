import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Phone, MapPin, User, Cake, Hash, ListOrdered, Vote, Fingerprint } from 'lucide-react';
import type { Agent, Voter } from '@/lib/types';
import { StatusUpdater } from './status-updater';
import { Badge } from '@/components/ui/badge';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterEditDialog } from './edit-voter-dialog';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { AssignAgentDialog } from './assign-agent-dialog';

type VoterCardProps = {
  voter: Voter;
  variant: 'basic' | 'detailed';
  agentName?: string;
  agents: Agent[];
};

export function VoterCard({ voter, variant, agentName, agents }: VoterCardProps) {
  const { role, user } = useAuthRole();

  const isPrivileged = role === 'admin' || role === 'manager';
  const isAssignedAgent = user && user.uid === voter.assignedAgentId;
  const canEdit = isPrivileged || isAssignedAgent;

  const showDetailedControls = (variant === 'detailed' && canEdit);
  const showDirectoryControls = (variant === 'basic' && isPrivileged);

  return (
    <Card className="flex flex-col overflow-hidden transition-all hover:shadow-lg">
      <CardHeader className="flex flex-row items-start gap-4 p-4 bg-card/50">
        <Avatar className="h-12 w-12 border-2 border-primary/20 relative flex-shrink-0">
          {voter.photoUrl ? (
            <Image src={voter.photoUrl} alt={voter.name} fill className="object-cover rounded-full" sizes='48px' />
          ) : (
            <AvatarFallback>{voter.name.charAt(0)}</AvatarFallback>
          )}
        </Avatar>
        <div className="w-full overflow-hidden">
          <CardTitle className="font-headline text-lg truncate">{voter.name}</CardTitle>
          <p className="text-sm text-muted-foreground truncate">s/o {voter.fatherName}</p>
          <div className="text-xs text-muted-foreground flex items-center flex-wrap gap-x-4 gap-y-1 mt-2">
            <div className="flex items-center gap-1.5">
              <Hash className="h-3 w-3" />
              <span>Part: {voter.partNo}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ListOrdered className="h-3 w-3" />
              <span>S.No: {voter.serialNo}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Cake className="h-3 w-3" />
              <span>{voter.age}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <User className="h-3 w-3" />
              <span>{voter.gender}</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 text-sm flex-grow">
        <div className="space-y-3">
          {voter.epicId && (
            <div className="flex items-start gap-3">
              <Fingerprint className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <p className="text-muted-foreground">
                Voter ID: {voter.epicId}
              </p>
            </div>
          )}
          {voter.pollingStationName && (
            <div className="flex items-start gap-3">
              <Vote className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <p className="text-muted-foreground">
                {voter.pollingStationName}
                {voter.pollingStationAddress && (
                  <span className="block text-xs">{voter.pollingStationAddress}</span>
                )}
              </p>
            </div>
          )}
          {variant === 'basic' && voter.address && isPrivileged && (
             <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-muted-foreground">{voter.address}</p>
            </div>
          )}
        </div>
      </CardContent>
      
      {showDetailedControls ? (
         <div className="p-4 pt-0 mt-auto border-t">
          <div className="flex items-end justify-between gap-2 mt-4">
            <div className="flex-grow">
              <StatusUpdater voterId={voter.id} initialStatus={voter.status} />
            </div>
            <VoterEditDialog voter={voter} role={role} />
          </div>
        </div>
      ) : (
         <div className="p-4 pt-0 mt-auto flex justify-between items-center gap-2">
            <div className='flex-grow'>
                {agentName ? (
                    <Badge variant="secondary" className="truncate">Assigned to {agentName}</Badge>
                ) : (
                    voter.assignedAgentId ? <Badge variant="secondary">Assigned</Badge> : <Badge variant="outline">Unassigned</Badge>
                )}
            </div>
            {showDirectoryControls && (
              <div className='flex-shrink-0 flex gap-2'>
                <AssignAgentDialog agents={agents} voter={voter} />
                <VoterEditDialog voter={voter} role={role} />
              </div>
            )}
        </div>
      )}
    </Card>
  );
}
