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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Voter } from '@/lib/types';
import { useFirestore } from '@/firebase';
import { doc } from 'firebase/firestore';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { Textarea } from './ui/textarea';
import { Pencil } from 'lucide-react';
import Image from 'next/image';
import { useAuthRole } from '@/hooks/use-auth-role';

const formSchema = z.object({
  epicId: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  photoUrl: z.string().optional(),
  pollingStationName: z.string().optional(),
  pollingStationAddress: z.string().optional(),
  notes: z.string().optional(),
});

type VoterEditFormValues = z.infer<typeof formSchema>;

interface VoterEditDialogProps {
  voter: Voter;
}

export function VoterEditDialog({ voter }: VoterEditDialogProps) {
  const [open, setOpen] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();
  const { user, role } = useAuthRole();

  const isAssignedToMe = user?.uid === voter.assignedAgentId;
  const isPrivilegedUser = role === 'admin' || role === 'manager';
  const canSeeAndEditContactInfo = isPrivilegedUser || isAssignedToMe;
  const canSeePhoto = canSeeAndEditContactInfo;
  const canAddPhoto = !voter.photoUrl || canSeeAndEditContactInfo;

  const form = useForm<VoterEditFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      epicId: canSeeAndEditContactInfo ? voter.epicId || '' : '',
      phone: canSeeAndEditContactInfo ? voter.phone || '' : '',
      address: canSeeAndEditContactInfo ? voter.address || '' : '',
      photoUrl: canSeePhoto ? voter.photoUrl || '' : '',
      pollingStationName: voter.pollingStationName || '',
      pollingStationAddress: voter.pollingStationAddress || '',
      notes: voter.notes || '',
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        form.setValue('photoUrl', reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = (data: VoterEditFormValues) => {
    const voterRef = doc(firestore, 'voters', voter.id);
    const updateData: Partial<Voter> = {};
    
    // Only privileged users can update polling station info.
    if (isPrivilegedUser) {
      const pollingStationName = data.pollingStationName?.trim();
      if (pollingStationName !== voter.pollingStationName) {
        updateData.pollingStationName = pollingStationName;
      }
      
      const pollingStationAddress = data.pollingStationAddress?.trim();
      if (pollingStationAddress !== voter.pollingStationAddress) {
        updateData.pollingStationAddress = pollingStationAddress;
      }
    }

    const notes = data.notes?.trim();
    if (notes !== voter.notes) {
      updateData.notes = notes;
    }
    
    // Handle sensitive fields based on permissions
    if (canSeeAndEditContactInfo) {
      const epicId = data.epicId?.trim();
      if (isPrivilegedUser && epicId !== voter.epicId) {
        updateData.epicId = epicId;
      }

      const phone = data.phone?.trim();
      if (phone !== voter.phone) {
        updateData.phone = phone;
      }

      const address = data.address?.trim();
      if (address !== voter.address) {
        updateData.address = address;
      }
      
      const photoUrl = data.photoUrl;
      if (photoUrl !== voter.photoUrl) {
        updateData.photoUrl = photoUrl;
      }
    } else {
      // If user cannot see contact info, they can only ADD it if it's currently empty
      if (!voter.epicId && data.epicId) updateData.epicId = data.epicId.trim();
      if (!voter.phone && data.phone) updateData.phone = data.phone.trim();
      if (!voter.address && data.address) updateData.address = data.address.trim();
      if (!voter.photoUrl && data.photoUrl) updateData.photoUrl = data.photoUrl;
    }

    // Clean up undefined values before sending to Firestore, as it causes errors
    const cleanedUpdateData = Object.fromEntries(
      Object.entries(updateData).filter(([_, v]) => v !== undefined)
    );

    if (Object.keys(cleanedUpdateData).length > 0) {
      updateDocumentNonBlocking(voterRef, cleanedUpdateData);
      toast({
        title: 'Voter Updated',
        description: `${voter.name}'s information has been updated.`,
      });
    }
    setOpen(false);
  };
  
  const isEpicIdEditable = isPrivilegedUser;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon">
          <Pencil className="h-4 w-4" />
          <span className="sr-only">Edit Voter</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit {voter.name}</DialogTitle>
          <DialogDescription>
            Make changes to the voter's profile here. Click save when you're done.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4 max-h-[70vh] overflow-y-auto pr-4">
          
          {(canSeeAndEditContactInfo || !voter.epicId) && (
            <div className="grid gap-2">
              <Label htmlFor="epicId">Voter ID (EPIC)</Label>
              <Input id="epicId" {...form.register('epicId')} disabled={!isEpicIdEditable} />
              {!isEpicIdEditable && canSeeAndEditContactInfo && (
                <p className="text-xs text-muted-foreground mt-1">
                  Voter ID can only be edited by an Admin or Manager.
                </p>
              )}
            </div>
          )}

          {(canSeeAndEditContactInfo || !voter.phone) && (
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" {...form.register('phone')} />
            </div>
          )}
          
          {(canSeeAndEditContactInfo || !voter.address) && (
            <div className="grid gap-2">
              <Label htmlFor="address">Address</Label>
              <Textarea id="address" {...form.register('address')} />
            </div>
          )}

           <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...form.register('notes')} />
          </div>
          
          {canAddPhoto && (
            <>
              <div className="grid gap-2">
                <Label htmlFor="photo">Photo</Label>
                <Input id="photo" type="file" accept="image/*" onChange={handleFileChange} />
              </div>
              {form.watch('photoUrl') && (
                <div className="flex justify-center">
                    <Image src={form.watch('photoUrl')!} alt="Voter photo" width={128} height={128} className="rounded-md h-32 w-32 object-cover" />
                </div>
              )}
            </>
          )}

           <div className="grid gap-2">
            <Label htmlFor="pollingStationName">Polling Station</Label>
            <Input id="pollingStationName" {...form.register('pollingStationName')} disabled={!isPrivilegedUser} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pollingStationAddress">Station Address</Label>
            <Textarea id="pollingStationAddress" {...form.register('pollingStationAddress')} disabled={!isPrivilegedUser} />
          </div>
          <DialogFooter className="mt-4">
            <Button type="submit">Save changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
