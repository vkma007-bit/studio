'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth, useFirestore } from '@/firebase';
import { User, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { Agent } from '@/lib/types';
import { useAppSettings } from '@/hooks/use-app-settings';
import { useAuthRole } from '@/hooks/use-auth-role';

/**
 * Handles the device lock logic for a user upon successful login.
 */
async function handleDeviceLock(
    firestore: ReturnType<typeof useFirestore>,
    user: User,
    agentData: Agent
): Promise<boolean> {
    const agentRef = doc(firestore, 'agents', user.uid);
    const localDeviceId = localStorage.getItem('deviceId');

    if (agentData.deviceLockActive && agentData.deviceId) {
        if (agentData.deviceId !== localDeviceId) {
            return false;
        }
    } else {
        const newDeviceId = Date.now().toString(36) + Math.random().toString(36).substring(2);
        localStorage.setItem('deviceId', newDeviceId);
        await updateDoc(agentRef, {
            deviceId: newDeviceId,
            deviceLockActive: true,
        });
    }
    return true;
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();
  const { settings, isLoadingSettings } = useAppSettings();
  
  // Use the auth role hook to detect if we're already logged in
  const { user: authUser, role, isUserLoading: isAuthLoading, isRoleLoading, agentProfile: existingProfile } = useAuthRole();

  // Effect to auto-redirect if already logged in
  useEffect(() => {
    if (isAuthLoading || isRoleLoading || isLoading) return;
    
    if (authUser && existingProfile) {
      if (existingProfile.deactivated) return;
      
      if (existingProfile.requiresPasswordChange) {
        router.push('/setup-account');
      } else if (!existingProfile.photoUrl) {
        router.push('/upload-profile-photo');
      } else {
        // Direct to respective dashboard
        if (role === 'admin' || role === 'superadmin') {
          router.push('/');
        } else if (role === 'manager') {
          router.push('/manager');
        } else {
          router.push('/my-voters');
        }
      }
    }
  }, [authUser, role, isAuthLoading, isRoleLoading, existingProfile, isLoading, router]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      if (!user) {
        throw new Error("Authentication failed, user not found.");
      }

      const agentRef = doc(firestore, 'agents', user.uid);
      const agentSnap = await getDoc(agentRef);

      if (!agentSnap.exists()) {
        await signOut(auth);
        toast({
          variant: 'destructive',
          title: 'Login Error',
          description: 'User profile not found. Please contact an administrator.',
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

      // Check roles for device lock exemption
      const superAdminRef = doc(firestore, 'roles_superadmin', user.uid);
      const adminRef = doc(firestore, 'roles_admin', user.uid);
      const managerRef = doc(firestore, 'roles_manager', user.uid);

      const [superAdminSnap, adminSnap, managerSnap] = await Promise.all([
        getDoc(superAdminRef),
        getDoc(adminRef),
        getDoc(managerRef)
      ]);

      const isPrivilegedUser = superAdminSnap.exists() || adminSnap.exists() || managerSnap.exists();

      if (settings.isDeviceLockEnabled && !isPrivilegedUser) {
        const canProceed = await handleDeviceLock(firestore, user, agentData);
        if (!canProceed) {
          await signOut(auth);
          toast({
            variant: 'destructive',
            title: 'Device Lock Active',
            description: 'This account is locked to another device.',
          });
          setIsLoading(false);
          return;
        }
      }
      
      toast({ title: 'Success', description: 'Logged in successfully!' });
      
      // Initial redirect handled by the sign-in function, 
      // though the useEffect above will also enforce it on next render.
      if (agentData.requiresPasswordChange) {
        router.push('/setup-account');
      } else if (!agentData.photoUrl) {
        router.push('/upload-profile-photo');
      } else {
        if (superAdminSnap.exists() || adminSnap.exists()) {
          router.push('/');
        } else if (managerSnap.exists()) {
          router.push('/manager');
        } else {
          router.push('/my-voters');
        }
      }

    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Login Error',
        description: error.message || "An unexpected error occurred.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isAuthLoading && !isLoading) {
    return <div className="flex items-center justify-center h-screen">Checking session...</div>;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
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
                disabled={isLoading}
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
                disabled={isLoading}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading || isLoadingSettings}>
              {isLoading ? 'Verifying...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            <Link
              href="/forgot-password"
              className="underline text-muted-foreground hover:text-primary"
            >
              Forgot your password?
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
