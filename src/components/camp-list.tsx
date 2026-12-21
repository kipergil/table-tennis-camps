import { CalIcon, ArrowIcon, OrgIcon } from "@/components/chrome";
import { type Camp, CATEGORIES } from "@/lib/data";
import { COUNTRY_CODES } from "@/lib/flags";
import { organiserHref } from "@/lib/landing";
import { campHref, days, gcalLink, parseDay, placeText, spanText } from "@/lib/seo";

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
const fmtWeekday = fmt({ weekday: "long" });
const fmtMonth = fmt({ month: "long" });
const fmtLong = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });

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

function Row({ c, tile }: { c: Camp; tile?: boolean }) {
  const place = placeText(c);
  return (
    <article className={`row ${tile ? "tile " : ""}${catClass(c)}`}>
      <OrgLink organiser={c.organiser} />
      <div className="row-when">
        {c.time ? <span className="row-time">{c.time}</span> : <span className="visually-hidden">Time not given</span>}
        <span className="tag">{c.category}</span>
      </div>
      <div className="row-body">
        <h3 className="row-title"><a href={campHref(c)}>{c.title}</a></h3>
        {place ? <p className="row-venue"><Flag country={c.country} /><span>{place}</span></p> : null}
        <p className="row-span">{c.online ? "Online, " : ""}{spanText(c)}</p>
        {c.ages || c.level || c.price ? (
          <ul className="facts">
            {c.ages ? <li><b>Ages</b> {c.ages}</li> : null}
            {c.level ? <li><b>Level</b> {c.level}</li> : null}
            {c.price ? <li><b>Price</b> {c.price}</li> : null}
          </ul>
        ) : null}
        <div className="actions">
          <a className="btn" href={gcalLink(c)} target="_blank" rel="noopener"><CalIcon /><span className="long">Add to calendar</span><span className="short">Calendar</span></a>
          <a className="btn primary" href={campHref(c)} aria-label={`Details: ${c.title}`}>Details<ArrowIcon /></a>
        </div>
      </div>
    </article>
  );
}

/**
 * Every upcoming camp as plain HTML, grouped by start day, exactly where the interactive list renders.
 * Search engines and visitors without JavaScript get every camp and a link to its page; app.js replaces
 * it with the filterable list once it loads.
 */
export function CampList({ camps, today }: { camps: Camp[]; today: string }) {
  if (!camps.length) {
    return <div className="empty"><p>No upcoming camps right now. New camps are added every Friday.</p></div>;
  }
  const running = camps.filter((c) => days(c) >= 2 && c.start <= today);
  const rest = camps.filter((c) => !running.includes(c));
  const groups = new Map<string, Camp[]>();
  for (const c of rest) groups.set(c.start, [...(groups.get(c.start) ?? []), c]);
  return (
    <>
      {[...groups].map(([d, list]) => {
        const day = parseDay(d);
        return (
          <section className="day" aria-label={fmtLong.format(day)} key={d}>
            <div className="day-date">
              <span className="day-num">{day.getUTCDate()}</span>
              <span className="day-wd">{fmtWeekday.format(day)}</span>
              <span className="day-mon">{fmtMonth.format(day)}{day.getUTCFullYear() !== new Date().getUTCFullYear() ? ` ${day.getUTCFullYear()}` : ""}</span>
            </div>
            <div className="day-items">{list.map((c) => <Row c={c} key={c.id} />)}</div>
          </section>
        );
      })}
      {running.length ? (
        <section className="long-strip" aria-labelledby="long-h">
          <h3 id="long-h">Already running</h3>
          <p>Longer camps that have started and still take bookings for the remaining days or the next intake.</p>
          <div className="tiles">{running.map((c) => <Row c={c} tile key={c.id} />)}</div>
        </section>
      ) : null}
    </>
  );
}
