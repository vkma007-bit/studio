'use client';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { useAuthRole } from '@/hooks/use-auth-role';
import { doc, setDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link2 } from 'lucide-react';

const formSchema = z.object({
  youtubeUrl: z.string().url({ message: "Please enter a valid URL." }).or(z.literal('')).optional(),
  instagramUrl: z.string().url({ message: "Please enter a valid URL." }).or(z.literal('')).optional(),
  facebookUrl: z.string().url({ message: "Please enter a valid URL." }).or(z.literal('')).optional(),
});

type SettingsFormValues = z.infer<typeof formSchema>;

export default function SiteSettingsPage() {
    const { role, agentProfile, isRoleLoading } = useAuthRole();
    const router = useRouter();
    const firestore = useFirestore();
    const { toast } = useToast();

    const [isSubmitting, setIsSubmitting] = useState(false);
    
    const settingsRef = useMemoFirebase(() => firestore ? doc(firestore, 'settings', 'features') : null, [firestore]);
    const { data: settings, isLoading: settingsLoading } = useDoc<SettingsFormValues>(settingsRef);

    const form = useForm<SettingsFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            youtubeUrl: '',
            instagramUrl: '',
            facebookUrl: '',
        }
    });

    useEffect(() => {
        if (settings) {
            form.reset({
                youtubeUrl: settings.youtubeUrl || '',
                instagramUrl: settings.instagramUrl || '',
                facebookUrl: settings.facebookUrl || '',
            });
        }
    }, [settings, form]);
    
    const allowedRoles = ['admin', 'superadmin'];
    useEffect(() => {
        if (isRoleLoading) return;
        if (agentProfile?.requiresPasswordChange) {
            router.push('/setup-account');
        } else if (!role || !allowedRoles.includes(role)) {
            router.push('/my-voters');
        }
    }, [role, agentProfile, isRoleLoading, router]);

    const onSubmit = async (data: SettingsFormValues) => {
        if (!firestore) return;
        if (!settingsRef) return;
        setIsSubmitting(true);
        try {
            await setDoc(settingsRef, data, { merge: true });
            toast({ title: 'Settings Saved', description: 'Your site settings have been updated.' });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Error', description: error.message });
        } finally {
            setIsSubmitting(false);
        }
    };
    
    if (isRoleLoading || settingsLoading || agentProfile?.requiresPasswordChange) {
      return <div className="flex items-center justify-center h-screen">Loading...</div>;
    }

    return (
        <div className="container mx-auto p-4 md:p-8">
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10"><Link2 className="h-6 w-6 text-primary" /></div>
                <div>
                  <CardTitle>Website Settings</CardTitle>
                  <CardDescription>Manage links and other settings for the public campaign website.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div>
                  <Label htmlFor="youtubeUrl">YouTube URL</Label>
                  <Input id="youtubeUrl" {...form.register('youtubeUrl')} placeholder="https://youtube.com/your-channel" />
                  {form.formState.errors.youtubeUrl && <p className="text-destructive text-xs mt-1">{form.formState.errors.youtubeUrl.message}</p>}
                </div>
                <div>
                  <Label htmlFor="instagramUrl">Instagram URL</Label>
                  <Input id="instagramUrl" {...form.register('instagramUrl')} placeholder="https://instagram.com/your-profile" />
                  {form.formState.errors.instagramUrl && <p className="text-destructive text-xs mt-1">{form.formState.errors.instagramUrl.message}</p>}
                </div>
                <div>
                  <Label htmlFor="facebookUrl">Facebook URL</Label>
                  <Input id="facebookUrl" {...form.register('facebookUrl')} placeholder="https://facebook.com/your-page" />
                  {form.formState.errors.facebookUrl && <p className="text-destructive text-xs mt-1">{form.formState.errors.facebookUrl.message}</p>}
                </div>
                <Button type="submit" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? 'Saving...' : 'Save Settings'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
    );
}
