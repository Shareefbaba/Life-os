/*
 * Aurelius service worker — Phase 1 stub.
 * Registered so the app is installable as a PWA. Web Push handling
 * (push + notificationclick) lands in Phase 2 with the reminder system.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
