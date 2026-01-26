import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Phone, MapPin, User, Cake, Hash, ListOrdered, Vote, Fingerprint, UserCheck } from 'lucide-react';
import type { Agent, Voter } from '@/lib/types';
import { StatusUpdater } from './status-updater';
import { Badge } from '@/components/ui/badge';
import { useAuthRole } from '@/hooks/use-auth-role';
import { VoterEditDialog } from './edit-voter-dialog';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { AssignAgentDialog } from './assign-agent-dialog';
import { Button } from './ui/button';
import { useFirestore } from '@/firebase';
import { doc } from 'firebase/firestore';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';

type VoterCardProps = {
  voter: Voter;
  variant: 'basic' | 'detailed';
  agentName?: string;
  agents: Agent[];
};

export function VoterCard({ voter, variant, agentName, agents }: VoterCardProps) {
  const { role, user } = useAuthRole();
  const firestore = useFirestore();
  const { toast } = useToast();

  const canAssign = role === 'admin' || role === 'manager';
  const canEdit = !!user; // Any logged-in user can attempt to edit or identify.
  const isAssignedToMe = user && user.uid === voter.assignedAgentId;
  const canSeeContactInfo = canAssign || isAssignedToMe;

  // Detailed controls are for the "My Voters" page or agent-specific page.
  const showDetailedControls = (variant === 'detailed' && (isAssignedToMe || canAssign));
  
  const identifiedByAgent = voter.identifiedByAgentId ? agents.find(a => a.id === voter.identifiedByAgentId) : null;

  const handleIdentifyClick = () => {
    if (!user) return;
    updateDocumentNonBlocking(doc(firestore, 'voters', voter.id), {
      status: 'Identified',
      identifiedByAgentId: user.uid,
    });
    toast({
      title: 'Voter Identified',
      description: `${voter.name} is now marked as Identified.`,
    });
  };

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
           {identifiedByAgent && (
            <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 mt-1">
              <UserCheck className="h-3 w-3" />
              <span>Identified by {identifiedByAgent.name}</span>
            </div>
          )}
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
          {variant === 'basic' && voter.phone && canSeeContactInfo && (
             <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-muted-foreground">{voter.phone}</p>
            </div>
          )}
          {variant === 'basic' && voter.address && canSeeContactInfo && (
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
             <Button
                variant="outline"
                size="icon"
                onClick={handleIdentifyClick}
                disabled={voter.status === 'Identified'}
                title="Mark as Identified"
            >
                <UserCheck className="h-4 w-4" />
            </Button>
            <VoterEditDialog voter={voter} role={role} />
          </div>
        </div>
      ) : (
         <div className="p-4 pt-0 mt-auto flex justify-between items-center gap-2">
            <div className='flex-grow flex flex-col items-start gap-1'>
                {agentName ? (
                    <Badge variant="secondary" className="truncate">Assigned to {agentName}</Badge>
                ) : (
                    voter.assignedAgentId ? <Badge variant="secondary">Assigned</Badge> : <Badge variant="outline">Unassigned</Badge>
                )}
                 {identifiedByAgent && (
                  <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400">
                    <UserCheck className="h-3 w-3" />
                    <span className='truncate'>Identified by {identifiedByAgent.name}</span>
                  </div>
                )}
            </div>
            {canEdit && variant === 'basic' && (
              <div className='flex-shrink-0 flex gap-2'>
                <Button
                    variant="outline"
                    size="icon"
                    onClick={handleIdentifyClick}
                    disabled={voter.status === 'Identified'}
                    title="Mark as Identified"
                >
                    <UserCheck className="h-4 w-4" />
                </Button>
                {canAssign && <AssignAgentDialog agents={agents} voter={voter} />}
                <VoterEditDialog voter={voter} role={role} />
              </div>
            )}
        </div>
      )}
    </Card>
  );
}
