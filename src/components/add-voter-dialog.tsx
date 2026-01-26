'use client';
import { useState, useMemo } from 'react';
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
import { Agent, Voter } from '@/lib/types';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, query, where, getDocs } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { PlusCircle } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';

const formSchema = z.object({
  partNo: z.string().min(1, 'Part No. is required'),
  serialNo: z.string().min(1, 'Serial No. is required'),
  name: z.string().min(1, 'Name is required'),
  fatherName: z.string().min(1, "Father's name is required"),
  epicId: z.string().min(1, 'Voter ID is required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  age: z.coerce.number().min(18, 'Age must be at least 18'),
  address: z.string().optional(),
  phone: z.string().optional(),
  pollingStationName: z.string().optional(),
  pollingStationAddress: z.string().optional(),
  photoUrl: z.string().optional(),
  assignedAgentId: z.string().optional(),
});

type VoterFormValues = z.infer<typeof formSchema>;

interface AddVoterDialogProps {
    agents: Agent[];
    currentUserRole: 'admin' | 'manager' | 'agent' | null;
}

export function AddVoterDialog({ agents, currentUserRole }: AddVoterDialogProps) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();

  const form = useForm<VoterFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      gender: 'Male',
      photoUrl: '',
    },
  });
  
  const votersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'voters')) : null, [firestore]);
  const { data: votersData } = useCollection<Voter>(votersQuery);

  const uniquePollingStations = useMemo(() => {
    if (!votersData) return { names: [], addresses: [] };
    const names = new Set<string>();
    const addresses = new Set<string>();
    votersData.forEach(voter => {
      if (voter.pollingStationName) names.add(voter.pollingStationName);
      if (voter.pollingStationAddress) addresses.add(voter.pollingStationAddress);
    });
    return { names: Array.from(names), addresses: Array.from(addresses) };
  }, [votersData]);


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
      console.error(error);
      toast({
        variant: 'destructive',
        title: 'Error compressing image',
        description: 'Please try selecting a different image.',
      });
      setIsCompressing(false);
      form.setValue('photoUrl', '');
      if (e.target) e.target.value = '';
    }
  };

  const onSubmit = async (data: VoterFormValues) => {
    setIsLoading(true);
    try {
        const votersRef = collection(firestore, 'voters');
        const q = query(votersRef, where('partNo', '==', data.partNo), where('serialNo', '==', data.serialNo));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
            toast({
                variant: 'destructive',
                title: 'Voter Already Exists',
                description: `A voter with Part No. ${data.partNo} and Serial No. ${data.serialNo} already exists.`,
            });
            setIsLoading(false);
            return;
        }

      const assignedAgentId = data.assignedAgentId === 'unassigned' ? undefined : data.assignedAgentId;

      const newVoter: Omit<Voter, 'id'> = {
        ...data,
        assignedAgentId,
        status: 'New',
        age: Number(data.age),
      };

      await addDoc(collection(firestore, 'voters'), newVoter);
      
      toast({
        title: 'Voter Added',
        description: `${data.name} has been added to the directory.`,
      });
      form.reset();
      setOpen(false);
    } catch (error: any) {
      console.error('Error adding voter:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Could not add voter.',
      });
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2" />
          Add Voter
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Voter</DialogTitle>
          <DialogDescription>
            Fill in the details to add a new voter. Part No. and Serial No. must be a unique combination.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 py-4 max-h-[70vh] overflow-y-auto pr-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="partNo">Part No.</Label>
              <Input id="partNo" {...form.register('partNo')} />
              {form.formState.errors.partNo && <p className="text-destructive text-xs mt-1">{form.formState.errors.partNo.message}</p>}
            </div>
            <div>
              <Label htmlFor="serialNo">Serial No.</Label>
              <Input id="serialNo" {...form.register('serialNo')} />
              {form.formState.errors.serialNo && <p className="text-destructive text-xs mt-1">{form.formState.errors.serialNo.message}</p>}
            </div>
          </div>
           <div>
              <Label htmlFor="epicId">Voter ID (EPIC)</Label>
              <Input id="epicId" {...form.register('epicId')} />
              {form.formState.errors.epicId && <p className="text-destructive text-xs mt-1">{form.formState.errors.epicId.message}</p>}
          </div>
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" {...form.register('name')} />
            {form.formState.errors.name && <p className="text-destructive text-xs mt-1">{form.formState.errors.name.message}</p>}
          </div>
          <div>
            <Label htmlFor="fatherName">Father's Name</Label>
            <Input id="fatherName" {...form.register('fatherName')} />
            {form.formState.errors.fatherName && <p className="text-destructive text-xs mt-1">{form.formState.errors.fatherName.message}</p>}
          </div>
           <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="age">Age</Label>
              <Input id="age" type="number" {...form.register('age')} />
              {form.formState.errors.age && <p className="text-destructive text-xs mt-1">{form.formState.errors.age.message}</p>}
            </div>
            <div>
                 <Label htmlFor="gender">Gender</Label>
                 <Select onValueChange={(value) => form.setValue('gender', value as 'Male' | 'Female' | 'Other')} defaultValue={form.getValues('gender')}>
                    <SelectTrigger id="gender">
                        <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                 </Select>
            </div>
          </div>
           <div>
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" {...form.register('phone')} />
          </div>
           <div>
              <Label htmlFor="address">Address</Label>
              <Input id="address" {...form.register('address')} />
          </div>
           <div>
              <Label htmlFor="pollingStationName">Polling Station Name</Label>
              <Input id="pollingStationName" {...form.register('pollingStationName')} list="polling-station-names" />
              <datalist id="polling-station-names">
                {uniquePollingStations.names.map(name => (
                  <option key={name} value={name} />
                ))}
              </datalist>
          </div>
           <div>
              <Label htmlFor="pollingStationAddress">Polling Station Address</Label>
              <Input id="pollingStationAddress" {...form.register('pollingStationAddress')} list="polling-station-addresses" />
               <datalist id="polling-station-addresses">
                {uniquePollingStations.addresses.map(address => (
                  <option key={address} value={address} />
                ))}
              </datalist>
          </div>

          <div>
            <Label htmlFor="photo">Photo {isCompressing ? '(Compressing...)' : ''}</Label>
            <Input id="photo" type="file" accept="image/*" capture="environment" onChange={handleFileChange} disabled={isCompressing} />
          </div>
          {form.watch('photoUrl') && (
            <div className="flex justify-center">
              <Image src={form.watch('photoUrl')!} alt="Voter photo preview" width={100} height={100} className="rounded-md h-24 w-24 object-cover" />
            </div>
          )}

          {(currentUserRole === 'admin' || currentUserRole === 'manager') && (
            <div>
              <Label htmlFor="assignedAgentId">Assign to Agent/Manager</Label>
              <Select onValueChange={(value) => form.setValue('assignedAgentId', value)}>
                <SelectTrigger id="assignedAgentId">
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
          )}

          <DialogFooter className='mt-4'>
            <Button type="submit" disabled={isLoading || isCompressing}>{isLoading ? 'Adding...' : isCompressing ? 'Processing Image...' : 'Add Voter'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
