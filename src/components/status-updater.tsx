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
import { useAuthRole } from '@/hooks/use-auth-role';

const STATUS_OPTIONS: VoterStatus[] = [
    "New",
    "Identified",
    "Not Contacted",
    "Contacted Once",
    "Contacted Twice",
    "Contacted Thrice",
    "Supportive",
    "Not Supportive",
    "Coordination needed on the polling day",
    "Polling Completed",
    "Absent vote"
];

const getBadgeClass = (s: VoterStatus) => {
    switch (s) {
      case 'Supportive':
        return 'bg-green-100 text-green-800 border-green-200 hover:bg-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-800/80';
      case 'Not Supportive':
          return 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-800/80';
      case 'Identified':
      case 'Contacted Once':
      case 'Contacted Twice':
      case 'Contacted Thrice':
        return 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-800/80';
      case 'Not Contacted':
      case 'New':
        return 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-200 dark:bg-gray-800/50 dark:text-gray-300 dark:border-gray-700/80';
      case 'Coordination needed on the polling day':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-800/80';
      case 'Polling Completed':
          return 'bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-200 dark:bg-purple-900/50 dark:text-purple-300 dark:border-purple-800/80';
      case 'Absent vote':
          return 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700/80';
      default:
        return '';
    }
  };

export function StatusUpdater({ initialStatus, voterId }: { initialStatus: VoterStatus, voterId: string }) {
  const [status, setStatus] = useState<VoterStatus>(initialStatus);
  const firestore = useFirestore();
  const { toast } = useToast();
  const { user } = useAuthRole();

  const handleStatusChange = (newStatus: VoterStatus) => {
    const currentStatus = status; // Capture status before it's updated
    setStatus(newStatus);
    
    const voterRef = doc(firestore, 'voters', voterId);
    
    const updateData: { status: VoterStatus; identifiedByAgentId?: string | null } = { status: newStatus };
    
    if (newStatus === 'Identified' && user) {
      updateData.identifiedByAgentId = user.uid;
    } else if (currentStatus === 'Identified' && newStatus !== 'Identified') {
      // If the status is changing *from* Identified to something else, clear the identifier
      updateData.identifiedByAgentId = null;
    }

    updateDocumentNonBlocking(voterRef, updateData);
    toast({ title: "Status Updated", description: `Voter status changed to ${newStatus}` });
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
            <Badge variant="outline" className={cn('transition-colors whitespace-nowrap', getBadgeClass(status))}>
              {status}
            </Badge>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
            {STATUS_OPTIONS.map(option => (
                <SelectItem key={option} value={option}>
                    <div className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 rounded-full', 
                        getBadgeClass(option).split(' ')[0] // Use first class for bg color
                    )} />
                    {option}
                    </div>
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
    </div>
  );
}
