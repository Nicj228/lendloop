# What I would change for production

In the order I would do it.

1. **Real accounts and environments.** A claimed Clerk production instance, Convex deployments for preview and production, and CI that runs tests, type checks, lint and gitleaks before `convex deploy`.
2. **n8n that can be relied on.** Postgres instead of SQLite, HTTPS, and only `/webhook/*` open to the internet, with the editor behind SSO or a VPN. Queue mode once volume justifies it.
3. **Alerts.** Today a failure waits on the admin page until someone looks. I would page on failed events, on a daily reminder run that did not happen, and on n8n not answering.
4. **Email that arrives.** A transactional provider with SPF, DKIM and DMARC, bounce handling, and a setting to turn off non-essential emails. The provider's idempotency key, set to our delivery id, would also close the duplicate-reminder gap described in the README.
5. **Secret rotation.** Accept two secrets per direction for a short time, so they can be changed without downtime. The signature already carries a version (`v1`).
6. **Rate limits.** Requests are capped at 20 pending per person. I would add limits per minute on writes and on the signed endpoints.
7. **Time zones.** Days are UTC everywhere. A neighborhood should have its own time zone, for due dates and for the hour reminders go out.
8. **Neighborhoods.** All members share one board. Real use needs groups with invitations, and access checks scoped to them.
9. **Scale.** The board loads up to 200 tools and reads each one's open loans. Beyond that I would paginate, move search and filters from the browser to an index, and store each tool's next free date.
10. **Privacy requests.** Account deletion and export, driven by Clerk's `user.deleted` webhook, and a retention period for old loans and their messages.
11. **An audit trail for admins.** Who removed a listing or granted a badge, when, and why.
12. **Browser tests in CI.** Convex functions are covered by automated tests. The full journey through the browser and n8n was tested by hand-run scripts that are not in this repository.
