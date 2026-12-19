import type { Metadata } from "next";
import { SiteFooter, SiteNav } from "@/components/chrome";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <div className="empty notfound">
            <p className="notfound-code" aria-hidden="true">404</p>
            <h1>We couldn&apos;t find that page</h1>
            <p>The link may be old or mistyped. Every camp we have listed keeps its page, so try the list of upcoming camps.</p>
            <p><a className="btn primary" href="/">See all upcoming camps</a></p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
