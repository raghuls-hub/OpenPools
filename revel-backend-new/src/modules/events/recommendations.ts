import { db } from "../../db";
import { events, eventRsvps, tickets, userSearchHistory, cities, organizations } from "../../db/schema";
import { eq, inArray, and, desc } from "drizzle-orm";

type EventType = {
  event_id: string; // uuid
  language: string;
  organizer: string;
  cost: string;
  time: string;
  location: string;
  region: string;
};

type UserType = {
  language: string;
  region?: string;
  currentLocation?: string | null;
  nativeLanguage?: string | null;
  interestedLanguage?: string | null;
};

type EventBehavior = {
  organizer: string;
  cost: string;
  time: string;
  location: string;
};

type SearchHistoryType = {
  language?: string;
  cost?: string;
  time?: string;
};

type Preferences = {
  organizer: Map<string, number>;
  cost: Map<string, number>;
  time: Map<string, number>;
  location: Map<string, number>;
};

function getTimeOfDay(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

// Naive language extractor from text
const LANGUAGES = ["English", "Spanish", "French", "German", "Italian", "Japanese", "Mandarin", "Arabic", "Russian", "Portuguese"];
function extractLanguage(text: string): string {
  const lower = text.toLowerCase();
  for (const lang of LANGUAGES) {
    if (lower.includes(lang.toLowerCase())) return lang;
  }
  return "English"; // fallback
}

function increment(map: Map<string, number>, key: string) {
  if (!key) return; // safeguard
  map.set(key, (map.get(key) || 0) + 1);
}

function buildPreferences(
  attendedEvents: EventBehavior[],
  attendedFromRecommendations: EventBehavior[],
  searchHistory: SearchHistoryType[]
): Preferences {
  const organizer = new Map<string, number>();
  const cost = new Map<string, number>();
  const time = new Map<string, number>();
  const location = new Map<string, number>();

  const allEvents = [...attendedEvents, ...attendedFromRecommendations];

  for (const e of allEvents) {
    increment(organizer, e.organizer);
    increment(cost, e.cost);
    increment(time, e.time);
    increment(location, e.location);
  }

  for (const s of searchHistory) {
    if (s.cost) increment(cost, s.cost);
    if (s.time) increment(time, s.time);
    // Could also increment language preference, but we just use exact matching for language later
  }

  return { organizer, cost, time, location };
}

function scoreEvent(
  event: EventType,
  user: UserType,
  prefs: Preferences
): number {
  let score = 0;

  // Exact matching for interested languages gets highest priority
  if (user.interestedLanguage && event.language.toLowerCase() === user.interestedLanguage.toLowerCase()) {
    score += 5;
  }
  // Optional match for native language (e.g. they want to tutor or exchange)
  else if (user.nativeLanguage && event.language.toLowerCase() === user.nativeLanguage.toLowerCase()) {
    score += 2;
  }
  // Fallback to standard app language match
  else if (event.language.toLowerCase() === user.language.toLowerCase() || (user.language === "en" && event.language === "English")) {
    score += 3;
  }

  // Region and Location matching
  if (user.currentLocation && event.location === user.currentLocation) {
    score += 3;
  } else if (user.region && event.region === user.region) {
    score += 2;
  }

  score += (prefs.organizer.get(event.organizer) || 0) * 1.5;
  score += (prefs.cost.get(event.cost) || 0);
  score += (prefs.time.get(event.time) || 0);
  score += (prefs.location.get(event.location) || 0);

  return score;
}

export function recommendEventsLogic(
  user: UserType,
  eventsList: EventType[],
  attendedEvents: EventBehavior[],
  attendedFromRecommendations: EventBehavior[],
  searchHistory: SearchHistoryType[],
  topN = 10
): EventType[] {
  const prefs = buildPreferences(
    attendedEvents,
    attendedFromRecommendations,
    searchHistory
  );

  const scored = eventsList.map((event) => ({
    event,
    score: scoreEvent(event, user, prefs),
  }));

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, Math.max(topN, 1)).map((e) => e.event);
}

