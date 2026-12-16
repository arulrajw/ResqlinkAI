/**
 * Network configuration.
 *
 * Nothing here is hard-coded to 127.0.0.1. The backend host is derived from the
 * hostname the browser used to open the app, so opening
 *
 *    http://192.168.1.10:5173/citizen/dashboard
 *
 * from another laptop automatically talks to the backend on 192.168.1.10.
 *
 * Override order:
 *   1. VITE_API_URL / VITE_WS_URL environment variables (.env)
 *   2. In dev, the Vite proxy on the same origin (keeps everything single-origin)
 *   3. Direct http://<same-host>:8000
 */

const BACKEND_PORT = import.meta.env.VITE_BACKEND_PORT ?? '8000';

/** The hostname the user actually typed - LAN IP, localhost, or a domain. */
export function currentHost(): string {
  if (typeof window === 'undefined') return 'localhost';
  return window.location.hostname || 'localhost';
}

function isSecure(): boolean {
  return typeof window !== 'undefined' && window.location.protocol === 'https:';
}

/** Absolute origin of the backend, e.g. http://192.168.1.10:8000 */
export function backendOrigin(): string {
  const override = import.meta.env.VITE_API_URL;
  if (override) return String(override).replace(/\/+$/, '');
  const protocol = isSecure() ? 'https:' : 'http:';
  return `${protocol}//${currentHost()}:${BACKEND_PORT}`;
}

/**
 * Base URL used for REST calls.
 *
 * In dev we go through the Vite proxy ('/api' on the same origin) which avoids
 * CORS entirely and works from any LAN IP. In a production build there is no
 * dev server, so we address the backend directly.
 */
export const API_BASE: string = import.meta.env.DEV
  ? '/api'
  : `${backendOrigin()}/api`;

/** ws:// on http pages, wss:// on https pages - never hard-coded to localhost. */
export function wsBase(): string {
  const override = import.meta.env.VITE_WS_URL;
  if (override) return String(override).replace(/\/+$/, '');
  const protocol = isSecure() ? 'wss:' : 'ws:';
  if (import.meta.env.DEV) {
    // The Vite dev server proxies /ws through to the backend.
    return `${protocol}//${window.location.host}/ws`;
  }
  return `${protocol}//${currentHost()}:${BACKEND_PORT}/ws`;
}

/** Full socket URL for one dashboard: ws://host:8000/ws/driver/usr_d1 */
export function socketUrl(role: string, userId: string): string {
  return `${wsBase()}/${role}/${encodeURIComponent(userId)}`;
}

/** Shown in the UI so you can read off the URL to open on the other laptops. */
export function lanUrls() {
  const host = currentHost();
  const frontendPort = typeof window !== 'undefined' ? window.location.port : '';
  return {
    host,
    frontend: `${window.location.protocol}//${host}${frontendPort ? `:${frontendPort}` : ''}`,
    backend: backendOrigin(),
    docs: `${backendOrigin()}/docs`,
  };
}
