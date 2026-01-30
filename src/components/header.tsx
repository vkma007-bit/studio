'use client';

import Link from 'next/link';
import { Star, Users, LogOut, LogIn, LayoutDashboard, UploadCloud, UserPlus, UserCog, FileDiff, Trash2, PhoneOff, Phone, BarChart, FileSpreadsheet, MessageSquare, GalleryVertical, Link2, Menu, Database, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { useAuthRole } from '@/hooks/use-auth-role';
import { useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';

function DesktopNav() {
  const { role } = useAuthRole();
  const showAdminNav = role === 'admin' || role === 'superadmin';

  return (
    <nav className="hidden items-center space-x-1 text-sm font-medium md:flex">
      {showAdminNav ? (
        <>
          <Button variant="ghost" size="sm" asChild>
             <Link href="/admin">Admin</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/directory">Voter Directory</Link>
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                Data Tools
                <ChevronDown className="ml-1 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
               <DropdownMenuItem asChild>
                <Link href="/admin/unassigned-voters"><PhoneOff className="mr-2" />Unassigned Voters</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/admin/bulk-assign"><UserPlus className="mr-2" />Bulk Assign</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/admin/bulk-phone-upload"><Phone className="mr-2" />Phone Upload</Link>
              </DropdownMenuItem>
              {role === 'superadmin' ? (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-upload"><UploadCloud className="mr-2" />Bulk Upload</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-delete"><Trash2 className="mr-2" />Bulk Delete</Link>
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                Reports
                <ChevronDown className="ml-1 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem asChild>
                <Link href="/admin/analytics"><BarChart className="mr-2" />Analytics</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/admin/reports"><FileSpreadsheet className="mr-2" />Export Reports</Link>
              </DropdownMenuItem>
              {role === 'superadmin' ? (
                 <DropdownMenuItem asChild>
                  <Link href="/admin/duplicate-voters"><FileDiff className="mr-2 h-4 w-4" />Duplicate Voters</Link>
                </DropdownMenuItem>
              ): null}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                Site
                <ChevronDown className="ml-1 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
               <DropdownMenuItem asChild>
                  <Link href="/admin/users"><UserCog className="mr-2" />User Management</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/admin/site-settings"><Link2 className="mr-2" />Site Settings</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/admin/gallery"><GalleryVertical className="mr-2" />Gallery</Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : null}
    </nav>
  );
}

function MobileNav() {
  const { role } = useAuthRole();
  const showAdminNav = role === 'admin' || role === 'superadmin';
  const showManagerNav = role === 'manager';
  const showAgentNav = role === 'agent';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden">
          <Menu className="h-5 w-5" />
          <span className="sr-only">Toggle Menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href="/dashboard"><LayoutDashboard className="mr-2" />Dashboard</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile"><UserCog className="mr-2" />Profile Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />

        {showAdminNav ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/admin"><LayoutDashboard className="mr-2" />Admin Dashboard</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/directory"><Users className="mr-2" />Voter Directory</Link>
            </DropdownMenuItem>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger><Database className="mr-2" />Data Tools</DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-assign"><UserPlus className="mr-2" />Bulk Assign</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/unassigned-voters"><PhoneOff className="mr-2" />Unassigned</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/bulk-phone-upload"><Phone className="mr-2" />Phone Upload</Link>
                  </DropdownMenuItem>
                  {role === 'superadmin' ? (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/admin/bulk-upload"><UploadCloud className="mr-2" />Bulk Upload</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/admin/bulk-delete"><Trash2 className="mr-2" />Bulk Delete</Link>
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger><BarChart className="mr-2" />Reports</DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/analytics"><BarChart className="mr-2" />Analytics</Link>
                  </DropdownMenuItem>
                   <DropdownMenuItem asChild>
                    <Link href="/admin/reports"><FileSpreadsheet className="mr-2" />Export Reports</Link>
                  </DropdownMenuItem>
                  {role === 'superadmin' ? (
                    <DropdownMenuItem asChild>
                      <Link href="/admin/duplicate-voters"><FileDiff className="mr-2" />Duplicate Voters</Link>
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>

            <DropdownMenuSub>
              <DropdownMenuSubTrigger><UserCog className="mr-2" />Site</DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent>
                   <DropdownMenuItem asChild>
                    <Link href="/admin/users"><UserCog className="mr-2" />User Management</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/site-settings"><Link2 className="mr-2" />Site Settings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/gallery"><GalleryVertical className="mr-2" />Gallery</Link>
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>

            <DropdownMenuSeparator />
          </>
        ) : null}
        
        {showManagerNav ? (
          <>
             <DropdownMenuItem asChild>
              <Link href="/manager"><LayoutDashboard className="mr-2" />Manager Dashboard</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/directory"><Users className="mr-2" />Voter Directory</Link>
            </DropdownMenuItem>
             <DropdownMenuSeparator />
          </>
        ): null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


export function Header() {
  const { user, isUserLoading } = useAuthRole();
  const auth = useAuth();
  const router = useRouter();
  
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
            <span className="font-bold font-headline sm:inline-block">KLN campaign</span>
          </Link>
          <DesktopNav />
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
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
