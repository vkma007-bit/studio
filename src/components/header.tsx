'use client';

import Link from 'next/link';
import { ChevronDown, Star, Users, Home, LogOut, LogIn, LayoutDashboard, Database, UploadCloud, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useAuth, useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Agent } from '@/lib/types';
import { collection } from 'firebase/firestore';


export function Header() {
  const { user, isUserLoading, role } = useAuthRole();
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  
  const agentsQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return collection(firestore, 'agents');
  }, [firestore, user]);

  const { data: agents } = useCollection<Agent>(agentsQuery);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        <div className="mr-4 flex items-center">
          <Link href="/" className="mr-6 flex items-center space-x-2">
            <Star className="h-6 w-6 text-accent" fill="currentColor" />
            <span className="font-bold font-headline sm:inline-block">VoteLink</span>
          </Link>
          <nav className="hidden items-center space-x-6 text-sm font-medium md:flex">
            {role === 'admin' && (
              <>
                <Link
                  href="/"
                  className="transition-colors hover:text-foreground/80 text-foreground"
                >
                  Admin Dashboard
                </Link>
                <Link
                  href="/directory"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Voter Directory
                </Link>
                 <Link
                  href="/my-voters"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  My Voters
                </Link>
                <Link
                  href="/admin/users"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  User Management
                </Link>
                <Link
                  href="/admin/bulk-assign"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Bulk Assign
                </Link>
                <Link
                  href="/admin/bulk-upload"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Bulk Upload
                </Link>
                <Link
                  href="/admin/seed"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Seed Data
                </Link>
              </>
            )}
            {(role === 'agent' || role === 'manager') && (
              <>
                <Link
                  href="/my-voters"
                  className="transition-colors hover:text-foreground/80 text-foreground"
                >
                  My Dashboard
                </Link>
                <Link
                  href="/directory"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Voter Directory
                </Link>
              </>
            )}
            {role === 'admin' && agents && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-1 text-foreground/60 px-2"
                >
                  Agents
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {agents.map((agent) => (
                  <DropdownMenuItem key={agent.id} asChild>
                    <Link href={`/agents/${agent.id}`}>
                      <Users className="mr-2 h-4 w-4" />
                      <span>{agent.name}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            )}
          </nav>
        </div>
        <div className="flex flex-1 items-center justify-end gap-2">
          {!isUserLoading && (
            user ? (
              <Button onClick={handleLogout} variant="ghost" size="sm">
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            ) : (
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">
                  <LogIn className="mr-2 h-4 w-4" />
                  Login
                </Link>
              </Button>
            )
          )}
          <div className='md:hidden'>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <svg
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                >
                  <path
                    d="M3 5H11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  ></path>
                  <path
                    d="M3 12H16"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  ></path>
                  <path
                    d="M3 19H21"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  ></path>
                </svg>
                <span className="sr-only">Toggle Menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
               {role === 'admin' && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/">
                      <LayoutDashboard className="mr-2 h-4 w-4" />
                      Admin Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/directory">
                      <Users className="mr-2 h-4 w-4" />
                      Voter Directory
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/my-voters">
                      <Users className="mr-2 h-4 w-4" />
                      My Voters
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/users">
                      <Users className="mr-2 h-4 w-4" />
                      User Management
                    </Link>
                  </DropdownMenuItem>
                   <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-assign">
                      <UserPlus className="mr-2 h-4 w-4" />
                      Bulk Assign
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-upload">
                      <UploadCloud className="mr-2 h-4 w-4" />
                      Bulk Upload
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/seed">
                      <Database className="mr-2 h-4 w-4" />
                      Seed Data
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
               )}
               {(role === 'agent' || role === 'manager') && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/my-voters">
                      <LayoutDashboard className="mr-2 h-4 w-4" />
                      My Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/directory">
                      <Users className="mr-2 h-4 w-4" />
                      Voter Directory
                    </Link>
                  </DropdownMenuItem>
                </>
               )}
              {role === 'admin' && agents && agents.map((agent) => (
                <DropdownMenuItem key={agent.id} asChild>
                  <Link href={`/agents/${agent.id}`}>
                    <Users className="mr-2 h-4 w-4" />
                    <span>{agent.name}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
