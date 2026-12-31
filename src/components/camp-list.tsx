import { ArrowIcon, OrgIcon } from "@/components/chrome";
import { type Camp, CATEGORIES } from "@/lib/data";
import { COUNTRY_CODES } from "@/lib/flags";
import { organiserHref } from "@/lib/landing";
import { campHref, days, parseDay, placeText, priceLabel } from "@/lib/seo";

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
const fmtWd = fmt({ weekday: "short" });
const fmtMon = fmt({ month: "short" });
const fmtMonthYear = fmt({ month: "long", year: "numeric" });
const deFmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("de-DE", { ...o, timeZone: "UTC" });
const deWd = deFmt({ weekday: "short" });
const deMon = deFmt({ month: "short" });
const deMonthYear = deFmt({ month: "long", year: "numeric" });

export type Lang = "en" | "de";

/** German names of the camp types, for /de pages. */
export const CATEGORY_DE: Record<string, string> = {
  "Holiday camp": "Feriencamp", "Adult & club camp": "Erwachsene & Verein", "High-performance camp": "Leistungscamp",
  "Residential camp": "Mit Übernachtung", "Skills clinic": "Lehrgang",
};

/** "Fr. 8. Jan. bis So. 10. Jan., 3 Tage". */
function cardWhenDe(c: Pick<Camp, "start" | "end">): string {
  const s = parseDay(c.start), e = parseDay(c.end || c.start), n = days(c), y = new Date().getUTCFullYear();
  const f = (d: Date) => `${deWd.format(d)} ${d.getUTCDate()}. ${deMon.format(d)}${d.getUTCFullYear() !== y ? ` ${d.getUTCFullYear()}` : ""}`;
  return n === 1 ? f(s) : `${f(s)} bis ${f(e)}, ${n} Tage`;
}

/** Card price in German: "ab 70 €", "75 € pro Tag". */
function priceDe(label: string): string {
  return label.replace(/^From /, "ab ").replace(/ a day$/, " pro Tag");
}

export const catClass = (c: Pick<Camp, "category">) => `cat-${Math.max(0, CATEGORIES.indexOf(c.category))}`;

export function Flag({ country }: { country: string }) {
  const code = COUNTRY_CODES[country];
  return code ? <span className={`fi fi-${code} flag`} aria-hidden="true" /> : null;
}

export function OrgLink({ organiser }: { organiser: string }) {
  if (!organiser) return null;
  return (
    <p className="row-org">
      <a className="org-btn" href={organiserHref(organiser)} title={`All camps by ${organiser}`}>
        <OrgIcon /><span className="visually-hidden">Organiser: </span><span>{organiser}</span>
      </a>
    </p>
  );
}

export const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z" />
  </svg>
);

/** "Fri 8 Jan to Sun 10 Jan, 3 days" (the year only when it isn't this year). Same wording as common.js. */
export function cardWhen(c: Pick<Camp, "start" | "end">): string {
  const s = parseDay(c.start), e = parseDay(c.end || c.start), y = new Date().getUTCFullYear(), n = days(c);
  const f = (d: Date, yr: boolean) => `${fmtWd.format(d)} ${d.getUTCDate()} ${fmtMon.format(d)}${yr ? ` ${d.getUTCFullYear()}` : ""}`;
  if (n === 1) return f(s, s.getUTCFullYear() !== y);
  const yr = e.getUTCFullYear() !== y || s.getUTCFullYear() !== e.getUTCFullYear();
  return `${f(s, yr && s.getUTCFullYear() !== e.getUTCFullYear())} to ${f(e, yr)}, ${n} days`;
}

/** Short dates for cards ("2–3 Jan, 2 days", "30 Dec – 2 Jan, 4 days"); the month heading gives the year. */
export function cardWhenShort(c: Pick<Camp, "start" | "end">, de = false): string {
  const s = parseDay(c.start), e = parseDay(c.end || c.start), n = days(c), mon = de ? deMon : fmtMon;
  const d = (x: Date) => `${x.getUTCDate()}${de ? "." : ""}`;
  const range = n === 1 ? `${d(s)} ${mon.format(s)}`
    : s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear() ? `${d(s)}–${d(e)} ${mon.format(e)}`
    : `${d(s)} ${mon.format(s)} – ${d(e)} ${mon.format(e)}`;
  return `${range}, ${n} ${de ? (n === 1 ? "Tag" : "Tage") : n === 1 ? "day" : "days"}`;
}

