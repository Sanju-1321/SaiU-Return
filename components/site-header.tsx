import Link from 'next/link';
import { LayoutDashboard, LogOut, PackageSearch, ShieldCheck, Ticket, UserRound } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ROLE_LABEL } from '@/lib/copy';
import { signOutAction } from '@/app/actions/auth';
import type { SessionUser } from '@/lib/auth';

export function SiteHeader({ user }: { user: SessionUser | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-[0_8px_18px_-10px_rgba(109,40,217,0.9)]">
            <PackageSearch className="size-5" />
          </span>
          <span className="font-[family-name:var(--font-display)] text-[17px] font-extrabold tracking-tight text-ink">
            SaiU <span className="gradient-text">Return</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <Link
            href="/browse"
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-primary-wash hover:text-primary-strong sm:block"
          >
            Browse
          </Link>
          <Link
            href="/report/lost"
            className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-primary-wash hover:text-primary-strong md:block"
          >
            I lost something
          </Link>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 shadow-sm transition-colors hover:border-line-strong">
                  <Avatar name={user.name} email={user.email} />
                  <span className="hidden max-w-[9rem] truncate text-sm font-semibold text-ink sm:block">
                    {user.name || user.email.split('@')[0]}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  {user.email}
                  <div className="mt-1">
                    <Badge variant={user.role === 'admin' ? 'accent' : user.role === 'staff' ? 'default' : 'muted'}>
                      {ROLE_LABEL[user.role]}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/claims">
                    <Ticket className="size-4" /> My claims
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/report/found">
                    <PackageSearch className="size-4" /> Hand in an item
                  </Link>
                </DropdownMenuItem>
                {(user.role === 'staff' || user.role === 'admin') && (
                  <DropdownMenuItem asChild>
                    <Link href="/staff">
                      <LayoutDashboard className="size-4" /> Desk queue
                    </Link>
                  </DropdownMenuItem>
                )}
                {user.role === 'admin' && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin">
                      <ShieldCheck className="size-4" /> Admin console
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/claims">
                    <UserRound className="size-4" /> My account
                  </Link>
                </DropdownMenuItem>
                <form action={signOutAction}>
                  <DropdownMenuItem asChild>
                    <button type="submit" className="w-full">
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </DropdownMenuItem>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm" className="h-10 px-4">
              <Link href="/auth/signin">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
