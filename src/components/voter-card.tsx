import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Phone, MapPin, User, Cake } from 'lucide-react';
import type { Voter } from '@/lib/types';
import { StatusUpdater } from './status-updater';
import { Badge } from '@/components/ui/badge';

type VoterCardProps = {
  voter: Voter;
  variant: 'basic' | 'detailed';
};

export function VoterCard({ voter, variant }: VoterCardProps) {
  return (
    <Card className="flex flex-col overflow-hidden transition-all hover:shadow-lg">
      <CardHeader className="flex flex-row items-center gap-4 p-4 bg-card/50">
        <Avatar className="h-16 w-16 border-2 border-primary/20">
          <AvatarImage
            src={voter.avatar.imageUrl}
            alt={voter.name}
            data-ai-hint={voter.avatar.imageHint}
          />
          <AvatarFallback>{voter.name.charAt(0)}</AvatarFallback>
        </Avatar>
        <div>
          <CardTitle className="font-headline text-lg">{voter.name}</CardTitle>
          <div className="text-sm text-muted-foreground flex items-center gap-4 mt-1">
            <div className="flex items-center gap-1.5">
              <Cake className="h-4 w-4" />
              <span>{voter.age}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <User className="h-4 w-4" />
              <span>{voter.gender}</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 text-sm flex-grow">
        {variant === 'detailed' && (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">{voter.address}</span>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <span className="text-muted-foreground">{voter.phone}</span>
            </div>
          </div>
        )}
      </CardContent>
      {variant === 'detailed' && (
        <div className="p-4 pt-0">
          <StatusUpdater initialStatus={voter.status} />
        </div>
      )}
      {variant === 'basic' && voter.assignedAgentId && (
        <div className="p-4 pt-0 mt-auto">
          <Badge variant="secondary">Assigned</Badge>
        </div>
      )}
    </Card>
  );
}
