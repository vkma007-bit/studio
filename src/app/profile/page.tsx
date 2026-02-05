'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useFirestore } from '@/firebase';
import { useTheme } from '@/components/theme-provider';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import imageCompression from 'browser-image-compression';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2, Palette, Save } from 'lucide-react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';

type ProfileFormValues = {
  name: string;
};

export default function ProfilePage() {
  const { user, agentProfile, role, isUserLoading, isRoleLoading } = useAuthRole();
  const firestore = useFirestore();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { isDirty, errors } } = useForm<ProfileFormValues>();

  useEffect(() => {
    if (isUserLoading || isRoleLoading) return;
    if (!user) {
      router.push('/login');
    }
    if (agentProfile) {
      reset({ name: agentProfile.name });
      setPhotoPreview(agentProfile.photoUrl || null);
    }
  }, [user, agentProfile, isUserLoading, isRoleLoading, reset, router]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);
    const options = { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: true };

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

  const onSubmit = async (data: ProfileFormValues) => {
    if (!user) return;
    setIsLoading(true);

    const updateData: { name?: string; photoUrl?: string } = {};

    if (isDirty) {
      updateData.name = data.name;
    }

    if (photoPreview !== agentProfile?.photoUrl) {
      updateData.photoUrl = photoPreview || '';
    }

    try {
      if (Object.keys(updateData).length > 0) {
        const agentRef = doc(firestore, 'agents', user.uid);
        await updateDoc(agentRef, updateData);
      }
      toast({ title: 'Profile Updated', description: 'Your changes have been saved.' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Update Failed', description: error.message });
    } finally {
      setIsLoading(false);
    }
  };
  
  if (isUserLoading || isRoleLoading || !agentProfile) {
      return <div className="flex items-center justify-center h-screen">Loading profile...</div>;
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-8">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="flex justify-between items-start mb-8 gap-4 flex-wrap">
            <h1 className="text-3xl md:text-4xl font-headline font-bold text-foreground">
            My Profile
            </h1>
            <Button type="submit" disabled={isLoading || isCompressing}>
            {isLoading ? <Loader2 className="mr-2 animate-spin" /> : <Save className="mr-2" />}
            Save Changes
            </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-1 space-y-8">
                 <Card>
                    <CardHeader>
                        <CardTitle>Your Photo</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center gap-4">
                         <Avatar className="h-32 w-32 border-4 border-primary/20">
                            <AvatarImage src={photoPreview || undefined} alt={agentProfile.name} />
                            <AvatarFallback className="text-4xl">{agentProfile.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <Input id="photo" type="file" accept="image/*" onChange={handlePhotoChange} disabled={isCompressing} className="text-xs"/>
                        {isCompressing && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="animate-spin" /> Compressing...</p>}
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                                <Palette className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                                <CardTitle>Theme</CardTitle>
                                <CardDescription>Select your interface theme.</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <RadioGroup defaultValue={theme} onValueChange={(value: Theme) => setTheme(value)} className="grid grid-cols-3 gap-2">
                           <div>
                                <RadioGroupItem value="light" id="light" className="peer sr-only" />
                                <Label htmlFor="light" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                                    Light
                                </Label>
                            </div>
                             <div>
                                <RadioGroupItem value="dark" id="dark" className="peer sr-only" />
                                <Label htmlFor="dark" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                                    Dark
                                </Label>
                            </div>
                             <div>
                                <RadioGroupItem value="system" id="system" className="peer sr-only" />
                                <Label htmlFor="system" className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary">
                                    System
                                </Label>
                            </div>
                        </RadioGroup>
                    </CardContent>
                </Card>
            </div>
            <div className="md:col-span-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Your Details</CardTitle>
                        <CardDescription>Update your personal information here.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="name">Full Name</Label>
                            <Input id="name" {...register("name", { required: "Name is required" })} />
                             {errors.name && <p className="text-sm text-destructive mt-1">{errors.name.message}</p>}
                        </div>
                         <div className="space-y-2">
                            <Label>Email</Label>
                            <Input value={agentProfile.email} disabled />
                        </div>
                        <div className="space-y-2">
                            <Label>Role</Label>
                            <div>
                                <Badge variant="secondary" className="text-base capitalize">{role?.replace('_', ' ')}</Badge>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
      </form>
    </div>
  );
}

type Theme = 'light' | 'dark' | 'system';
