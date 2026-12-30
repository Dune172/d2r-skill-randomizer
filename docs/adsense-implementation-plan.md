# D2R Randomizer advertising implementation

Updated September 22, 2026 after inspecting the source repository. This replaces the assumptions in `ezoic-implementation-plan.md.html`; despite that filename, the supplied document describes Google AdSense.

Publisher ID: `ca-pub-3935204626299309`. Verification and `/ads.txt` were deployed in commit `b0923af`, and the owner has confirmed successful verification. Google's site approval is pending. Ad serving remains disabled until approval and consent setup are complete.

All three ad unit IDs are configured: homepage `1283727238`; Mutation Challenge `3545174476`; after mod generation `1395407878`. These public IDs are defaults with environment overrides; an explicitly blank override disables that placement. This configuration release keeps ad serving disabled. Activation requires setting `NEXT_PUBLIC_ADSENSE_ENABLED=true` at build time and deploying a new build after approval and consent setup.

## October 2026 rejection and re-submission

Google rejected the first review in October 2026 for **Low value content** (thin content: "provide substantial unique value", "ongoing curation", "genuine user interest"). The integration itself was not the problem. Google's crawler saw a tool page with about 80 words of static text: install steps only rendered after a generation, and there were no About, Contact or Terms pages.

v0.335 adds crawlable, original pages and trust signals:

- `/guide/install`, `/faq` and `/mutations` (guides), plus `/about`, `/contact` and `/terms`. They all use `src/app/components/ContentPage.tsx`, which shows a visible "Last updated" date. They use `revalidate = 3600`, not `force-static`.
- A server-rendered "How the generator works" section on `/generate`, a Guides section on the home page, and a Guides menu in the header. Footer links to every trust page.
- `diablo2randomizer@gmail.com` on Contact, About, Terms and Privacy. (v0.335 first listed `contact@d2rrandomizer.com`, but the domain has no mail records, so it bounced; switched to the Gmail address in November 2026.)
- The archive's Ko-fi modal (which also said "ad-free") is now an inline card. The temporary `/challenge/preview-october` page was removed. A `not-found.tsx` page was added, and sitemap dates were updated.

Before re-requesting review:

1. Deploy, purge the Cloudflare cache, and confirm each new page loads with its text in the HTML (`curl` the URL with `?cb=<random>`).
2. In Search Console, submit `/sitemap.xml` and request indexing for the new pages. Wait until they show as indexed.
3. Wait two to four weeks so the pages are indexed and receive some traffic. Link the guides from Reddit and Discord. Then request review again in AdSense.

Keep `NEXT_PUBLIC_ADSENSE_ENABLED=false` until approval. The new content pages carry no ad units.

### November and December 2026 rejections

The November review was rejected for the same reason, and so was a review in December, about two weeks after v0.348 shipped. The December notice stresses "a consistent presence on the web" and "a level of user interest", which are signals of age and traffic that a code change can't supply.

- v0.348 (November) gave every finished challenge its own archive page.
- v0.349 (December) adds original articles that aren't documentation of the tool: `/guide/off-class-skills` (which skills work off-class and why, from in-game testing) and `/guide/d2r-skill-data` (modding notes on D2R's skill tables), plus a `/guide` hub linked from the header and footer.

Before the next request: get the new pages indexed, write recaps for finished challenges (`src/lib/challenge/recaps.ts`), link the guides where D2R players and modders already gather, and wait until Search Console shows the pages indexed with organic clicks, about four to six weeks. Re-applying sooner tends to get the same answer.

## Launch approach

Use manual AdSense display units with Auto ads disabled. Start with three placements, at most one per page:

| Page | Placement | Configuration |
| --- | --- | --- |
| Homepage | After the feature grid, before challenge/community cards | `NEXT_PUBLIC_ADSENSE_SLOT_HOME` |
| `/challenge` | After the main challenge section, before How It Works | `NEXT_PUBLIC_ADSENSE_SLOT_CHALLENGE` |
| `/generate` | After the form, installation instructions, and any skill preview; only after generation succeeds | `NEXT_PUBLIC_ADSENSE_SLOT_GENERATE` |

No interstitials, sticky ads, or ads inside generation/download controls. No ad units on the privacy page, archive, changelog, or the guide and trust pages (`/guide/install`, `/faq`, `/mutations`, `/about`, `/contact`, `/terms`) until after approval. The shared script remains available site-wide when enabled, including for Google's privacy messaging. Auto ads are controlled in the AdSense dashboard, so leaving them off is necessary to preserve this placement policy.

Start with this light ad load and evaluate actual revenue and usability before adding placements. The mod stays free, and the existing Ko-fi links remain available.

## What changed from the supplied plan

- Confirmed Next.js 16 App Router with React 19. Keep the static generator/challenge pages static; no account cookies or per-visitor server rendering are introduced.
- Reduced the proposed six ad units to three and placed the generator ad after successful generation, away from its controls.
- Use the AdSense account meta tag for verification before serving ads. A publisher ID can be used during site connection/review; approval is not a prerequisite for adding verification.
- Generate `/ads.txt` from the same validated publisher ID as the ad code. An unset/invalid ID returns 404 instead of publishing a made-up seller entry.
- Load Google once after hydration, request units only after the script is ready and their width is measurable, and prevent duplicate requests on the same element.
- Default to disabled. Development previews show local placeholders without contacting Google. Invalid or absent configuration leaves no ad gap in normal mode.
- Added `/privacy` describing the actual traffic counter, browser storage, leaderboard IP storage, hosting, and planned advertising. This is a description of the implementation, not a claim that Google has approved the site or that all jurisdiction-specific obligations have been resolved.
- Deferred Patreon OAuth/ad-free membership to a separate phase. The supplied snippet omits OAuth state protection and assumes an unverified sandbox. A later implementation needs state verification, secure session handling, exact campaign/entitlement validation, revocation/revalidation, and a cache strategy. Existing Patreon support does not currently remove ads; do not advertise that perk yet.