// Main integration wrapper
export async function getRecommendedEventsForUser(
  userId: string, 
  userLanguage: string,
  currentLocation?: string | null,
  nativeLanguage?: string | null,
  interestedLanguage?: string | null
) {
  // 1. Fetch search history
  const searches = await db.select().from(userSearchHistory).where(eq(userSearchHistory.userId, userId)).orderBy(desc(userSearchHistory.createdAt)).limit(50);
  
  const searchHistoryMap: SearchHistoryType[] = searches.map(s => ({
    language: s.language || undefined,
    cost: s.cost || undefined,
    time: s.time || undefined
  }));

  // 2. Fetch attended events (RSVPs and Tickets)
  const rsvps = await db.select({
    eventId: eventRsvps.eventId,
    source: eventRsvps.source
  }).from(eventRsvps).where(and(eq(eventRsvps.userId, userId), eq(eventRsvps.status, "yes")));
  
  const userTickets = await db.select({
    eventId: tickets.eventId,
    source: tickets.source
  }).from(tickets).where(eq(tickets.userId, userId));

  const attendanceData = [...rsvps, ...userTickets];
  const attendedIds = attendanceData.map(a => a.eventId);

  // 3. Fetch full event info for attended events
  let attendedEventsData: any[] = [];
  if (attendedIds.length > 0) {
    attendedEventsData = await db.select({
      id: events.id,
      orgId: events.organizationId,
      cityId: events.cityId,
      time: events.startAt,
      ticket: events.requiresTicket
    }).from(events).where(inArray(events.id, attendedIds));
  }

  const attendedEvents: EventBehavior[] = [];
  const attendedFromRecommendations: EventBehavior[] = [];

  for (const a of attendanceData) {
    const ev = attendedEventsData.find(e => e.id === a.eventId);
    if (!ev) continue;
    
    const behavior: EventBehavior = {
      organizer: ev.orgId,
      cost: ev.ticket ? 'paid' : 'free',
      time: getTimeOfDay(new Date(ev.time)),
      location: ev.cityId || 'unknown'
    };

    if (a.source === 'recommendation') {
      attendedFromRecommendations.push(behavior);
    } else {
      attendedEvents.push(behavior);
    }
  }

  // 4. Fetch available events to recommend
  // We fetch up to 200 public events (usually 'published' or 'open' depending on seed)
  const availableEventsRaw = await db.select({
    event: events,
    org: organizations,
    city: cities
  })
  .from(events)
  .leftJoin(organizations, eq(events.organizationId, organizations.id))
  .leftJoin(cities, eq(events.cityId, cities.id))
  .where(and(eq(events.visibility, "public"), inArray(events.status, ["open", "published"])))
  .orderBy(desc(events.createdAt))
  .limit(200);

  const availableEvents: EventType[] = availableEventsRaw.map(row => ({
    event_id: row.event.id,
    language: extractLanguage(row.event.name + " " + row.event.description),
    organizer: row.event.organizationId,
    cost: row.event.requiresTicket ? 'paid' : 'free',
    time: getTimeOfDay(new Date(row.event.startAt)),
    location: row.event.cityId || 'unknown',
    region: row.city?.country || 'unknown'
  }));

  // 5. Build user profile
  const user: UserType = {
    language: userLanguage, // usually 'en'
    region: undefined, // optional advanced matching
    currentLocation: currentLocation,
    nativeLanguage: nativeLanguage,
    interestedLanguage: interestedLanguage
  };

  // 6. Run recommendation
  const topEvents = recommendEventsLogic(
    user,
    availableEvents,
    attendedEvents,
    attendedFromRecommendations,
    searchHistoryMap,
    6 // return top 6
  );

  // 7. Map back to full event objects for response
  const topEventIds = topEvents.map(te => te.event_id);
  const recommendedResults = availableEventsRaw.filter(row => topEventIds.includes(row.event.id));

  // Sort them based on recommend order
  recommendedResults.sort((a, b) => {
    return topEventIds.indexOf(a.event.id) - topEventIds.indexOf(b.event.id);
  });

  return recommendedResults;
}
