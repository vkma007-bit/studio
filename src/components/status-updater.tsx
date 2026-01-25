'use client';

import { useState } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import type { VoterStatus } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useFirestore } from '@/firebase';
import { doc } from 'firebase/firestore';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';

export function StatusUpdater({ initialStatus, voterId }: { initialStatus: VoterStatus, voterId: string }) {
  const [status, setStatus] = useState<VoterStatus>(initialStatus);
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleStatusChange = (newStatus: VoterStatus) => {
    setStatus(newStatus);
    const voterRef = doc(firestore, 'voters', voterId);
    updateDocumentNonBlocking(voterRef, { status: newStatus });
    toast({ title: "Status Updated", description: `Voter status changed to ${newStatus}` });
  };

  const getBadgeClass = (s: VoterStatus) => {
    switch (s) {
      case 'Supportive':
        return 'bg-green-100 text-green-800 border-green-200 hover:bg-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-800/80';
      case 'Contacted':
        return 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-800/80';
      case 'Not Contacted':
        return 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-200 dark:bg-gray-800/50 dark:text-gray-300 dark:border-gray-700/80';
      default:
        return '';
    }
  };

  return (
    <div className="mt-2">
      <label className="text-xs font-medium text-muted-foreground">Status</label>
      <Select
        value={status}
        onValueChange={handleStatusChange}
      >
        <SelectTrigger className="mt-1">
          <SelectValue asChild>
            <Badge variant="outline" className={cn('transition-colors', getBadgeClass(status))}>
              {status}
            </Badge>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="Supportive">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              Supportive
            </div>
          </SelectItem>
          <SelectItem value="Contacted">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Contacted
            </div>
          </SelectItem>
          <SelectItem value="Not Contacted">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-gray-500" />
              Not Contacted
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
