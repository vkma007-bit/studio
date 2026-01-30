'use client';

import { useState, useEffect } from 'react';
import { useAuth, useFirestore } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { updatePassword } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from 'react-hook-form';
import imageCompression from 'browser-image-compression';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';

export default function SetupAccountPage() {
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const { user, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const passwordForm = useForm({
    defaultValues: { password: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (!isUserLoading && !isRoleLoading && agentProfile && !agentProfile.requiresPasswordChange) {
      router.push('/dashboard');
    }
  }, [isUserLoading, isRoleLoading, agentProfile, router]);

  const handlePasswordSubmit = async (data: { password: any; confirmPassword: any; }) => {
    if (data.password !== data.confirmPassword) {
      toast({ variant: 'destructive', title: 'Passwords do not match' });
      return;
    }
    if (data.password.length < 6) {
      toast({ variant: 'destructive', title: 'Password too short', description: 'Password must be at least 6 characters.' });
      return;
    }
    setIsLoading(true);
    try {
      if (!auth.currentUser) throw new Error('Not authenticated.');
      await updatePassword(auth.currentUser, data.password);
      toast({ title: 'Password Updated Successfully' });
      setStep(2);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error updating password', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);
    setPhotoPreview(null);
    const options = {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 800,
      useWebWorker: true,
    };

    try {
      const compressedFile = await imageCompression(file, options);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
        setIsCompressing(false);
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error compressing image' });
      setIsCompressing(false);
    }
  };

  const handleProfileSubmit = async () => {
    if (!photoPreview) {
      toast({ variant: 'destructive', title: 'Please select a photo' });
      return;
    }
    setIsLoading(true);
    try {
      if (!user) throw new Error('User not found.');
      const agentRef = doc(firestore, 'agents', user.uid);
      await updateDoc(agentRef, {
        photoUrl: photoPreview,
        requiresPasswordChange: false,
      });
      toast({ title: 'Profile setup complete!' });
      router.push('/dashboard');
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error saving profile', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  if (isUserLoading || isRoleLoading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  if (!user) {
      router.push('/login');
      return null;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Account Setup</CardTitle>
          <CardDescription>
            {step === 1 ? 'Please set a new password for your account.' : 'Please upload a profile picture.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 1 && (
            <form onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="password">New Password</Label>
                <Input id="password" type="password" {...passwordForm.register('password')} required />
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input id="confirmPassword" type="password" {...passwordForm.register('confirmPassword')} required />
              </div>
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Saving...' : 'Set Password'}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="photo">Profile Photo</Label>
                <Input id="photo" type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} disabled={isCompressing}/>
                {isCompressing && <p className="text-sm text-muted-foreground">Compressing image...</p>}
              </div>
              {photoPreview && (
                <div className="flex justify-center">
                  <Image src={photoPreview} alt="Profile preview" width={128} height={128} className="rounded-full h-32 w-32 object-cover"/>
                </div>
              )}
              <Button onClick={handleProfileSubmit} className="w-full" disabled={isLoading || isCompressing || !photoPreview}>
                 {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isLoading ? 'Finishing Setup...' : 'Save Profile & Continue'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
