import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { SiteFooter, SiteNav } from "@/components/chrome";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function SignInPage() {
  return (
    <>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap auth-wrap">
          <p className="auth-intro">Sign in to claim your organiser page and keep your camps up to date.</p>
          <SignIn />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
