'use client';
import { useState, useMemo, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { collection, doc, writeBatch, query, setDoc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { PlusCircle, Trash, Users, KeyRound } from 'lucide-react';
import { Agent } from '@/lib/types';
import { Switch } from '@/components/ui/switch';
import { EditUserDialog } from '@/components/edit-user-dialog';
import { useAppSettings } from '@/hooks/use-app-settings';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ImagePreviewDialog } from '@/components/image-preview-dialog';

const formSchema = z.object({
  uid: z.string().min(1, 'User Auth UID is required'),
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['agent', 'manager', 'admin', 'campaign_manager']),
  managerId: z.string().optional(),
  canViewDirectory: z.boolean().default(false),
});

type UserFormValues = z.infer<typeof formSchema>;

type DisplayUser = Agent & {
    role: 'superadmin' | 'admin' | 'manager' | 'campaign_manager' | 'agent';
};

export default function UserManagementPage() {
  const { user, role, agentProfile, isRoleLoading, isUserLoading } = useAuthRole();
  const firestore = useFirestore();
  const { toast } = useToast();
  const router = useRouter();
  const { settings, isLoadingSettings } = useAppSettings();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Data fetching
  const agentsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'agents')) : null, [firestore]);
  const adminsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'roles_admin')) : null, [firestore]);
  const managersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'roles_manager')) : null, [firestore]);
  const superAdminsQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'roles_superadmin')) : null, [firestore]);
  const campaignManagersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'roles_campaign_manager')) : null, [firestore]);

  const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsQuery);
  const { data: admins, isLoading: adminsLoading } = useCollection(adminsQuery);
  const { data: managers, isLoading: managersLoading } = useCollection(managersQuery);
  const { data: superAdmins, isLoading: superAdminsLoading } = useCollection(superAdminsQuery);
  const { data: campaignManagers, isLoading: campaignManagersLoading } = useCollection(campaignManagersQuery);

  const form = useForm<UserFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      role: 'agent',
      managerId: '',
      canViewDirectory: false,
    },
  });

  const selectedRole = form.watch('role');

  useEffect(() => {
    const isAdminOrSuperAdmin = role === 'admin' || role === 'superadmin';
    if (isUserLoading || isRoleLoading) return;
    if (agentProfile?.requiresPasswordChange) {
      router.push('/setup-account');
    } else if (!user || !isAdminOrSuperAdmin) {
      router.push('/login');
    }
  }, [isUserLoading, isRoleLoading, user, role, agentProfile, router]);

  const displayUsers = useMemo(() => {
    if (!agents || !admins || !managers || !superAdmins || !campaignManagers) return [];
    
    const superAdminIds = new Set(superAdmins.map(s => s.id));
    const adminIds = new Set(admins.map(a => a.id));
    const managerIds = new Set(managers.map(m => m.id));
    const campaignManagerIds = new Set(campaignManagers.map(c => c.id));

    return agents.map(agent => {
      let role: 'superadmin' | 'admin' | 'manager' | 'campaign_manager' | 'agent' = 'agent';
      if (superAdminIds.has(agent.id)) {
        role = 'superadmin';
      } else if (adminIds.has(agent.id)) {
        role = 'admin';
      } else if (managerIds.has(agent.id)) {
        role = 'manager';
      } else if (campaignManagerIds.has(agent.id)) {
        role = 'campaign_manager';
      }
      return { ...agent, role };
    });
  }, [agents, admins, managers, superAdmins, campaignManagers]);
  
  const managersList = useMemo(() => {
    return displayUsers.filter(u => u.role === 'manager');
  }, [displayUsers]);

  const filteredUsers = useMemo(() => {
    if (!displayUsers) return [];
    if (!searchTerm.trim()) return displayUsers;
    const lowercasedTerm = searchTerm.toLowerCase();
    return displayUsers.filter(user =>
        user.name.toLowerCase().includes(lowercasedTerm) ||
        user.email.toLowerCase().includes(lowercasedTerm)
    );
  }, [displayUsers, searchTerm]);

  const onSubmit = async (data: UserFormValues) => {
    if (!firestore) return;
    setIsSubmitting(true);

    const batch = writeBatch(firestore);

    const agentRef = doc(firestore, 'agents', data.uid);
    batch.set(agentRef, {
      id: data.uid,
      name: data.name,
      email: data.email,
      deactivated: false,
      managerId: data.role === 'agent' ? (data.managerId || null) : null,
      canViewDirectory: data.role === 'agent' ? data.canViewDirectory : false,
      requiresPasswordChange: true,
    }, { merge: true });

    // Clean up all possible roles before assigning the new one
    const managerRoleCleanupRef = doc(firestore, 'roles_manager', data.uid);
    const adminRoleCleanupRef = doc(firestore, 'roles_admin', data.uid);
    const campaignManagerRoleCleanupRef = doc(firestore, 'roles_campaign_manager', data.uid);
    batch.delete(managerRoleCleanupRef);
    batch.delete(adminRoleCleanupRef);
    batch.delete(campaignManagerRoleCleanupRef);

    if (data.role === 'manager') {
      const managerRoleRef = doc(firestore, 'roles_manager', data.uid);
      batch.set(managerRoleRef, { isManager: true });
    }
    if (data.role === 'admin') {
      const adminRoleRef = doc(firestore, 'roles_admin', data.uid);
      batch.set(adminRoleRef, { isAdmin: true });
    }
    if (data.role === 'campaign_manager') {
      const campaignManagerRoleRef = doc(firestore, 'roles_campaign_manager', data.uid);
      batch.set(campaignManagerRoleRef, { isCampaignManager: true });
    }

    try {
      await batch.commit();
      toast({
        title: 'User Onboarded',
        description: `${data.name} has been set up as a(n) ${data.role}.`,
      });
      form.reset();
    } catch (error: any) {
      console.error('Error onboarding user:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Could not onboard user.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (userToDelete: DisplayUser) => {
    if (!firestore) return;

    if (userToDelete.role === 'superadmin') {
      toast({
        variant: 'destructive',
        title: 'Action Not Allowed',
        description: 'Superadmin users cannot be deleted from the application UI.',
      });
      return;
    }

    const batch = writeBatch(firestore);

    batch.delete(doc(firestore, 'agents', userToDelete.id));

    if (userToDelete.role === 'manager') {
      batch.delete(doc(firestore, 'roles_manager', userToDelete.id));
    }
    if (userToDelete.role === 'admin') {
      batch.delete(doc(firestore, 'roles_admin', userToDelete.id));
    }
    if (userToDelete.role === 'campaign_manager') {
      batch.delete(doc(firestore, 'roles_campaign_manager', userToDelete.id));
    }

    try {
        await batch.commit();
        toast({
            title: 'User Deleted',
            description: `${userToDelete.name}'s records have been removed. This does not delete their auth account.`,
        });
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Deletion Failed',
            description: error.message || 'Could not delete user records.',
        });
    }
  };
  
  const handleUnlockDevice = async (userToUnlock: DisplayUser) => {
    if (!firestore) return;
    const agentRef = doc(firestore, 'agents', userToUnlock.id);
    try {
        await updateDoc(agentRef, {
            deviceId: null,
            deviceLockActive: false,
        });
        toast({
            title: 'Device Unlocked',
            description: `${userToUnlock.name} can now log in from a new device.`,
        });
    } catch (error: any) {
        toast({
            variant: 'destructive',
            title: 'Unlock Failed',
            description: error.message || 'Could not unlock device.',
        });
    }
  };

  const handleToggleStatus = async (userToUpdate: DisplayUser, isDeactivated: boolean) => {
    if (!firestore) return;

    if (userToUpdate.role === 'superadmin') {
      toast({
        variant: 'destructive',
        title: 'Action Not Allowed',
        description: 'Superadmin status cannot be changed from the application UI.',
      });
      return;
    }

    const agentRef = doc(firestore, 'agents', userToUpdate.id);
    try {
      await updateDoc(agentRef, { deactivated: isDeactivated });
      toast({
        title: 'User Status Updated',
        description: `${userToUpdate.name} has been ${isDeactivated ? 'deactivated' : 'activated'}.`,
      });
    } catch (error: any) {
      console.error('Error updating user status:', error);
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: error.message || 'Could not update user status.',
      });
    }
  };
  
  const handleDeviceLockToggle = async (enabled: boolean) => {
    if (!firestore) return;
    const settingsRef = doc(firestore, 'settings', 'features');
    try {
      await setDoc(settingsRef, { isDeviceLockEnabled: enabled }, { merge: true });
      toast({
        title: 'Setting Updated',
        description: `Device lock feature has been ${enabled ? 'enabled' : 'disabled'}.`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: error.message || 'Could not update setting.',
      });
    }
  };


  if (isUserLoading || isRoleLoading || isLoadingSettings || agentProfile?.requiresPasswordChange || !(role === 'admin' || role === 'superadmin')) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-8">
          <Card>
            <CardHeader>
                <CardTitle>How to Add a User</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="space-y-4 text-sm text-muted-foreground">
                   <p>1. Go to your Firebase Console &gt; <strong>Authentication</strong> section.</p>
                   <p>2. Click <strong>Add user</strong>, then enter their email and a temporary password.</p>
                   <p>3. After creating, copy the <strong>User UID</strong> from the user list.</p>
                   <p>4. Paste the UID into the form below to onboard them into the app.</p>
                   <p className='font-bold mt-2'>To grant Super Admin, manually add a document in your Firestore `roles_superadmin` collection with the user's UID as the document ID.</p>
                </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>Onboard New User</CardTitle>
              <CardDescription>
                Onboard a new user into the app.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="uid">User Auth UID</Label>
                  <Input id="uid" {...form.register('uid')} placeholder="Get this from Firebase Console" />
                  {form.formState.errors.uid && <p className="text-destructive text-xs mt-1">{form.formState.errors.uid.message}</p>}
                </div>
                <div>
                  <Label htmlFor="name">Full Name</Label>
                  <Input id="name" {...form.register('name')} />
                  {form.formState.errors.name && <p className="text-destructive text-xs mt-1">{form.formState.errors.name.message}</p>}
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" {...form.register('email')} />
                  {form.formState.errors.email && <p className="text-destructive text-xs mt-1">{form.formState.errors.email.message}</p>}
                </div>
                <div>
                  <Label htmlFor="role">Role</Label>
                  <Select onValueChange={(value) => form.setValue('role', value as 'agent' | 'manager' | 'admin' | 'campaign_manager')} defaultValue={form.getValues('role')}>
                    <SelectTrigger id="role">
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
                  <div className='space-y-4'>
                    <div>
                      <Label htmlFor="managerId">Assign to Manager (Optional)</Label>
                      <Select onValueChange={(value) => form.setValue('managerId', value === 'none' ? '' : value)} defaultValue={form.getValues('managerId')}>
                        <SelectTrigger id="managerId">
                          <SelectValue placeholder="Select a manager" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">- No Manager -</SelectItem>
                          {managersList.map(manager => (
                            <SelectItem key={manager.id} value={manager.id}>{manager.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                     <div className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                            <Label htmlFor="canViewDirectory" className="text-sm font-medium">Voter Directory Access</Label>
                            <p className="text-xs text-muted-foreground">
                                Allow this agent to view the main voter directory.
                            </p>
                        </div>
                        <Controller
                          control={form.control}
                          name="canViewDirectory"
                          render={({ field }) => (
                            <Switch
                                id="canViewDirectory"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                            />
                          )}
                        />
                    </div>
                  </div>
                )}

                <Button type="submit" disabled={isSubmitting} className="w-full">
                  <PlusCircle className="mr-2" />
                  {isSubmitting ? 'Onboarding...' : 'Onboard User'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
                <CardTitle>Application Settings</CardTitle>
                <CardDescription>
                    Manage global settings for the application.
                </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
                {isLoadingSettings ? <p>Loading settings...</p> : (
                    <>
                        <div className="flex items-center justify-between rounded-lg border p-4">
                            <div className="space-y-0.5">
                                <Label htmlFor="device-lock-switch" className="text-base">Device Lock for Agents</Label>
                                <p className="text-sm text-muted-foreground">
                                    Force agents to use only the first device they log in with.
                                </p>
                            </div>
                            <Switch
                                id="device-lock-switch"
                                checked={settings.isDeviceLockEnabled}
                                onCheckedChange={handleDeviceLockToggle}
                                aria-label="Toggle Device Lock for Agents"
                            />
                        </div>
                    </>
                )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
                <div className="flex items-center gap-3">
                     <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                        <Users className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                        <CardTitle>User Directory</CardTitle>
                        <CardDescription>
                            A list of all users with assigned roles in the system.
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
              {agentsLoading || adminsLoading || managersLoading || superAdminsLoading || campaignManagersLoading ? (
                <p>Loading users...</p>
              ) : (
                <>
                  <div className="mb-4">
                    <Input
                        placeholder="Search by name or email..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="max-w-sm"
                    />
                  </div>
                  <div className="border rounded-md">
                      <Table>
                          <TableHeader>
                          <TableRow>
                              <TableHead>Name</TableHead>
                              <TableHead>Email</TableHead>
                              <TableHead>Role</TableHead>
                              <TableHead>Directory</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className='text-right'>Actions</TableHead>
                          </TableRow>
                          </TableHeader>
                          <TableBody>
                          {filteredUsers.map((dUser) => (
                              <TableRow key={dUser.id}>
                              <TableCell className="font-medium flex items-center gap-3">
                                <ImagePreviewDialog imageUrl={dUser.photoUrl} altText={dUser.name}>
                                  <Avatar className={dUser.photoUrl ? 'cursor-pointer' : ''}>
                                      {dUser.photoUrl ? (
                                          <AvatarImage src={dUser.photoUrl} alt={dUser.name} />
                                      ) : (
                                          <AvatarFallback>{dUser.name.charAt(0)}</AvatarFallback>
                                      )}
                                  </Avatar>
                                </ImagePreviewDialog>
                                {dUser.name}
                              </TableCell>
                              <TableCell>{dUser.email}</TableCell>
                              <TableCell>
                                  <Badge variant={dUser.role === 'admin' ? 'default' : (dUser.role === 'superadmin' ? 'destructive' : (dUser.role === 'manager' ? 'secondary' : (dUser.role === 'campaign_manager' ? 'outline' : 'outline')))}>
                                      {dUser.role.charAt(0).toUpperCase() + dUser.role.slice(1).replace('_', ' ')}
                                  </Badge>
                              </TableCell>
                              <TableCell>
                                {dUser.role === 'agent' && (
                                  <Badge variant={dUser.canViewDirectory ? 'secondary' : 'outline'}>
                                    {dUser.canViewDirectory ? 'Enabled' : 'Disabled'}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                  <Badge variant={dUser.deactivated ? 'destructive' : 'secondary'}>
                                      {dUser.deactivated ? 'Deactivated' : 'Active'}
                                  </Badge>
                              </TableCell>
                              <TableCell className='text-right flex items-center justify-end gap-1'>
                                  {dUser.id !== user?.uid && dUser.role !== 'superadmin' && (
                                    <EditUserDialog userToEdit={dUser} managersList={managersList} />
                                  )}
                                  {dUser.deviceLockActive && settings.isDeviceLockEnabled && (
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                          <Button variant="ghost" size="icon" className="text-amber-600 hover:text-amber-700" title="Unlock Device">
                                              <KeyRound className="h-4 w-4" />
                                          </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                          <AlertDialogHeader>
                                              <AlertDialogTitle>Unlock Device for {dUser.name}?</AlertDialogTitle>
                                              <AlertDialogDescription>
                                                  This will allow the user to log in from a new device, which will become their new locked device. Are you sure?
                                              </AlertDialogDescription>
                                          </AlertDialogHeader>
                                          <AlertDialogFooter>
                                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                                              <AlertDialogAction onClick={() => handleUnlockDevice(dUser)}>Yes, Unlock</AlertDialogAction>
                                          </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  )}
                                  {dUser.id !== user?.uid && dUser.role !== 'superadmin' && (
                                    <div className="flex items-center space-x-2">
                                        <Switch
                                            id={`status-switch-${dUser.id}`}
                                            checked={!dUser.deactivated}
                                            onCheckedChange={(checked) => handleToggleStatus(dUser, !checked)}
                                            disabled={dUser.id === user?.uid || dUser.role === 'superadmin'}
                                            aria-label="Activate or Deactivate User"
                                        />
                                        <Label htmlFor={`status-switch-${dUser.id}`} className='text-sm text-muted-foreground sr-only'>
                                            {dUser.deactivated ? 'Deactivated' : 'Active'}
                                        </Label>
                                    </div>
                                  )}
                                  <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" disabled={dUser.id === user?.uid || dUser.role === 'superadmin'}>
                                              <Trash className="h-4 w-4" />
                                          </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                          <AlertDialogHeader>
                                          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                          <AlertDialogDescription>
                                              This will delete the user's records from the database. It will not delete their authentication account. This action cannot be undone.
                                          </AlertDialogDescription>
                                          </AlertDialogHeader>
                                          <AlertDialogFooter>
                                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                                          <AlertDialogAction onClick={() => handleDeleteUser(dUser)}>Delete</AlertDialogAction>
                                          </AlertDialogFooter>
                                      </AlertDialogContent>
                                  </AlertDialog>
                              </TableCell>
                              </TableRow>
                          ))}
                          </TableBody>
                      </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
