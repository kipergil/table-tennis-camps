/**
 * Ways an organiser or brand can stand out on Table Tennis Camps (the /advertise page).
 * Every format is labelled where it appears; free listings stay free and in date order.
 */
export interface Format {
  id: string;
  group: "placement" | "story" | "conversion" | "trust";
  name: string;
  label: string; // what visitors see on the site
  summary: string;
  where: string[];
  why: string;
  bestFor: string;
}

export const FORMATS: Format[] = [
  {
    id: "featured", group: "placement", name: "Featured camp", label: "Featured",
    summary: "Your camp is pinned above the date-ordered list, on a larger card with your photo, the key facts and a direct booking button.",
    where: ["Top of the home list", "Its country and camp-type pages", "The calendar day it starts"],
    why: "Most visitors scan the first few camps. A pinned card with a photo gets seen before anyone scrolls or filters.",
    bestFor: "Filling a specific camp in the weeks before it starts.",
  },
  {
    id: "spotlight", group: "story", name: "Organiser spotlight", label: "Organiser profile",
    summary: "Your organiser page becomes a full profile: logo, photos, coaches, a short video, what a day looks like, and every camp you run.",
    where: ["Your page at /organisers/your-name", "A logo and \"See the organiser\" link on each of your camps"],
    why: "Parents and players book people they trust. A profile answers \"who runs this?\" without them leaving the site.",
    bestFor: "Academies and clubs with several camps a year.",
  },
  {
    id: "partner", group: "placement", name: "Page partner", label: "In partnership with",
    summary: "A short introduction from you, with your logo, on one country or camp-type page, for example \"Camps in Germany, in partnership with your academy\".",
    where: ["One country page (e.g. /countries/germany)", "or one camp-type page (e.g. residential camps)", "The matching guide"],
    why: "People who open a country page are already planning a trip there. You're the first name they meet.",
    bestFor: "The leading academy or federation in a country.",
  },
  {
    id: "instagram", group: "story", name: "Instagram feature", label: "Paid partnership",
    summary: "A dedicated carousel post about your camp on our Instagram (the same design as our camp posts), with a story that links to its page.",
    where: ["Our Instagram feed and stories", "Marked with Instagram's paid-partnership label"],
    why: "Reaches players who follow table tennis but aren't searching for a camp yet.",
    bestFor: "New camps, and camps with a strong photo or a well-known coach.",
  },
  {
    id: "offer", group: "conversion", name: "Player offer", label: "Offer",
    summary: "An offer only for our visitors, such as an early-booking discount or a free club shirt, shown as a badge on your camp with a code to quote when booking.",
    where: ["Badge on your camp card and camp page", "A filter for camps with offers"],
    why: "A reason to book now, and you can count exactly how many bookings came from us by the code.",
    bestFor: "Organisers who want to measure results by bookings, not views.",
  },
  {
    id: "map", group: "placement", name: "Map and calendar highlight", label: "Featured",
    summary: "Your venue gets a larger pin with your logo on the map, and your camp is highlighted in the calendar.",
    where: ["The map view", "The calendar view"],
    why: "Many visitors look for camps near them, or on the dates of their school holidays.",
    bestFor: "Clubs with a fixed venue and regular holiday camps.",
  },
  {
    id: "similar", group: "placement", name: "\"Camps like this\" placement", label: "Sponsored",
    summary: "Your camp appears in the \"More camps like this\" row on pages of comparable camps: same type, nearby, or similar dates.",
    where: ["Camp pages, below the details", "Only next to genuinely similar camps"],
    why: "Catches people comparing camps at the moment they decide, including when another camp is full.",
    bestFor: "Camps competing with well-known camps on similar dates.",
  },
  {
    id: "verified", group: "trust", name: "Verified organiser", label: "Details confirmed by the organiser",
    summary: "You confirm your camp details with us and keep them current; the listing shows a check mark and when it was last confirmed.",
    where: ["Every one of your camp cards and pages"],
    why: "Listings are gathered automatically, so a confirmed date, price and venue stands out as reliable.",
    bestFor: "Every organiser. Easy to add to any other format.",
  },
  {
    id: "places", group: "conversion", name: "Places and deadline alerts", label: "Few places left · Early booking ends …",
    summary: "A short, true notice on your camp when places are running out or an early-booking price is about to end. Only shown when you confirm it.",
    where: ["Your camp card and camp page", "Removed automatically on the date you give"],
    why: "Honest urgency helps people who were going to book anyway decide sooner.",
    bestFor: "The last weeks before a deadline or a camp.",
  },
  {
    id: "story", group: "story", name: "Camp story", label: "Partner story",
    summary: "A clearly labelled article written with you: a day at your camp, an interview with a coach, or what players improve in a week.",
    where: ["The Guides section, marked as a partner story", "Linked from your camps and organiser page"],
    why: "Search engines and people both value a real, detailed description. It keeps working long after the camp.",
    bestFor: "Flagship camps that run every year.",
  },
  {
    id: "enquiries", group: "conversion", name: "Ask the organiser", label: "Ask a question",
    summary: "A short question form on your camp page; each question goes straight to your inbox, so families don't have to find your contact details.",
    where: ["Your camp pages", "Your organiser page"],
    why: "Many families have one question (age, level, travel) before they book. Answering it quickly wins the booking.",
    bestFor: "Camps for juniors, and camps abroad.",
  },
  {
    id: "brand", group: "placement", name: "Brand partner", label: "Supported by",
    summary: "For equipment brands, travel and insurance companies: a quiet \"Supported by\" line with your logo on the calendar, the map or a guide, and a mention in our Instagram posts.",
    where: ["One section of the site, e.g. the calendar", "Our camp posts on Instagram"],
    why: "Puts your brand in front of committed players and parents at the moment they plan their season.",
    bestFor: "Table tennis brands, shops and sports travel companies.",
  },
];

export const FORMAT_IDS = FORMATS.map((f) => f.id);

export const GROUPS: Record<Format["group"], { title: string; intro: string }> = {
  placement: { title: "Be seen first", intro: "Placements in the places people already look: the list, the map, the calendar and the pages for a country or camp type." },
  story: { title: "Tell your story", intro: "Give players and parents the reasons to choose you: who coaches, what a day looks like, what they'll learn." },
  conversion: { title: "Turn interest into bookings", intro: "Small things on your camp itself that help people decide, and let you count the results." },
  trust: { title: "Build trust", intro: "Show that your details are right and current." },
};
