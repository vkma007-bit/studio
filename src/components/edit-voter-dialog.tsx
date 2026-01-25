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
  phone: z.string().optional(),
  address: z.string().optional(),
  photoUrl: z.string().optional(),
  pollingStationName: z.string().optional(),
  pollingStationAddress: z.string().optional(),
});

type VoterEditFormValues = z.infer<typeof formSchema>;

interface VoterEditDialogProps {
  voter: Voter;
}

export function VoterEditDialog({ voter }: VoterEditDialogProps) {
  const [open, setOpen] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();

  const form = useForm<VoterEditFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      phone: voter.phone || '',
      address: voter.address || '',
      photoUrl: voter.photoUrl || '',
      pollingStationName: voter.pollingStationName || '',
      pollingStationAddress: voter.pollingStationAddress || '',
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
    
    const phone = data.phone?.trim();
    const address = data.address?.trim();
    const pollingStationName = data.pollingStationName?.trim();
    const pollingStationAddress = data.pollingStationAddress?.trim();

    if (phone !== voter.phone) updateData.phone = phone;
    if (address !== voter.address) updateData.address = address;
    if (data.photoUrl !== voter.photoUrl) updateData.photoUrl = data.photoUrl;
    if (pollingStationName !== voter.pollingStationName) updateData.pollingStationName = pollingStationName;
    if (pollingStationAddress !== voter.pollingStationAddress) updateData.pollingStationAddress = pollingStationAddress;


    if (Object.keys(updateData).length > 0) {
      updateDocumentNonBlocking(voterRef, updateData);
      toast({
        title: 'Voter Updated',
        description: `${voter.name}'s information has been updated.`,
      });
    }
    setOpen(false);
  };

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
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="phone" className="text-right">
              Phone
            </Label>
            <Input id="phone" {...form.register('phone')} className="col-span-3" />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="address" className="text-right">
              Address
            </Label>
            <Textarea id="address" {...form.register('address')} className="col-span-3" />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="photo" className="text-right">
              Photo
            </Label>
            <Input id="photo" type="file" accept="image/*" onChange={handleFileChange} className="col-span-3" />
          </div>
          {form.watch('photoUrl') && (
            <div className="col-span-4 flex justify-center">
                <Image src={form.watch('photoUrl')!} alt="Voter photo" width={128} height={128} className="rounded-md h-32 w-32 object-cover" />
            </div>
          )}
           <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="pollingStationName" className="text-right">
              Polling Station
            </Label>
            <Input id="pollingStationName" {...form.register('pollingStationName')} className="col-span-3" />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="pollingStationAddress" className="text-right">
              Station Address
            </Label>
            <Textarea id="pollingStationAddress" {...form.register('pollingStationAddress')} className="col-span-3" />
          </div>
          <DialogFooter>
            <Button type="submit">Save changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
