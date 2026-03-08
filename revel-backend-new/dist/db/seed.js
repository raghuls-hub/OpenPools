"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
const users_1 = require("./schema/users");
const organizations_1 = require("./schema/organizations");
const events_1 = require("./schema/events");
const uuid_1 = require("uuid");
const slugify_1 = __importDefault(require("slugify"));
const CITIES = [
    { name: "Delhi", country: "India", countryCode: "IN", lat: "28.6139", lng: "77.2090" },
    { name: "Mumbai", country: "India", countryCode: "IN", lat: "19.0760", lng: "72.8777" },
    { name: "Bangalore", country: "India", countryCode: "IN", lat: "12.9716", lng: "77.5946" },
    { name: "Chennai", country: "India", countryCode: "IN", lat: "13.0827", lng: "80.2707" },
    { name: "Hyderabad", country: "India", countryCode: "IN", lat: "17.3850", lng: "78.4867" },
    { name: "Kolkata", country: "India", countryCode: "IN", lat: "22.5726", lng: "88.3639" },
    { name: "Pune", country: "India", countryCode: "IN", lat: "18.5204", lng: "73.8567" },
    { name: "Ahmedabad", country: "India", countryCode: "IN", lat: "23.0225", lng: "72.5714" },
    { name: "Jaipur", country: "India", countryCode: "IN", lat: "26.9124", lng: "75.7873" },
    { name: "Surat", country: "India", countryCode: "IN", lat: "21.1702", lng: "72.8311" },
];
const LANGUAGES = [
    "Hindi", "Tamil", "Telugu", "English", "Spanish",
    "French", "German", "Japanese", "Korean", "Mandarin"
];
const EVENT_TYPES = ["Meeting", "Session", "Workshop", "Conversation Exchange", "Study Group"];
function randomDate(start, end) {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}
async function runSeed() {
    console.log("🌱 Starting database seed...");
    // 1. Create a dummy user
    const userId = (0, uuid_1.v4)();
    await index_1.db.insert(users_1.users).values({
        id: userId,
        username: "language_admin",
        email: "admin@languageexchange.com",
        firstName: "Admin",
        lastName: "User",
        isActive: true,
    }).onConflictDoNothing();
    const userRes = await index_1.db.query.users.findFirst({ where: (u, { eq }) => eq(u.email, "admin@languageexchange.com") });
    if (!userRes)
        throw new Error("Failed to create or find user");
    // 2. Create the organization
    const orgId = (0, uuid_1.v4)();
    await index_1.db.insert(organizations_1.organizations).values({
        id: orgId,
        name: "Global Language Exchange",
        slug: "global-language-exchange",
        description: "Connecting people worldwide to learn different languages and track their progress.",
        ownerId: userRes.id,
        isPublic: true,
    }).onConflictDoNothing();
    const orgRes = await index_1.db.query.organizations.findFirst({ where: (o, { eq }) => eq(o.slug, "global-language-exchange") });
    if (!orgRes)
        throw new Error("Failed to create or find organization");
    // 3. Create Cities
    const cityRecords = [];
    for (const c of CITIES) {
        const cid = (0, uuid_1.v4)();
        await index_1.db.insert(organizations_1.cities).values({
            id: cid,
            name: c.name,
            country: c.country,
            countryCode: c.countryCode,
            latitude: c.lat,
            longitude: c.lng,
        }).onConflictDoNothing();
        // Fetch inserted/existing city
        const cityRes = await index_1.db.query.cities.findFirst({ where: (city, { eq }) => eq(city.name, c.name) });
        if (cityRes)
            cityRecords.push(cityRes);
    }
    console.log("🌆 Created 10 cities and 1 organization.");
    console.log("📅 Generating 100 events...");
    // 4. Generate 100 events
    const BATCH_SIZE = 100;
    let allEvents = [];
    const today = new Date();
    const nextYear = new Date();
    nextYear.setFullYear(today.getFullYear() + 1);
    for (let i = 0; i < 100; i++) {
        const lang = LANGUAGES[Math.floor(Math.random() * LANGUAGES.length)];
        const type = EVENT_TYPES[Math.floor(Math.random() * EVENT_TYPES.length)];
        const city = cityRecords[Math.floor(Math.random() * cityRecords.length)];
        const eventName = `${lang} Language ${type} in ${city.name} - ${i + 1}`;
        const startAt = randomDate(today, nextYear);
        const endAt = new Date(startAt.getTime() + (Math.floor(Math.random() * 3) + 1) * 60 * 60 * 1000); // 1-3 hours later
        allEvents.push({
            id: (0, uuid_1.v4)(),
            organizationId: orgRes.id,
            name: eventName,
            slug: (0, slugify_1.default)(eventName + "-" + (0, uuid_1.v4)().substring(0, 8), { lower: true, strict: true }),
            description: `Join us for a fantastic ${lang} ${type.toLowerCase()} in the heart of ${city.name}! Connect with other language learners, practice your skills, and track your progress in the community.`,
            status: "published",
            visibility: "public",
            eventType: "public",
            cityId: city.id,
            address: `${city.name} Central Learning Center, Main Street`,
            latitude: city.latitude,
            longitude: city.longitude,
            maxAttendees: Math.floor(Math.random() * 50) + 10,
            requiresTicket: false,
            startAt: startAt,
            endAt: endAt,
        });
        // Insert in batches
        if (allEvents.length >= BATCH_SIZE || i === 999) {
            await index_1.db.insert(events_1.events).values(allEvents);
            allEvents = [];
            console.log(`✅ Inserted batch up to event ${i + 1}`);
        }
    }
    console.log("🎉 Successfully seeded 100 language learning events in India!");
    await index_1.pool.end();
}
runSeed().catch((err) => {
    console.error("❌ Seeding failed:", err);
    index_1.pool.end();
    process.exit(1);
});
//# sourceMappingURL=seed.js.map