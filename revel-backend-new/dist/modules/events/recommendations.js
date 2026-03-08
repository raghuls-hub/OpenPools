"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recommendEventsLogic = recommendEventsLogic;
exports.getRecommendedEventsForUser = getRecommendedEventsForUser;
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const drizzle_orm_1 = require("drizzle-orm");
function getTimeOfDay(date) {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12)
        return "morning";
    if (hour >= 12 && hour < 17)
        return "afternoon";
    if (hour >= 17 && hour < 21)
        return "evening";
    return "night";
}
// Naive language extractor from text
const LANGUAGES = ["English", "Spanish", "French", "German", "Italian", "Japanese", "Mandarin", "Arabic", "Russian", "Portuguese"];
function extractLanguage(text) {
    const lower = text.toLowerCase();
    for (const lang of LANGUAGES) {
        if (lower.includes(lang.toLowerCase()))
            return lang;
    }
    return "English"; // fallback
}
function increment(map, key) {
    if (!key)
        return; // safeguard
    map.set(key, (map.get(key) || 0) + 1);
}
function buildPreferences(attendedEvents, attendedFromRecommendations, searchHistory) {
    const organizer = new Map();
    const cost = new Map();
    const time = new Map();
    const location = new Map();
    const allEvents = [...attendedEvents, ...attendedFromRecommendations];
    for (const e of allEvents) {
        increment(organizer, e.organizer);
        increment(cost, e.cost);
        increment(time, e.time);
        increment(location, e.location);
    }
    for (const s of searchHistory) {
        if (s.cost)
            increment(cost, s.cost);
        if (s.time)
            increment(time, s.time);
        // Could also increment language preference, but we just use exact matching for language later
    }
    return { organizer, cost, time, location };
}
function scoreEvent(event, user, prefs) {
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
    }
    else if (user.region && event.region === user.region) {
        score += 2;
    }
    score += (prefs.organizer.get(event.organizer) || 0) * 1.5;
    score += (prefs.cost.get(event.cost) || 0);
    score += (prefs.time.get(event.time) || 0);
    score += (prefs.location.get(event.location) || 0);
    return score;
}
function recommendEventsLogic(user, eventsList, attendedEvents, attendedFromRecommendations, searchHistory, topN = 10) {
    const prefs = buildPreferences(attendedEvents, attendedFromRecommendations, searchHistory);
    const scored = eventsList.map((event) => ({
        event,
        score: scoreEvent(event, user, prefs),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(topN, 1)).map((e) => e.event);
}
// Main integration wrapper
async function getRecommendedEventsForUser(userId, userLanguage, currentLocation, nativeLanguage, interestedLanguage) {
    // 1. Fetch search history
    const searches = await db_1.db.select().from(schema_1.userSearchHistory).where((0, drizzle_orm_1.eq)(schema_1.userSearchHistory.userId, userId)).orderBy((0, drizzle_orm_1.desc)(schema_1.userSearchHistory.createdAt)).limit(50);
    const searchHistoryMap = searches.map(s => ({
        language: s.language || undefined,
        cost: s.cost || undefined,
        time: s.time || undefined
    }));
    // 2. Fetch attended events (RSVPs and Tickets)
    const rsvps = await db_1.db.select({
        eventId: schema_1.eventRsvps.eventId,
        source: schema_1.eventRsvps.source
    }).from(schema_1.eventRsvps).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.eventRsvps.userId, userId), (0, drizzle_orm_1.eq)(schema_1.eventRsvps.status, "yes")));
    const userTickets = await db_1.db.select({
        eventId: schema_1.tickets.eventId,
        source: schema_1.tickets.source
    }).from(schema_1.tickets).where((0, drizzle_orm_1.eq)(schema_1.tickets.userId, userId));
    const attendanceData = [...rsvps, ...userTickets];
    const attendedIds = attendanceData.map(a => a.eventId);
    // 3. Fetch full event info for attended events
    let attendedEventsData = [];
    if (attendedIds.length > 0) {
        attendedEventsData = await db_1.db.select({
            id: schema_1.events.id,
            orgId: schema_1.events.organizationId,
            cityId: schema_1.events.cityId,
            time: schema_1.events.startAt,
            ticket: schema_1.events.requiresTicket
        }).from(schema_1.events).where((0, drizzle_orm_1.inArray)(schema_1.events.id, attendedIds));
    }
    const attendedEvents = [];
    const attendedFromRecommendations = [];
    for (const a of attendanceData) {
        const ev = attendedEventsData.find(e => e.id === a.eventId);
        if (!ev)
            continue;
        const behavior = {
            organizer: ev.orgId,
            cost: ev.ticket ? 'paid' : 'free',
            time: getTimeOfDay(new Date(ev.time)),
            location: ev.cityId || 'unknown'
        };
        if (a.source === 'recommendation') {
            attendedFromRecommendations.push(behavior);
        }
        else {
            attendedEvents.push(behavior);
        }
    }
    // 4. Fetch available events to recommend
    // We fetch up to 200 public events (usually 'published' or 'open' depending on seed)
    const availableEventsRaw = await db_1.db.select({
        event: schema_1.events,
        org: schema_1.organizations,
        city: schema_1.cities
    })
        .from(schema_1.events)
        .leftJoin(schema_1.organizations, (0, drizzle_orm_1.eq)(schema_1.events.organizationId, schema_1.organizations.id))
        .leftJoin(schema_1.cities, (0, drizzle_orm_1.eq)(schema_1.events.cityId, schema_1.cities.id))
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.events.visibility, "public"), (0, drizzle_orm_1.inArray)(schema_1.events.status, ["open", "published"])))
        .orderBy((0, drizzle_orm_1.desc)(schema_1.events.createdAt))
        .limit(200);
    const availableEvents = availableEventsRaw.map(row => ({
        event_id: row.event.id,
        language: extractLanguage(row.event.name + " " + row.event.description),
        organizer: row.event.organizationId,
        cost: row.event.requiresTicket ? 'paid' : 'free',
        time: getTimeOfDay(new Date(row.event.startAt)),
        location: row.event.cityId || 'unknown',
        region: row.city?.country || 'unknown'
    }));
    // 5. Build user profile
    const user = {
        language: userLanguage, // usually 'en'
        region: undefined, // optional advanced matching
        currentLocation: currentLocation,
        nativeLanguage: nativeLanguage,
        interestedLanguage: interestedLanguage
    };
    // 6. Run recommendation
    const topEvents = recommendEventsLogic(user, availableEvents, attendedEvents, attendedFromRecommendations, searchHistoryMap, 6 // return top 6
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
//# sourceMappingURL=recommendations.js.map