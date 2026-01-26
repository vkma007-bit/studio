'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Agent, Voter } from '@/lib/types';
import { useFirestore } from '@/firebase';
import { doc } from 'firebase/firestore';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { UserPlus } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

interface AssignAgentDialogProps {
    agents: Agent[];
    voter: Voter;
}

export function AssignAgentDialog({ agents, voter }: AssignAgentDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState(voter.assignedAgentId || 'unassigned');
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleSave = () => {
    const voterRef = doc(firestore, 'voters', voter.id);
    const newAgentId = selectedAgentId === 'unassigned' ? null : selectedAgentId;
    const currentAgentId = voter.assignedAgentId || null;

    // Only update if the value has actually changed
    if (currentAgentId !== newAgentId) {
        updateDocumentNonBlocking(voterRef, { assignedAgentId: newAgentId }); // Send null if unassigned
        toast({
            title: 'Assignment Updated',
            description: `${voter.name} has been ${newAgentId ? 'assigned' : 'unassigned'}.`,
        });
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon">
          <UserPlus className="h-4 w-4" />
          <span className="sr-only">Assign Agent</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign {voter.name}</DialogTitle>
          <DialogDescription>
            Select an agent or manager to assign this voter to.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label htmlFor="agent-select" className="mb-2 block">Assign to Agent/Manager</Label>
          <Select onValueChange={setSelectedAgentId} defaultValue={selectedAgentId}>
            <SelectTrigger id="agent-select">
              <SelectValue placeholder="Select a user to assign" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="unassigned">- Unassigned -</SelectItem>
              {agents.map(agent => (
                <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter className='mt-4'>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="button" onClick={handleSave}>Save Assignment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