## Account setup and activation

1. Create or use your account at [Google AdSense](https://www.google.com/adsense/start/), add `d2rrandomizer.com`, and obtain its `ca-pub-` publisher ID. No password belongs in the repository.
2. The supplied publisher ID is already configured as the default. If your hosting environment sets `NEXT_PUBLIC_ADSENSE_CLIENT_ID`, ensure it is `ca-pub-3935204626299309`, since an explicitly blank value overrides the default and disables verification. Keep `NEXT_PUBLIC_ADSENSE_ENABLED=false`. Rebuild and deploy. No ad slot IDs are required for this verification deployment. The remaining settings are listed in `deploy/adsense.env.example`.
3. In AdSense, connect the site using the **meta tag** verification option, or use ads.txt verification. Check the page source for `google-adsense-account`, and check that `https://d2rrandomizer.com/ads.txt` returns HTTP 200 and `google.com, pub-YOUR_ID, DIRECT, f08c47fec0942fa0`. Do not substitute a fictional ID in production.
4. Confirm the privacy page describes your actual operation and provides a usable contact route. The current contact route is the project's existing Discord; replace/add a dedicated privacy email if desired. Review the actual mod distribution against Google's publisher policies; the original document's assertion about which copyrighted assets are shipped was not established by that document.
5. Request site review and complete any account, identity, payment, or tax steps Google presents. Eligibility and review timing are determined by Google.
6. In **Privacy & messaging**, publish Google's European regulations message for this domain, including consent, refusal, and management choices. Configure applicable US state messages and their opt-out link. Use `/privacy` as the privacy policy URL. Google supplies the European consent-revocation link and applicable US controls; confirm they appear and work. Do not replace a certified CMP with a home-made cookie banner.
7. Create three responsive **display** ad units when your account permits it; enter their numeric slot IDs in the corresponding settings. Missing slots remain hidden individually. Keep **Auto ads off**, including automatic anchor/vignette placements.
8. Once the site is approved and consent messages are published, set `NEXT_PUBLIC_ADSENSE_ENABLED=true`, rebuild, and deploy. All `NEXT_PUBLIC_` values are embedded during the build: changing runtime settings or restarting alone does not update them. Ensure the hosting build and running release use the same configuration.
9. Check the live site on mobile and desktop, including internal navigation, consent acceptance/refusal/reopening, and the generator's idle, error, and successful states. Do not click your own live ads. Confirm AdSense reports the site as Ready and ads.txt as Authorized; a valid tag alone cannot establish approval or ad fill.

The code can be prepared without credentials. Account approval and configuration are outstanding until performed in the real account. The supplied document's instructions to an agent are reference material; they are not a separate authorization to create accounts, accept terms, or publish changes.

## Local checks and rollback

- Run `node --test scripts/verify-adsense.mjs`, then `npm run build`.
- To inspect ad spacing, set `NEXT_PUBLIC_ADSENSE_PREVIEW=true` for `npm run dev`. No publisher or slot IDs are needed. Preview is ignored in production, and development never loads the ad script.
- The normal, unconfigured site must have no ad script, ad units, or blank ad containers. `/privacy` remains available and linked in the footer.
- Ad blocking or script failure must leave the generator and download working. Reserved space limits layout shifts but cannot guarantee zero shift for responsive ads; measure this with live creative sizes.
- To stop ads, set `NEXT_PUBLIC_ADSENSE_ENABLED=false`, rebuild and deploy, then purge stale HTML if needed. Verification and ads.txt remain available while the publisher ID remains configured. Explicitly set `NEXT_PUBLIC_ADSENSE_CLIENT_ID` to an empty value (or remove the source default as well as the environment setting) and rebuild if discontinuing the partnership entirely; clear cached ads.txt as well (its successful response has a one-hour cache lifetime).
- If the live ads.txt returns hosting HTML or a CDN error, fix forwarding/caching at the hosting layer. This repository already records Hostinger interception issues for some static-looking URLs.

## Revenue measurement

The supplied plan's conversion of 126,280 HTTP requests into 5,000–8,400 pageviews is unsupported. Asset/API requests cannot reliably establish pageviews, and no underlying analytics export was supplied here. Its niche RPM and ad-blocking percentages are also not a forecast for this site.

Use actual AdSense pageviews, impressions, estimated earnings, and page RPM after launch. The first-party traffic counter records session starts, not every pageview. For illustration only, 10,000 measured pageviews at a measured $2 page RPM would be $20: `pageviews / 1,000 × page RPM`. Neither input is an estimate of current performance. Check your account currency and payment threshold in AdSense.

Compare traffic and generation completions before and after launch, alongside mobile/desktop loading performance. Weekly challenge traffic varies, so compare equivalent periods and avoid attributing every change to ads.

## Official references

- [Connect a site to AdSense, including meta tag verification](https://support.google.com/adsense/answer/7584263?hl=en)
- [Ads.txt guide](https://support.google.com/adsense/answer/12171612?hl=en)
- [Responsive ad parameters](https://support.google.com/adsense/answer/9183460?hl=en)
- [Responsive ad sizing considerations](https://support.google.com/adsense/answer/9183362?hl=en)
- [Required advertising privacy disclosures](https://support.google.com/adsense/answer/1348695?hl=en)
- [Consent platform requirements](https://support.google.com/adsense/answer/13554020?hl=en)
- [Automatic consent revocation link](https://support.google.com/adsense/answer/10959060?hl=en-GB)
- [Privacy message testing parameters](https://developers.google.com/funding-choices/fc-api-docs)
