'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth, useFirestore } from '@/firebase';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { Agent } from '@/lib/types';
import { useAppSettings } from '@/hooks/use-app-settings';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const { settings, isLoadingSettings } = useAppSettings();

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      if (user) {
        const agentRef = doc(firestore, 'agents', user.uid);
        const agentSnap = await getDoc(agentRef);

        if (!agentSnap.exists()) {
          await signOut(auth);
          toast({
            variant: 'destructive',
            title: 'Login Error',
            description: 'User profile not found. Please contact an administrator to set up your account.',
          });
          setIsLoading(false);
          return;
        }

        const agentData = agentSnap.data() as Agent;

        if (agentData.deactivated) {
          await signOut(auth);
          toast({
            variant: 'destructive',
            title: 'Account Deactivated',
            description: 'Your account is deactivated. Please contact an administrator.',
          });
          setIsLoading(false);
          return;
        }

        // Determine user role to apply device lock conditionally
        const superAdminRef = doc(firestore, 'roles_superadmin', user.uid);
        const adminRef = doc(firestore, 'roles_admin', user.uid);
        const [superAdminSnap, adminSnapRole] = await Promise.all([
          getDoc(superAdminRef),
          getDoc(adminRef)
        ]);

        const isPrivilegedUser = superAdminSnap.exists() || adminSnapRole.exists();


        // Device Lock Logic - ONLY for agents
        if (settings.isDeviceLockEnabled && !isPrivilegedUser) {
            const localDeviceId = localStorage.getItem('deviceId');
            if (agentData.deviceLockActive && agentData.deviceId) {
              if (agentData.deviceId !== localDeviceId) {
                await signOut(auth);
                toast({
                  variant: 'destructive',
                  title: 'Device Lock Active',
                  description: 'This account is locked to another device. Please contact your manager or an admin to unlock it.',
                });
                setIsLoading(false);
                return;
              }
            } else {
              // First login on a device or account was unlocked.
              const newDeviceId = Date.now().toString(36) + Math.random().toString(36).substring(2);
              localStorage.setItem('deviceId', newDeviceId);
              await updateDoc(agentRef, {
                deviceId: newDeviceId,
                deviceLockActive: true,
              });
            }
        }
        
        // Redirect Logic
        if (agentData.requiresPasswordChange) {
          router.push('/setup-account');
        } else if (!agentData.photoUrl) {
          router.push('/upload-profile-photo');
        } else {
          toast({ title: 'Success', description: 'Logged in successfully!' });
          router.push('/');
        }
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Login Error',
        description: error.message || "An unexpected error occurred during login.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Login</CardTitle>
          <CardDescription>
            Enter your email below to login to your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignIn} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading || isLoadingSettings}>
              {isLoading ? 'Verifying...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            <Link
              href="/forgot-password"
              className="underline"
            >
              Forgot your password?
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
