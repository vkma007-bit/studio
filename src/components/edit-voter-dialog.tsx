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
import imageCompression from 'browser-image-compression';

const formSchema = z.object({
  epicId: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  fullAddress: z.string().optional(),
  photoUrl: z.string().optional(),
  pollingStationName: z.string().optional(),
  pollingStationAddress: z.string().optional(),
  notes: z.string().optional(),
  division: z.string().optional(),
  landmark: z.string().optional(),
  community: z.string().optional(),
});

type VoterEditFormValues = z.infer<typeof formSchema>;

interface VoterEditDialogProps {
  voter: Voter;
}

export function VoterEditDialog({ voter }: VoterEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();
  const { user, role } = useAuthRole();

  const isPrivilegedUser = role === 'admin' || role === 'manager' || role === 'superadmin';
  const isAdminOrSuperAdmin = role === 'admin' || role === 'superadmin';
  const isSuperAdmin = role === 'superadmin';

  const isAssignedToMe = user?.uid === voter.assignedAgentId;
  const canSeeAndEditContactInfo = isPrivilegedUser || isAssignedToMe;

  const canEditPhone = canSeeAndEditContactInfo || (!voter.assignedAgentId && !voter.phone);
  const canEditFullAddress = canSeeAndEditContactInfo || (!voter.assignedAgentId && !voter.fullAddress);
  const canEditPhoto = canSeeAndEditContactInfo || (!voter.assignedAgentId && !voter.photoUrl);
  const canEditAddress = !voter.address || isPrivilegedUser;


  const form = useForm<VoterEditFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      epicId: voter.epicId || '',
      phone: voter.phone || '',
      address: voter.address || '',
      fullAddress: voter.fullAddress || '',
      photoUrl: voter.photoUrl || '',
      pollingStationName: voter.pollingStationName || '',
      pollingStationAddress: voter.pollingStationAddress || '',
      notes: voter.notes || '',
      division: voter.division || '',
      landmark: voter.landmark || '',
      community: voter.community || '',
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);

    const options = {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 800,
      useWebWorker: true,
    };

    try {
      const compressedFile = await imageCompression(file, options);
      const reader = new FileReader();
      reader.onloadend = () => {
        form.setValue('photoUrl', reader.result as string);
        setIsCompressing(false);
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      console.error('Image compression error:', error);
      toast({
        variant: 'destructive',
        title: 'Error compressing image',
        description: 'There was a problem processing your image. Please try another one.',
      });
      setIsCompressing(false);
      form.setValue('photoUrl', voter.photoUrl || '');
      if (e.target) e.target.value = '';
    }
  };

  const onSubmit = (data: VoterEditFormValues) => {
    const voterRef = doc(firestore, 'voters', voter.id);
    const updateData: { [key: string]: any } = {};

    const fields: (keyof VoterEditFormValues)[] = [
        'epicId', 'phone', 'address', 'fullAddress', 'photoUrl', 
        'pollingStationName', 'pollingStationAddress', 'notes',
        'division', 'landmark', 'community'
    ];
    
    let hasChanges = false;
    for (const field of fields) {
        const formValue = data[field];
        const voterValue = voter[field as keyof Voter] || '';
        
        let canUpdate = false;
        
        const valueToCompare = typeof formValue === 'string' ? formValue?.trim() : formValue;

        switch (field) {
            case 'pollingStationName':
            case 'pollingStationAddress':
            case 'epicId':
                canUpdate = isPrivilegedUser;
                break;
            case 'phone':
                canUpdate = canSeeAndEditContactInfo || (!voter.assignedAgentId && !voter.phone);
                break;
            case 'fullAddress':
                canUpdate = canSeeAndEditContactInfo || (!voter.assignedAgentId && !voter.fullAddress);
                break;
            case 'photoUrl':
                canUpdate = canSeeAndEditContactInfo || (!voter.assignedAgentId && !voter.photoUrl);
                break;
            case 'address':
                canUpdate = !voter.address || isPrivilegedUser;
                break;
            case 'notes':
                canUpdate = true;
                break;
            case 'division':
            case 'landmark':
                canUpdate = isAdminOrSuperAdmin;
                break;
            case 'community':
                canUpdate = isSuperAdmin;
                break;
        }
        
        if (canUpdate && valueToCompare !== voterValue) {
            updateData[field] = valueToCompare;
            hasChanges = true;
        }
    }


    if (hasChanges) {
      updateDocumentNonBlocking(voterRef, updateData);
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
              {!isEpicIdEditable && (
                <p className="text-xs text-muted-foreground mt-1">
                  Voter ID can only be edited by an Admin or Manager.
                </p>
              )}
            </div>
          )}

          {canEditPhone && (
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" {...form.register('phone')} />
            </div>
          )}
          
          {canEditAddress && (
            <div className="grid gap-2">
              <Label htmlFor="address">Address</Label>
              <Textarea id="address" {...form.register('address')} />
            </div>
          )}

          {canEditFullAddress && (
            <div className="grid gap-2">
              <Label htmlFor="fullAddress">Full Address</Label>
              <Textarea id="fullAddress" {...form.register('fullAddress')} />
              <p className="text-xs text-muted-foreground">You can paste a Google Maps link here for easy navigation.</p>
            </div>
          )}

           <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...form.register('notes')} />
          </div>
          
          {canEditPhoto && (
            <>
              <div className="grid gap-2">
                <Label htmlFor="photo">Photo {isCompressing ? '(Compressing...)' : ''}</Label>
                <Input id="photo" type="file" accept="image/*" capture="environment" onChange={handleFileChange} disabled={isCompressing} />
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
          {!isPrivilegedUser && (
              <p className="text-xs text-muted-foreground -mt-2">
                  Polling station information can only be edited by an Admin or Manager.
              </p>
          )}
          
          <div className="grid gap-2">
            <Label htmlFor="division">Division</Label>
            <Input id="division" {...form.register('division')} disabled={!isAdminOrSuperAdmin} />
            {!isAdminOrSuperAdmin && <p className="text-xs text-muted-foreground mt-1">Only Admins can edit.</p>}
          </div>
          
          <div className="grid gap-2">
            <Label htmlFor="landmark">Landmark</Label>
            <Input id="landmark" {...form.register('landmark')} disabled={!isAdminOrSuperAdmin} />
            {!isAdminOrSuperAdmin && <p className="text-xs text-muted-foreground mt-1">Only Admins can edit.</p>}
          </div>

          {isSuperAdmin && (
            <div className="grid gap-2">
              <Label htmlFor="community">Community</Label>
              <Input id="community" {...form.register('community')} disabled={!isSuperAdmin} />
            </div>
          )}

          <DialogFooter className="mt-4">
            <Button type="submit" disabled={isCompressing}>{isCompressing ? 'Processing Image...' : 'Save changes'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
