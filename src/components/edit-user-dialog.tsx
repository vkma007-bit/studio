'use client';
import { useState, useEffect } from 'react';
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
import { Agent } from '@/lib/types';
import { useFirestore } from '@/firebase';
import { doc, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Pencil } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Switch } from './ui/switch';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['agent', 'manager', 'admin', 'campaign_manager']),
  managerId: z.string().optional(),
  canViewDirectory: z.boolean().optional(),
});

type UserFormValues = z.infer<typeof formSchema>;

type DisplayUser = Agent & {
    role: 'superadmin' | 'admin' | 'manager' | 'campaign_manager' | 'agent';
};

interface EditUserDialogProps {
    userToEdit: DisplayUser;
    managersList: DisplayUser[];
}

export function EditUserDialog({ userToEdit, managersList }: EditUserDialogProps) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();

  const form = useForm<UserFormValues>({
    resolver: zodResolver(formSchema),
  });

  const selectedRole = form.watch('role');

  useEffect(() => {
    if (open && userToEdit.role !== 'superadmin') {
        form.reset({
            name: userToEdit.name,
            email: userToEdit.email,
            role: userToEdit.role,
            managerId: userToEdit.managerId || '',
            canViewDirectory: userToEdit.canViewDirectory ?? false,
        });
    }
  }, [userToEdit, form, open]);
  
  // Exclude the user being edited from the list of potential managers
  const filteredManagers = managersList.filter(m => m.id !== userToEdit.id);

  const onSubmit = async (data: UserFormValues) => {
    if (!firestore || userToEdit.role === 'superadmin') return;
    setIsSubmitting(true);

    const batch = writeBatch(firestore);
    const userId = userToEdit.id;

    // 1. Update agent profile
    const agentRef = doc(firestore, 'agents', userId);
    batch.update(agentRef, {
      name: data.name,
      email: data.email,
      managerId: data.role === 'agent' ? (data.managerId || null) : null,
      canViewDirectory: data.role === 'agent' ? data.canViewDirectory : false,
    });

    // 2. Clean up old role documents to handle role changes
    const managerRoleCleanupRef = doc(firestore, 'roles_manager', userId);
    const adminRoleCleanupRef = doc(firestore, 'roles_admin', userId);
    const campaignManagerCleanupRef = doc(firestore, 'roles_campaign_manager', userId);
    batch.delete(managerRoleCleanupRef);
    batch.delete(adminRoleCleanupRef);
    batch.delete(campaignManagerCleanupRef);

    // 3. Create new role document if needed
    if (data.role === 'manager') {
      const managerRoleRef = doc(firestore, 'roles_manager', userId);
      batch.set(managerRoleRef, { isManager: true });
    }
    if (data.role === 'admin') {
      const adminRoleRef = doc(firestore, 'roles_admin', userId);
      batch.set(adminRoleRef, { isAdmin: true });
    }
    if (data.role === 'campaign_manager') {
      const campaignManagerRoleRef = doc(firestore, 'roles_campaign_manager', userId);
      batch.set(campaignManagerRoleRef, { isCampaignManager: true });
    }

    try {
      await batch.commit();
      toast({
        title: 'User Updated',
        description: `${data.name}'s profile has been updated.`,
      });
      setOpen(false);
    } catch (error: any) {
      console.error('Error updating user:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Could not update user.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (userToEdit.role === 'superadmin') {
      return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
            <Pencil className="h-4 w-4" />
            <span className="sr-only">Edit User</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit {userToEdit.name}</DialogTitle>
          <DialogDescription>
            Update the user's details and role assignments.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div>
                <Label htmlFor="name-edit">Full Name</Label>
                <Input id="name-edit" {...form.register('name')} />
                {form.formState.errors.name && <p className="text-destructive text-xs mt-1">{form.formState.errors.name.message}</p>}
            </div>
            <div>
                <Label htmlFor="email-edit">Email</Label>
                <Input id="email-edit" type="email" {...form.register('email')} />
                {form.formState.errors.email && <p className="text-destructive text-xs mt-1">{form.formState.errors.email.message}</p>}
            </div>
            <div>
                <Label htmlFor="role-edit">Role</Label>
                <Select onValueChange={(value) => form.setValue('role', value as 'agent' | 'manager' | 'admin' | 'campaign_manager')} defaultValue={form.getValues('role')}>
                <SelectTrigger id="role-edit">
                    <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="agent">Agent</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="campaign_manager">Campaign Manager</SelectItem>
                </SelectContent>
                </Select>
            </div>
            
            {selectedRole === 'agent' && (
              <>
                <div>
                  <Label htmlFor="managerId-edit">Assign to Manager (Optional)</Label>
                  <Select onValueChange={(value) => form.setValue('managerId', value === 'none' ? '' : value)} defaultValue={form.getValues('managerId')}>
                      <SelectTrigger id="managerId-edit">
                      <SelectValue placeholder="Select a manager" />
                      </SelectTrigger>
                      <SelectContent>
                      <SelectItem value="none">- No Manager -</SelectItem>
                      {filteredManagers.map(manager => (
                          <SelectItem key={manager.id} value={manager.id}>{manager.name}</SelectItem>
                      ))}
                      </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3 mt-2">
                    <div className="space-y-0.5">
                        <Label htmlFor="canViewDirectory-edit" className="text-sm font-medium">Voter Directory Access</Label>
                        <p className="text-xs text-muted-foreground">
                            Allow this agent to view the main voter directory.
                        </p>
                    </div>
                    <Switch
                        id="canViewDirectory-edit"
                        checked={form.watch('canViewDirectory')}
                        onCheckedChange={(checked) => form.setValue('canViewDirectory', checked)}
                    />
                </div>
              </>
            )}

            <DialogFooter className='mt-4'>
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
            </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
