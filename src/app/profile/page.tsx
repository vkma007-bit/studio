'use client';
import { useState, useEffect } from 'react';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useAuth, useFirestore } from '@/firebase';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { doc, updateDoc } from 'firebase/firestore';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import { Loader2, Palette, User, Lock } from 'lucide-react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

const nameFormSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
});

const passwordFormSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters.'),
    confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
    message: "New passwords don't match.",
    path: ['confirmPassword'],
});

export default function ProfilePage() {
  const { user, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const router = useRouter();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [isPhotoLoading, setIsPhotoLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const nameForm = useForm<z.infer<typeof nameFormSchema>>({
    resolver: zodResolver(nameFormSchema),
  });

  const passwordForm = useForm<z.infer<typeof passwordFormSchema>>({
      resolver: zodResolver(passwordFormSchema)
  });

  useEffect(() => {
    if (!isUserLoading && !isRoleLoading) {
      if (!user) {
        router.push('/login');
      } else if (agentProfile) {
        nameForm.setValue('name', agentProfile.name);
        setPhotoPreview(agentProfile.photoUrl || null);
      }
    }
  }, [user, agentProfile, isUserLoading, isRoleLoading, router, nameForm]);
  
  const handleNameUpdate = async (data: z.infer<typeof nameFormSchema>) => {
    if (!user) return;
    nameForm.clearErrors();
    const agentRef = doc(firestore, 'agents', user.uid);
    try {
        await updateDoc(agentRef, { name: data.name });
        toast({ title: 'Name Updated Successfully' });
    } catch(e: any) {
        toast({ variant: 'destructive', title: 'Error', description: e.message });
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsPhotoLoading(true);
    setPhotoPreview(null);
    const options = { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: true };

    try {
      const compressedFile = await imageCompression(file, options);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = reader.result as string;
        setPhotoPreview(dataUrl);
        if (user) {
            const agentRef = doc(firestore, 'agents', user.uid);
            await updateDoc(agentRef, { photoUrl: dataUrl });
            toast({ title: 'Profile Picture Updated' });
        }
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error compressing image' });
    } finally {
        setIsPhotoLoading(false);
    }
  };
  
  const handleThemeChange = async (theme: 'light' | 'dark') => {
      if (!user) return;
      const agentRef = doc(firestore, 'agents', user.uid);
      try {
          await updateDoc(agentRef, { theme });
          // The ThemeApplier component will automatically pick up the change from useAuthRole
          toast({ title: `Theme set to ${theme}` });
      } catch (e: any) {
          toast({ variant: 'destructive', title: 'Error', description: e.message });
      }
  }

  const handlePasswordUpdate = async (data: z.infer<typeof passwordFormSchema>) => {
    if (!user || !user.email) return;
    passwordForm.clearErrors();

    try {
        const credential = EmailAuthProvider.credential(user.email, data.currentPassword);
        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, data.newPassword);
        toast({ title: 'Password Updated Successfully' });
        passwordForm.reset();
    } catch (e: any) {
        toast({ variant: 'destructive', title: 'Error', description: e.message });
    }
  };

  if (isUserLoading || isRoleLoading) {
    return <div className="flex items-center justify-center h-screen">Loading Profile...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <User className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold">Profile Settings</h1>
          <p className="text-muted-foreground">Manage your account details and preferences.</p>
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {/* Profile Info Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your Information</CardTitle>
            <CardDescription>Update your name and profile picture.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="h-24 w-24">
                  {photoPreview ? <AvatarImage src={photoPreview} /> : <AvatarFallback><User className="h-8 w-8" /></AvatarFallback>}
                </Avatar>
                {isPhotoLoading && <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full"><Loader2 className="animate-spin text-white" /></div>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="photo-upload">Change Profile Picture</Label>
                <Input id="photo-upload" type="file" accept="image/*" onChange={handlePhotoChange} disabled={isPhotoLoading} />
              </div>
            </div>

            <form onSubmit={nameForm.handleSubmit(handleNameUpdate)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={agentProfile?.email || ''} readOnly disabled />
              </div>
               <div>
                <Label htmlFor="name">Full Name</Label>
                <div className="flex gap-2">
                    <Input id="name" {...nameForm.register('name')} />
                    <Button type="submit" disabled={nameForm.formState.isSubmitting}>
                        {nameForm.formState.isSubmitting ? <Loader2 className="animate-spin" /> : 'Save'}
                    </Button>
                </div>
                {nameForm.formState.errors.name && <p className="text-sm text-destructive mt-1">{nameForm.formState.errors.name.message}</p>}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Theme Card */}
        <Card>
          <CardHeader>
             <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose how the app looks.</CardDescription>
          </CardHeader>
          <CardContent>
             <RadioGroup defaultValue={agentProfile?.theme || 'light'} onValueChange={(v) => handleThemeChange(v as 'light' | 'dark')} className="grid grid-cols-2 gap-4">
                <div>
                    <RadioGroupItem value="light" id="light" className="peer sr-only" />
                    <Label htmlFor="light" className={cn("flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground", {"border-primary": agentProfile?.theme === 'light' || !agentProfile?.theme})}>
                        Light
                    </Label>
                </div>
                 <div>
                    <RadioGroupItem value="dark" id="dark" className="peer sr-only" />
                    <Label htmlFor="dark" className={cn("flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground", {"border-primary": agentProfile?.theme === 'dark'})}>
                        Dark
                    </Label>
                </div>
             </RadioGroup>
          </CardContent>
        </Card>
        
        {/* Security Card */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Security</CardTitle>
            <CardDescription>Change your password.</CardDescription>
          </CardHeader>
          <CardContent>
             <form onSubmit={passwordForm.handleSubmit(handlePasswordUpdate)} className="space-y-4 max-w-sm">
                <div>
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <Input id="currentPassword" type="password" {...passwordForm.register('currentPassword')} />
                  {passwordForm.formState.errors.currentPassword && <p className="text-sm text-destructive mt-1">{passwordForm.formState.errors.currentPassword.message}</p>}
                </div>
                <div>
                  <Label htmlFor="newPassword">New Password</Label>
                  <Input id="newPassword" type="password" {...passwordForm.register('newPassword')} />
                  {passwordForm.formState.errors.newPassword && <p className="text-sm text-destructive mt-1">{passwordForm.formState.errors.newPassword.message}</p>}
                </div>
                 <div>
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <Input id="confirmPassword" type="password" {...passwordForm.register('confirmPassword')} />
                  {passwordForm.formState.errors.confirmPassword && <p className="text-sm text-destructive mt-1">{passwordForm.formState.errors.confirmPassword.message}</p>}
                </div>
                <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
                   {passwordForm.formState.isSubmitting ? <Loader2 className="animate-spin mr-2" /> : <Lock className="mr-2"/>}
                    Update Password
                </Button>
             </form>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
