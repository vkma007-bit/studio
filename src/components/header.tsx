'use client';

import Link from 'next/link';
import { Star, Users, LogOut, LogIn, LayoutDashboard, UploadCloud, UserPlus, UserCog, AlertTriangle, Trash2, PhoneOff, Phone, FileDiff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';

export function Header() {
  const { user, isUserLoading, role, agentProfile } = useAuthRole();
  const auth = useAuth();
  const router = useRouter();
  
  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
  };

  const showDirectoryForAgent = role === 'agent' && agentProfile?.canViewDirectory;
  const showAdminNav = role === 'admin' || role === 'superadmin';

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        <div className="mr-4 flex items-center">
          <Link href="/" className="mr-6 flex items-center space-x-2">
            <Star className="h-6 w-6 text-accent" fill="currentColor" />
            <span className="font-bold font-headline sm:inline-block">KLN campaign</span>
          </Link>
          <nav className="hidden items-center space-x-6 text-sm font-medium md:flex">
            {showAdminNav && (
              <>
                <Link href="/" className="transition-colors hover:text-foreground/80 text-foreground">
                  Admin Dashboard
                </Link>
                <Link href="/directory" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  Voter Directory
                </Link>
                 <Link href="/my-voters" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  My Voters
                </Link>
                <Link href="/admin/unassigned-voters" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  Unassigned Voters
                </Link>
                <Link href="/admin/users" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  User Management
                </Link>
                <Link href="/admin/bulk-assign" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  Bulk Assign
                </Link>
                <Link href="/admin/bulk-phone-upload" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  Phone Upload
                </Link>
                 <Link href="/admin/duplicate-voters" className="transition-colors hover:text-foreground/80 text-foreground/60">
                    Duplicate Voters
                </Link>
                 <Link href="/admin/cross-identifications" className="transition-colors hover:text-foreground/80 text-foreground/60">
                    Cross Identifications
                </Link>
                {role === 'superadmin' && (
                  <>
                    <Link href="/admin/bulk-upload" className="transition-colors hover:text-foreground/80 text-foreground/60">
                      Bulk Upload
                    </Link>
                    <Link href="/admin/bulk-delete" className="transition-colors hover:text-foreground/80 text-foreground/60">
                      Bulk Delete
                    </Link>
                  </>
                )}
              </>
            )}
             {role === 'manager' && (
              <>
                <Link href="/manager" className="transition-colors hover:text-foreground/80 text-foreground">
                  Manager Dashboard
                </Link>
                <Link href="/my-voters" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  My Voters
                </Link>
                <Link href="/directory" className="transition-colors hover:text-foreground/80 text-foreground/60">
                  Voter Directory
                </Link>
              </>
            )}
            {role === 'agent' && (
              <>
                <Link href="/my-voters" className="transition-colors hover:text-foreground/80 text-foreground">
                  My Dashboard
                </Link>
                {showDirectoryForAgent && (
                  <Link href="/directory" className="transition-colors hover:text-foreground/80 text-foreground/60">
                    Voter Directory
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>
        <div className="flex flex-1 items-center justify-end gap-2">
          {!isUserLoading && (
            user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                   <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                      <Avatar className="h-8 w-8">
                        {agentProfile?.photoUrl ? (
                            <AvatarImage src={agentProfile.photoUrl} alt={agentProfile.name} />
                        ) : (
                            <AvatarFallback>{agentProfile?.name?.charAt(0) || user.email?.charAt(0)}</AvatarFallback>
                        )}
                      </Avatar>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href="/profile">
                        <UserCog className="mr-2 h-4 w-4" />
                        <span>My Profile</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Logout</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
               {user && <DropdownMenuItem asChild>
                  <Link href="/profile"><UserCog className="mr-2 h-4 w-4" />My Profile</Link>
                </DropdownMenuItem>
               }
               {user && <DropdownMenuSeparator />}
               {showAdminNav && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/"><LayoutDashboard className="mr-2 h-4 w-4" />Admin Dashboard</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/directory"><Users className="mr-2 h-4 w-4" />Voter Directory</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/my-voters"><Users className="mr-2 h-4 w-4" />My Voters</Link>
                  </DropdownMenuItem>
                   <DropdownMenuItem asChild>
                    <Link href="/admin/unassigned-voters"><PhoneOff className="mr-2 h-4 w-4" />Unassigned Voters</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/users"><UserCog className="mr-2 h-4 w-4" />User Management</Link>
                  </DropdownMenuItem>
                   <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-assign"><UserPlus className="mr-2 h-4 w-4" />Bulk Assign</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-phone-upload"><Phone className="mr-2 h-4 w-4" />Phone Upload</Link>
                  </DropdownMenuItem>
                   <DropdownMenuItem asChild>
                        <Link href="/admin/duplicate-voters"><AlertTriangle className="mr-2 h-4 w-4" />Duplicate Voters</Link>
                  </DropdownMenuItem>
                   <DropdownMenuItem asChild>
                        <Link href="/admin/cross-identifications"><FileDiff className="mr-2 h-4 w-4" />Cross Identifications</Link>
                  </DropdownMenuItem>
                  {role === 'superadmin' && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/admin/bulk-upload"><UploadCloud className="mr-2 h-4 w-4" />Bulk Upload</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/admin/bulk-delete"><Trash2 className="mr-2 h-4 w-4" />Bulk Delete</Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                </>
               )}
                {role === 'manager' && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/manager"><LayoutDashboard className="mr-2 h-4 w-4" />Manager Dashboard</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/my-voters"><Users className="mr-2 h-4 w-4" />My Voters</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/directory"><Users className="mr-2 h-4 w-4" />Voter Directory</Link>
                  </DropdownMenuItem>
                   <DropdownMenuSeparator />
                </>
               )}
               {role === 'agent' && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/my-voters"><LayoutDashboard className="mr-2 h-4 w-4" />My Dashboard</Link>
                  </DropdownMenuItem>
                  {showDirectoryForAgent && (
                    <DropdownMenuItem asChild>
                      <Link href="/directory"><Users className="mr-2 h-4 w-4" />Voter Directory</Link>
                    </DropdownMenuItem>
                  )}
                   <DropdownMenuSeparator />
                </>
               )}
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
