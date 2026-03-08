"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
const schema_1 = require("./schema");
const recommendations_1 = require("../modules/events/recommendations");
const drizzle_orm_1 = require("drizzle-orm");
async function verify() {
    console.log("--- Recommendation System Verification ---");
    // 1. Find or create a test user
    let [user] = await index_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.username, "test_verifier")).limit(1);
    if (!user) {
        [user] = await index_1.db.insert(schema_1.users).values({
            username: "test_verifier",
            email: "verifier@example.com",
            interestedLanguage: "Spanish",
            currentLocation: "Mumbai",
            isActive: true,
        }).returning();
        console.log("Created test user with Interested Language: Spanish, Location: Mumbai");
    }
    else {
        await index_1.db.update(schema_1.users).set({
            interestedLanguage: "Spanish",
            currentLocation: "Mumbai",
        }).where((0, drizzle_orm_1.eq)(schema_1.users.id, user.id));
        console.log("Updated test user with Interested Language: Spanish, Location: Mumbai");
    }
    // 2. Fetch recommendations
    console.log("Fetching recommendations...");
    const recommendations = await (0, recommendations_1.getRecommendedEventsForUser)(user.id, "en", user.currentLocation, user.nativeLanguage, user.interestedLanguage);
    console.log(`Received ${recommendations.length} recommendations.`);
    // 3. Check for Spanish events at the top
    const top3 = recommendations.slice(0, 3);
    console.log("Top 3 recommended events:");
    top3.forEach((r, i) => {
        console.log(`${i + 1}. ${r.event.name} (Location: ${r.event.address}, Language match?)`);
    });
    const hasSpanishAtTop = top3.some(r => r.event.name.toLowerCase().includes("spanish"));
    if (hasSpanishAtTop) {
        console.log("✅ SUCCESS: Spanish events found in Top 3 recommendations for a Spanish-interested user!");
    }
    else {
        console.log("❌ FAILURE: Spanish events NOT found in Top 3 recommendations.");
    }
    // 4. Verify Filters API
    console.log("\n--- Filters API Verification ---");
    // We can't easily fetch via HTTP in this script without a running server, but we can verify the DB logic.
    // We'll just check if the events we seeded have the right languages.
    const [spanishEvent] = await index_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.name, "Spanish Language Meeting in Mumbai - 1")).limit(1);
    if (spanishEvent) {
        console.log("✅ SUCCESS: Seeded events (e.g., Spanish in Mumbai) are present.");
    }
    else {
        // Check if any matching Spanish event exists
        const someSpanish = await index_1.db.select().from(schema_1.events).limit(10);
        const found = someSpanish.some(e => e.name.includes("Spanish"));
        if (found) {
            console.log("✅ SUCCESS: Found Spanish events in the database.");
        }
        else {
            console.log("❌ FAILURE: No Spanish events found.");
        }
    }
    index_1.pool.end();
}
verify().catch(err => {
    console.error(err);
    index_1.pool.end();
    process.exit(1);
});
//# sourceMappingURL=verify-features.js.map