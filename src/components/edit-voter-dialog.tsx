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
  role: 'admin' | 'manager' | 'agent' | null;
}

export function VoterEditDialog({ voter, role }: VoterEditDialogProps) {
  const [open, setOpen] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();

  const form = useForm<VoterEditFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      epicId: voter.epicId || '',
      phone: voter.phone || '',
      address: voter.address || '',
      photoUrl: voter.photoUrl || '',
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
    
    const epicId = data.epicId?.trim();
    const phone = data.phone?.trim();
    const address = data.address?.trim();
    const pollingStationName = data.pollingStationName?.trim();
    const pollingStationAddress = data.pollingStationAddress?.trim();
    const notes = data.notes?.trim();

    if (epicId !== voter.epicId) updateData.epicId = epicId;
    if (phone !== voter.phone) updateData.phone = phone;
    if (address !== voter.address) updateData.address = address;
    if (data.photoUrl !== voter.photoUrl) updateData.photoUrl = data.photoUrl;
    if (pollingStationName !== voter.pollingStationName) updateData.pollingStationName = pollingStationName;
    if (pollingStationAddress !== voter.pollingStationAddress) updateData.pollingStationAddress = pollingStationAddress;
    if (notes !== voter.notes) updateData.notes = notes;


    if (Object.keys(updateData).length > 0) {
      updateDocumentNonBlocking(voterRef, updateData);
      toast({
        title: 'Voter Updated',
        description: `${voter.name}'s information has been updated.`,
      });
    }
    setOpen(false);
  };
  
  const canAdminOverwrite = role === 'admin';
  const isPhoneEditable = canAdminOverwrite || !voter.phone?.trim();
  const isAddressEditable = canAdminOverwrite || !voter.address?.trim();
  const isPhotoEditable = canAdminOverwrite || !voter.photoUrl?.trim();
  const isEpicIdEditable = role === 'admin' || role === 'manager';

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
          <div className="grid gap-2">
            <Label htmlFor="epicId">Voter ID (EPIC)</Label>
            <Input id="epicId" {...form.register('epicId')} disabled={!isEpicIdEditable} />
            {!isEpicIdEditable && (
              <p className="text-xs text-muted-foreground mt-1">
                Voter ID can only be edited by an Admin or Manager.
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...form.register('phone')} disabled={!isPhoneEditable} />
            {!isPhoneEditable && (
              <p className="text-xs text-muted-foreground mt-1">
                An existing phone number can only be changed by an Admin.
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="address">Address</Label>
            <Textarea id="address" {...form.register('address')} disabled={!isAddressEditable} />
             {!isAddressEditable && (
              <p className="text-xs text-muted-foreground mt-1">
                An existing address can only be changed by an Admin.
              </p>
            )}
          </div>
           <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...form.register('notes')} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="photo">Photo</Label>
            <Input id="photo" type="file" accept="image/*" onChange={handleFileChange} disabled={!isPhotoEditable} />
             {!isPhotoEditable && (
              <p className="text-xs text-muted-foreground mt-1">
                An existing photo can only be changed by an Admin.
              </p>
            )}
          </div>
          {form.watch('photoUrl') && (
            <div className="flex justify-center">
                <Image src={form.watch('photoUrl')!} alt="Voter photo" width={128} height={128} className="rounded-md h-32 w-32 object-cover" />
            </div>
          )}
           <div className="grid gap-2">
            <Label htmlFor="pollingStationName">Polling Station</Label>
            <Input id="pollingStationName" {...form.register('pollingStationName')} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pollingStationAddress">Station Address</Label>
            <Textarea id="pollingStationAddress" {...form.register('pollingStationAddress')} />
          </div>
          <DialogFooter className="mt-4">
            <Button type="submit">Save changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
