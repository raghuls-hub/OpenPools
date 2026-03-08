import axios from "axios";
import { useAuthStore } from "../stores/authStore";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

export const api = axios.create({ baseURL: API_URL, withCredentials: true });

// Attach token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original._retry) throw error;
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      });
    }
    original._retry = true;
    isRefreshing = true;
    try {
      const { refreshToken, setTokens, logout } = useAuthStore.getState();
      if (!refreshToken) { logout(); throw error; }
      const res = await axios.post(`${API_URL}/api/auth/token/refresh`, { refreshToken });
      setTokens(res.data.access_token, refreshToken);
      failedQueue.forEach((q) => q.resolve(res.data.access_token));
      failedQueue = [];
      original.headers.Authorization = `Bearer ${res.data.access_token}`;
      return api(original);
    } catch (e) {
      failedQueue.forEach((q) => q.reject(e));
      failedQueue = [];
      useAuthStore.getState().logout();
      throw e;
    } finally {
      isRefreshing = false;
    }
  }
);

// ─── API functions ─────────────────────────────────────────────────────────────
export const authApi = {
  register: (d: { username: string; email: string; password: string }) => api.post("/api/auth/register", d),
  login: (d: { username: string; password: string; totpCode?: string }) => api.post<{ access_token: string; refresh_token: string; user: User }>("/api/auth/login", d),
  logout: (refreshToken: string) => api.post("/api/auth/logout", { refreshToken }),
  requestOtp: (purpose = "email_verification") => api.post("/api/auth/otp/request", { purpose }),
  verifyOtp: (token: string) => api.post("/api/auth/otp/verify", { token }),
  totpSetup: () => api.get<{ secret: string; qrCode: string }>("/api/auth/totp/setup"),
  totpVerify: (code: string) => api.post("/api/auth/totp/verify", { code }),
  totpDisable: (code: string) => api.post("/api/auth/totp/disable", { code }),
  requestPasswordReset: (email: string) => api.post("/api/auth/password-reset/request", { email }),
  confirmPasswordReset: (token: string, password: string) => api.post("/api/auth/password-reset/confirm", { token, password }),
};

export const accountsApi = {
  getMe: () => api.get<User>("/api/accounts/me"),
  updateMe: (d: Partial<User>) => api.patch<User>("/api/accounts/me", d),
  uploadProfilePicture: (file: File) => { const fd = new FormData(); fd.append("file", file); return api.post("/api/accounts/me/profile-picture", fd, { headers: { "Content-Type": "multipart/form-data" } }); },
  requestExport: () => api.post("/api/accounts/me/export"),
  getDietaryRestrictions: () => api.get("/api/accounts/dietary/restrictions"),
  addDietaryRestriction: (d: object) => api.post("/api/accounts/dietary/restrictions", d),
  removeDietaryRestriction: (id: string) => api.delete(`/api/accounts/dietary/restrictions/${id}`),
  getDietaryPreferences: () => api.get("/api/accounts/dietary/preferences"),
  addDietaryPreference: (d: object) => api.post("/api/accounts/dietary/preferences", d),
  removeDietaryPreference: (id: string) => api.delete(`/api/accounts/dietary/preferences/${id}`),
};

export const eventsApi = {
  list: (params?: object) => api.get("/api/events", { params }),
  get: (orgSlug: string, eventSlug: string) => api.get(`/api/events/${orgSlug}/${eventSlug}`),
  create: (d: object) => api.post("/api/events", d),
  update: (id: string, d: object) => api.patch(`/api/events/${id}`, d),
  delete: (id: string) => api.delete(`/api/events/${id}`),
  publish: (id: string) => api.post(`/api/events/${id}/publish`),
  rsvp: (id: string, source: string = "direct") => api.post(`/api/events/${id}/rsvp`, { source }),
  cancelRsvp: (id: string) => api.delete(`/api/events/${id}/rsvp`),
  joinWaitlist: (id: string) => api.post(`/api/events/${id}/waitlist`),
  leaveWaitlist: (id: string) => api.delete(`/api/events/${id}/waitlist`),
  getAnnouncements: (id: string) => api.get(`/api/events/${id}/announcements`),
  createAnnouncement: (id: string, d: object) => api.post(`/api/events/${id}/announcements`, d),
  getRecommendations: () => api.get("/api/events/recommendations"),
  getFilters: () => api.get("/api/events/filters"),
  trackSearch: (q: string) => api.post("/api/events/track-search", { q }),
};

export const orgsApi = {
  list: () => api.get("/api/organizations"),
  get: (slug: string) => api.get(`/api/organizations/${slug}`),
  create: (d: object) => api.post("/api/organizations", d),
  update: (id: string, d: object) => api.patch(`/api/organizations/${id}`, d),
  uploadLogo: (id: string, file: File) => { const fd = new FormData(); fd.append("file", file); return api.post(`/api/organizations/${id}/logo`, fd); },
  getMembers: (id: string) => api.get(`/api/organizations/${id}/members`),
  inviteMember: (id: string, userId: string) => api.post(`/api/organizations/${id}/members/invite`, { userId }),
  updateMember: (id: string, userId: string, d: object) => api.patch(`/api/organizations/${id}/members/${userId}`, d),
  acceptInvitation: (invId: string) => api.post(`/api/organizations/invitations/${invId}/accept`),
  getBlacklist: (id: string) => api.get(`/api/organizations/${id}/blacklist`),
  blacklistUser: (id: string, d: object) => api.post(`/api/organizations/${id}/blacklist`, d),
  removeBlacklist: (id: string, userId: string) => api.delete(`/api/organizations/${id}/blacklist/${userId}`),
  getVenues: (id: string) => api.get(`/api/organizations/${id}/venues`),
  createVenue: (id: string, d: object) => api.post(`/api/organizations/${id}/venues`, d),
};

export const ticketsApi = {
  getTypes: (eventId: string) => api.get(`/api/tickets/types?eventId=${eventId}`),
  createType: (d: object) => api.post("/api/tickets/types", d),
  purchase: (d: object) => api.post("/api/tickets/purchase", d),
  getWallet: () => api.get("/api/tickets/wallet"),
  getMyTickets: () => api.get("/api/tickets/my"),
  getDiscountCodes: (orgId: string) => api.get(`/api/tickets/discount-codes/${orgId}`),
  createDiscountCode: (d: object) => api.post("/api/tickets/discount-codes", d),
};

export const notificationsApi = {
  list: (params?: object) => api.get("/api/notifications", { params }),
  markRead: (id: string) => api.patch(`/api/notifications/${id}/read`),
  markAllRead: () => api.post("/api/notifications/read-all"),
  delete: (id: string) => api.delete(`/api/notifications/${id}`),
  getPreferences: () => api.get("/api/notifications/preferences"),
  updatePreferences: (d: object) => api.patch("/api/notifications/preferences", d),
};

export const geoApi = {
  searchCities: (q: string) => api.get(`/api/cities?q=${q}`),
};

// ─── Types ─────────────────────────────────────────────────────────────────────
export interface User {
  id: string; username: string; email: string; firstName: string; lastName: string;
  preferredName: string; pronouns: string; bio: string; profilePicture: string | null;
  profilePictureThumbnail: string | null; language: string; emailVerified: boolean;
  totpActive: boolean; isStaff: boolean; isSuperuser: boolean; dateJoined: string;
  currentLocation?: string | null; nativeLanguage?: string | null; interestedLanguage?: string | null;
}
