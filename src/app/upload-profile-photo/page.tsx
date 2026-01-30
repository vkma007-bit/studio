'use client';

import { useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useRouter } from 'next/navigation';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import imageCompression from 'browser-image-compression';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';

export default function UploadProfilePhotoPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const { user, agentProfile, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (!isUserLoading && !isRoleLoading) {
      if (!user) {
        router.push('/login');
      } else if (agentProfile?.requiresPasswordChange) {
        // If they still need to change password, send them to the full setup
        router.push('/setup-account');
      } else if (agentProfile?.photoUrl) {
        // If they already have a photo, send them away
        router.push('/dashboard');
      }
    }
  }, [isUserLoading, isRoleLoading, user, agentProfile, router]);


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
      });
      toast({ title: 'Profile picture updated!' });
      router.push('/dashboard');
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error saving profile', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleSkip = () => {
    sessionStorage.setItem('hasSkippedPhotoUpload', 'true');
    router.push('/dashboard');
  }

  if (isUserLoading || isRoleLoading || (agentProfile && (agentProfile.photoUrl || agentProfile.requiresPasswordChange))) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  if (!user) {
      return null;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Upload a Profile Picture</CardTitle>
          <CardDescription>
            Help your team recognize you. You can do this later from your profile if you skip now.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="photo">Profile Photo</Label>
                <Input id="photo" type="file" accept="image/*" onChange={handlePhotoChange} disabled={isCompressing}/>
                {isCompressing && <p className="text-sm text-muted-foreground">Compressing image...</p>}
              </div>
              {photoPreview && (
                <div className="flex justify-center">
                  <Image src={photoPreview} alt="Profile preview" width={128} height={128} className="rounded-full h-32 w-32 object-cover"/>
                </div>
              )}
              <Button onClick={handleProfileSubmit} className="w-full" disabled={isLoading || isCompressing || !photoPreview}>
                 {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isLoading ? 'Saving...' : 'Save and Continue'}
              </Button>
              <Button variant="link" className="w-full" onClick={handleSkip}>Skip for now</Button>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
