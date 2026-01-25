import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Phone, MapPin, User, Cake, Hash, ListOrdered, Vote } from 'lucide-react';
import type { Voter } from '@/lib/types';
import { StatusUpdater } from './status-updater';
import { Badge } from '@/components/ui/badge';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterEditDialog } from './edit-voter-dialog';
import Image from 'next/image';

type VoterCardProps = {
  voter: Voter;
  variant: 'basic' | 'detailed';
  agentName?: string;
};

export function VoterCard({ voter, variant, agentName }: VoterCardProps) {
  const { role, user } = useAuthRole();

  const canEdit = role === 'admin' || (user && user.uid === voter.assignedAgentId);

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
          <p className="text-sm text-muted-foreground truncate">{voter.fatherName}</p>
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
          {variant === 'detailed' && voter.address && (
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">{voter.address}</span>
            </div>
          )}
          {variant === 'detailed' && voter.phone && (
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">{voter.phone}</span>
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
        </div>
      </CardContent>
      {variant === 'detailed' && canEdit ? (
         <div className="p-4 pt-0 mt-auto border-t">
          <div className="flex items-end justify-between gap-2 mt-4">
            <div className="flex-grow">
              <StatusUpdater voterId={voter.id} initialStatus={voter.status} />
            </div>
            <VoterEditDialog voter={voter} />
          </div>
        </div>
      ) : (
         <div className="p-4 pt-0 mt-auto flex justify-between items-center">
          {agentName ? (
            <Badge variant="secondary">Assigned to {agentName}</Badge>
          ) : (
             voter.assignedAgentId ? <Badge variant="secondary">Assigned</Badge> : <Badge variant="outline">Unassigned</Badge>
          )}
          <Badge variant="outline" className='capitalize'>{voter.status.toLowerCase()}</Badge>
        </div>
      )}
    </Card>
  );
}
