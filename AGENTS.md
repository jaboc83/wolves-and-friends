## Required privacy constraints

The owner requires this site to remain free of personal-data and browser-identifier collection. Non-identifying sports preferences may be included in first-party requests under the rules below. Apply these rules to every future change:

- Store read/saved stories, team selections, and other preferences in browser localStorage. A first-party request may include non-identifying sports preferences or filter criteria, such as team, league, read, or saved-story filters, when useful to filter or serve that request efficiently. Keep these values request-scoped: never persist or log them remotely, include personal information or person/device identifiers, or forward them to third parties.
- No analytics, telemetry, fingerprinting, tracking pixels, advertising, accounts, personal-data forms, remote preference storage, or user/browser request logging in application code.
- Never read visitor identity headers, IP addresses, user agents, cookies, or other browser identifiers for collection, persistence, or forwarding.
- Browser feed requests must be same-origin, omit credentials, and use no referrer. Include non-identifying sports filters only when useful. Fetch third-party feeds only server-side without forwarding visitor headers or sports preferences/filter values.
- Use local assets; do not add third-party embeds or background browser requests. External links must suppress referrers.
- Preserve the response privacy policies. Ordinary host network processing and external sites opened deliberately are outside application control; do not promise zero network metadata or host logs.

## Shared source and publication

- Shared public repository: https://github.com/jaboc83/wolves-and-friends
- Before making changes, inspect the latest GitHub main branch for owner edits. Preserve those edits and avoid replacing the branch with an older Sites snapshot.
- Keep source changes and relevant validation in GitHub commits or pull requests.
- GitHub Pages is the primary deployment target; changes merged into `main` deploy automatically. The owner is migrating `wolvesandfriends.moening.org` to GitHub Pages and awaiting GitHub DNS verification. Do not change DNS, domain settings, or legacy Sites publication without explicit owner approval.

## Deployment

- Use the normal GitHub pull request and `main` merge process; `.github/workflows/pages.yml` automatically builds, tests, generates public data snapshots, and publishes to GitHub Pages on pushes, schedules, and manual dispatch. See DEPLOYMENT.md.
- Review PR validation before merge; preserve privacy constraints and the existing deployed version on failed builds. Confirm publication using the Actions run and deployed site, not merely the merged commit.
- GitHub Pages has no runtime application backend. Fetch third-party data at build time, not from visitors' browsers; use same-origin static snapshots and device-only preferences.
- Legacy Sites publication is a separate manual process only on explicit owner request. `.openai/github-deployment.json` is a Sites-only deployed-source checkpoint; never push it to GitHub or treat an unpublished candidate as live.