/** One camp: date block, organiser, title, key facts, type, Save and Details. app.js draws the same markup. */
export function CampCard({ c, lang = "en" }: { c: Camp; lang?: Lang }) {
  const s = parseDay(c.start);
  const de = lang === "de";
  const place = [c.city, c.country].filter(Boolean).join(", ") || placeText(c);
  const from = de ? priceDe(priceLabel(c)) : priceLabel(c);
  return (
    <article className={`card ${catClass(c)}`}>
      <div className="card-date" aria-hidden="true">
        <span className="cd-wd">{(de ? deWd : fmtWd).format(s)}</span><span className="cd-day">{s.getUTCDate()}</span><span className="cd-mon">{(de ? deMon : fmtMon).format(s)}</span>
      </div>
      <div className="card-body">
        <div className="card-meta">
          <OrgLink organiser={c.organiser} />
          <span className="card-cat"><span className="visually-hidden">{de ? "Art: " : "Type: "}</span>{de ? CATEGORY_DE[c.category] ?? c.category : c.category}</span>
        </div>
        <h3 className="card-title"><a href={campHref(c)}>{c.title}</a></h3>
        <ul className="card-facts">
          {place ? <li className="f-place"><Flag country={c.country} /><span>{place}</span></li> : null}
          <li className="f-when"><span className="visually-hidden">{de ? cardWhenDe(c) : cardWhen(c)}</span><span aria-hidden="true">{cardWhenShort(c, de)}</span></li>
          {from ? <li className="f-price">{from}</li> : null}
        </ul>
      </div>
      <div className="card-side">
        <button type="button" className="save-btn" data-save={c.id} aria-pressed="false" aria-label={`${de ? "Merken:" : "Save"} ${c.title}`} title={de ? "Merken" : "Save"}>
          <HeartIcon /><span className="save-text visually-hidden">{de ? "Merken" : "Save"}</span>
        </button>
        <a className="btn primary" href={campHref(c)} aria-label={`Details: ${c.title}`}>Details<ArrowIcon /></a>
      </div>
    </article>
  );
}

/**
 * Every camp as plain HTML, grouped by the month it starts in, with camps that have already started at the end.
 * Search engines and visitors without JavaScript get every camp and a link to its page; on the home page
 * app.js replaces it with the filterable list once it loads.
 */
export function CampList({ camps, today, lang = "en", limit }: { camps: Camp[]; today: string; lang?: Lang; limit?: number }) {
  const de = lang === "de";
  if (!camps.length) {
    return <div className="empty"><p>{de ? "Gerade sind hier keine kommenden Camps eingetragen. Neue Camps kommen jede Woche hinzu." : "No upcoming camps right now. New camps are added every Friday."}</p></div>;
  }
  if (limit && camps.length > limit) camps = camps.slice(0, limit);
  const running = camps.filter((c) => days(c) >= 2 && c.start < today);
  const rest = camps.filter((c) => !running.includes(c));
  const groups = new Map<string, Camp[]>();
  for (const c of rest) groups.set(c.start.slice(0, 7), [...(groups.get(c.start.slice(0, 7)) ?? []), c]);
  return (
    <>
      {[...groups].map(([m, list]) => {
        const label = (de ? deMonthYear : fmtMonthYear).format(parseDay(`${m}-01`));
        return (
          <section className="month" aria-label={label} key={m}>
            <h3 className="month-head">{label}<span className="month-count">{list.length}</span></h3>
            <div className="cards">{list.map((c) => <CampCard c={c} lang={lang} key={c.id} />)}</div>
          </section>
        );
      })}
      {running.length ? (
        <section className="month long-strip" aria-labelledby="long-h">
          <h3 className="month-head" id="long-h">{de ? "Läuft bereits" : "Already running"}<span className="month-count">{running.length}</span></h3>
          <p className="month-note">{de ? "Längere Camps, die schon begonnen haben und noch Anmeldungen für die restlichen Tage oder den nächsten Termin annehmen." : "Longer camps that have started and still take bookings for the remaining days or the next intake."}</p>
          <div className="cards">{running.map((c) => <CampCard c={c} lang={lang} key={c.id} />)}</div>
        </section>
      ) : null}
    </>
  );
}

/** Home page rail: the next few camps to start, one date per course. */
export function StartingSoon({ camps, today }: { camps: Camp[]; today: string }) {
  const seen = new Set<string>();
  const next = camps
    .filter((c) => c.start >= today)
    .sort((a, b) => a.start.localeCompare(b.start))
    .filter((c) => {
      const k = `${c.organiser}|${c.title}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 4);
  if (!next.length) return null;
  return (
    <section className="soon" aria-labelledby="soon-h">
      <h2 id="soon-h">Starting soon</h2>
      <ul className="soon-rail">
        {next.map((c) => {
          const from = priceLabel(c);
          return (
            <li className={`soon-tile ${catClass(c)}`} key={c.id}>
              <span className="soon-when">{cardWhen(c).replace(/, \d+ days$/, "")}</span>
              <a href={campHref(c)}>{c.title}</a>
              <span className="soon-meta"><Flag country={c.country} />{[c.city || c.country, c.ages || from].filter(Boolean).join(" · ")}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
