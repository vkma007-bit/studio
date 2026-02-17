'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Phone, MapPin, User, Cake, Hash, ListOrdered, Vote, Fingerprint, UserCheck, Navigation, Building, Map, Shield } from 'lucide-react';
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
import { ImagePreviewDialog } from './image-preview-dialog';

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

  const canAssign = role === 'admin' || role === 'manager' || role === 'superadmin';
  const canEdit = !!user; // Any logged-in user can attempt to edit or identify.
  const isAssignedToMe = user && user.uid === voter.assignedAgentId;
  const canSeeContactInfo = canAssign || isAssignedToMe;
  const isSuperAdmin = role === 'superadmin';

  // Detailed controls are for the "My Voters" page or agent-specific page.
  const showDetailedControls = (variant === 'detailed' && (isAssignedToMe || canAssign));
  
  const identifiedByAgent = voter.identifiedByAgentId ? agents.find(a => a.id === voter.identifiedByAgentId) : null;
  
  const isMapsLink = voter.fullAddress && voter.fullAddress.startsWith('http') && (voter.fullAddress.includes('google.com/maps') || voter.fullAddress.includes('goo.gl/maps') || voter.fullAddress.includes('maps.app.goo.gl'));

  const handleIdentifyClick = () => {
    if (!user) return;
    const voterRef = doc(firestore, 'voters', voter.id);

    if (voter.status === 'Identified') {
      // Revert back to 'New' status and clear the agent who identified them
      updateDocumentNonBlocking(voterRef, {
        status: 'New',
        identifiedByAgentId: null,
      });
      toast({
        title: 'Identification Reverted',
        description: `${voter.name}'s status has been set back to 'New'.`,
      });
    } else {
      // Mark as 'Identified' and record the current user as the one who did it
      updateDocumentNonBlocking(voterRef, {
        status: 'Identified',
        identifiedByAgentId: user.uid,
      });
      toast({
        title: 'Voter Identified',
        description: `${voter.name} is now marked as Identified.`,
      });
    }
  };
  
  const IdentifyButtonWithConfirm = () => (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          title={voter.status === 'Identified' ? "Revert Identification" : "Mark as Identified"}
        >
          <UserCheck className={cn("h-4 w-4", voter.status === 'Identified' && "text-primary")} />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription>
            {voter.status === 'Identified'
              ? `This will revert the status of ${voter.name} back to "New". Are you sure you want to continue?`
              : `This will mark ${voter.name} as "Identified" by you. This is an important step.`
            }
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleIdentifyClick}>Continue</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  const showPhoto = voter.photoUrl && canSeeContactInfo;

  return (
    <Card className="flex flex-col overflow-hidden transition-all hover:shadow-lg">
      <CardHeader className="flex flex-row items-start gap-4 p-4 bg-card/50">
        <ImagePreviewDialog imageUrl={showPhoto ? voter.photoUrl : null} altText={voter.name}>
          <Avatar className={cn("h-12 w-12 border-2 border-primary/20 relative flex-shrink-0", showPhoto && "cursor-pointer")}>
            {showPhoto ? (
              <Image src={voter.photoUrl!} alt={voter.name} fill className="object-cover rounded-full" sizes='48px' />
            ) : (
              <AvatarFallback>{voter.name.charAt(0)}</AvatarFallback>
            )}
          </Avatar>
        </ImagePreviewDialog>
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
          <div className="flex items-start gap-3">
            <Fingerprint className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            <p className="text-muted-foreground">
              Voter ID: {voter.epicId}
            </p>
          </div>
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
          {voter.phone && canSeeContactInfo && (
             <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <a href={`tel:+91${voter.phone.replace(/\D/g, '')}`} className="text-muted-foreground hover:text-primary hover:underline">
                    {voter.phone}
                </a>
            </div>
          )}
          {voter.address && (
             <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-muted-foreground">{voter.address}</p>
            </div>
          )}
          {voter.fullAddress && canSeeContactInfo && (
             <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                {isMapsLink ? (
                    <a
                        href={voter.fullAddress}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline flex items-center gap-1 font-medium"
                    >
                        <Navigation className="h-3.5 w-3.5" />
                        Open in Google Maps
                    </a>
                ) : (
                    <p className="text-muted-foreground">{voter.fullAddress}</p>
                )}
            </div>
          )}
          {voter.division && (
             <div className="flex items-start gap-3">
                <Building className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-muted-foreground">Division: {voter.division}</p>
            </div>
          )}
          {voter.landmark && (
             <div className="flex items-start gap-3">
                <Map className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-muted-foreground">Landmark: {voter.landmark}</p>
            </div>
          )}
          {voter.community && isSuperAdmin && (
             <div className="flex items-start gap-3">
                <Shield className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-muted-foreground">Community: {voter.community}</p>
            </div>
          )}
        </div>
      </CardContent>
      
      {showDetailedControls ? (
         <div className="p-4 pt-0 mt-auto border-t">
          <div className="flex items-end justify-between gap-2 mt-4">
            <div className="flex-grow">
              <StatusUpdater voterId={voter.id} initialStatus={voter.status} initialSubStatus={voter.subStatus} />
            </div>
            <div className="flex-shrink-0 flex items-center gap-1">
              <IdentifyButtonWithConfirm />
              {canAssign && <AssignAgentDialog agents={agents} voter={voter} />}
              <VoterEditDialog voter={voter} />
            </div>
          </div>
        </div>
      ) : (
         <div className="p-4 pt-0 mt-auto flex justify-between items-center gap-2">
            <div className='flex-shrink min-w-0 flex flex-col items-start gap-1'>
                {agentName ? (
                    <Badge variant="secondary" className="truncate">Assigned to {agentName}</Badge>
                ) : (
                    voter.assignedAgentId ? <Badge variant="secondary">Assigned</Badge> : <Badge variant="outline">Unassigned</Badge>
                )}
            </div>
            {canEdit && variant === 'basic' && (
              <div className='flex-shrink-0 flex gap-1'>
                <IdentifyButtonWithConfirm />
                {canAssign && <AssignAgentDialog agents={agents} voter={voter} />}
                <VoterEditDialog voter={voter} />
              </div>
            )}
        </div>
      )}
    </Card>
  );
}
