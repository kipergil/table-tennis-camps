"use client";

import { UserButton, useUser } from "@clerk/nextjs";

const ListIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
);

/**
 * Sign in link, or the account menu once signed in. A client component, so pages stay static:
 * the signed-in state comes from Clerk in the browser, not from the server.
 */
export function UserMenu() {
  const { isLoaded, isSignedIn } = useUser();
  if (!isLoaded) return <span className="user-slot" aria-hidden="true" />;
  if (!isSignedIn) {
    return <a className="topbar-signin" href="/sign-in">Sign in</a>;
  }
  return (
    <span className="user-slot">
      <UserButton>
        <UserButton.MenuItems>
          <UserButton.Link label="My listings" href="/my-listings" labelIcon={<ListIcon />} />
        </UserButton.MenuItems>
      </UserButton>
    </span>
  );
}
