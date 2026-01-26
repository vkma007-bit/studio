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

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const auth = useAuth();
  const firestore = useFirestore();

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const deviceIdKey = 'kln-campaign-deviceId';
    let localDeviceId = localStorage.getItem(deviceIdKey);
    if (!localDeviceId) {
        localDeviceId = crypto.randomUUID();
        localStorage.setItem(deviceIdKey, localDeviceId);
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      if (user) {
        // Check if the user is an admin
        const adminRoleDoc = doc(firestore, 'roles_admin', user.uid);
        const adminSnap = await getDoc(adminRoleDoc);

        if (adminSnap.exists()) {
            // User is an admin, bypass device binding
            toast({ title: 'Success', description: 'Admin logged in successfully!' });
            router.push('/');
            setIsLoading(false);
            return;
        }
        
        // Proceed with device binding logic for non-admin users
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

        const agentData = agentSnap.data();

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

        if (agentData.locked) {
            await signOut(auth);
            toast({
              variant: 'destructive',
              title: 'Account Locked',
              description: 'Your account is locked. Please contact an administrator.',
            });
            setIsLoading(false);
            return;
        }

        const firestoreDeviceId = agentData.deviceId;

        if (firestoreDeviceId) {
          // Account is already bound. Check if this is the correct device.
          if (firestoreDeviceId === localDeviceId) {
            // Correct device. Login succeeds.
            toast({ title: 'Success', description: 'Logged in successfully!' });
            router.push('/');
          } else {
            // Wrong device. Lock account and notify admin.
            await updateDoc(agentRef, { 
                locked: true,
                lastDeniedDeviceId: localDeviceId
            });
            await signOut(auth);
            toast({
              variant: 'destructive',
              title: 'Account Locked',
              description: 'This account has been locked due to a login attempt from an unrecognized device. Please contact your administrator.',
            });
          }
        } else {
          // Account is not bound. Bind it to this device.
          await updateDoc(agentRef, { deviceId: localDeviceId });
          toast({ title: 'Success', description: 'Device successfully bound to your account.' });
          router.push('/');
        }
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Login Error',
        description: error.message,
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
            Enter your email below to login to your account. Your device will be registered upon first login.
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
              <div className="flex items-center">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="ml-auto inline-block text-sm underline"
                >
                  Forgot your password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Verifying...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
