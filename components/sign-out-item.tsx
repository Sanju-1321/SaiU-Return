'use client';

import { useTransition } from 'react';
import { LogOut } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { signOutAction } from '@/app/actions/auth';

/**
 * A <form> wrapped around a Radix menu item never submits: the menu unmounts
 * its content on select, so the button disappears before the browser fires the
 * submit event. Call the server action from the item itself instead.
 */
export function SignOutItem() {
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenuItem
      disabled={pending}
      onSelect={(event) => {
        event.preventDefault();
        startTransition(async () => {
          await signOutAction();
        });
      }}
    >
      <LogOut className="size-4" /> {pending ? 'Signing out…' : 'Sign out'}
    </DropdownMenuItem>
  );
}
