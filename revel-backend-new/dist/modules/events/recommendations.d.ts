type EventType = {
    event_id: string;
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
export declare function recommendEventsLogic(user: UserType, eventsList: EventType[], attendedEvents: EventBehavior[], attendedFromRecommendations: EventBehavior[], searchHistory: SearchHistoryType[], topN?: number): EventType[];
export declare function getRecommendedEventsForUser(userId: string, userLanguage: string, currentLocation?: string | null, nativeLanguage?: string | null, interestedLanguage?: string | null): Promise<{
    event: {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        status: string;
        latitude: string | null;
        longitude: string | null;
        slug: string;
        description: string | null;
        cityId: string | null;
        organizationId: string;
        address: string;
        invitationMessage: string | null;
        visibility: string;
        eventType: string;
        eventSeriesId: string | null;
        venueId: string | null;
        addressVisibility: string;
        maxAttendees: number;
        attendeeCount: number;
        maxTicketsPerUser: number;
        waitlistOpen: boolean;
        requiresTicket: boolean;
        requiresFullProfile: boolean;
        potluckOpen: boolean;
        acceptInvitationRequests: boolean;
        canAttendWithoutLogin: boolean;
        startAt: Date;
        endAt: Date;
        rsvpBefore: Date | null;
        applyBefore: Date | null;
        checkInStartsAt: Date | null;
        checkInEndsAt: Date | null;
    };
    org: {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isPublic: boolean;
        slug: string;
        description: string;
        logo: string | null;
        cover: string | null;
        coverThumbnail: string | null;
        website: string;
        ownerId: string;
        cityId: string | null;
    } | null;
    city: {
        id: string;
        name: string;
        createdAt: Date;
        country: string;
        countryCode: string;
        latitude: string;
        longitude: string;
    } | null;
}[]>;
export {};
//# sourceMappingURL=recommendations.d.ts.map