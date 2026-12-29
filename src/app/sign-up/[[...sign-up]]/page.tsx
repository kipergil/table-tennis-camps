import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { SiteFooter, SiteNav } from "@/components/chrome";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

export default function SignUpPage() {
  return (
    <>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap auth-wrap">
          <p className="auth-intro">Create a free account to claim your organiser page and keep your camps up to date.</p>
          <SignUp />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
