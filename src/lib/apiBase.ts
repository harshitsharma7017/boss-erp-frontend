/** Base URL of the API. "/api" works with the dev proxy or a reverse proxy; set a full URL for a sibling subdomain. */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');
