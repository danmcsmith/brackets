# SimpleNap website kit

The mocks and screens that the `/simplenap` pages are built from. None of this is deployed.
The privacy text is in `src/simplenap/privacy.md`, which is the published page itself.

- `make-assets.py` makes the web fonts and images. `social.html` is the source of the social image.
- The page stops the Trends screen above "This week vs typical".

## Before the pages are first published

Replace `[the date this page is first published]` in `src/simplenap/privacy.md` with the date, such as `January 5, 2027`.
Every build stops while a note in brackets is left there, except Vercel previews and `npm run build:draft`, which is for testing on your own computer. Never publish a draft build.

## The feedback form

`api/feedback.ts` emails each message through Resend. It needs three environment variables, for Preview and Production:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | A Resend key with "Sending access" only |
| `FEEDBACK_TO` | Where messages should arrive. Private: enter it only in the host's settings |
| `FEEDBACK_FROM` | The sender. Until `brackets.name` is verified in Resend, its test sender |

The form is closed for now. To open it:

1. Enter the three settings.
2. Add the firewall rule below.
3. Set `FEEDBACK_OPEN` to `true` in `src/simplenap/parts.ts`. That brings back the form, its links and its place in the sitemap.
4. Send a real message from a preview and check that it arrives, then publish.

Spam is held back by a hidden field and one Vercel Firewall rule:

- If: Request Path, equals, `/api/feedback`; and Method, equals, `POST`
- Then: Rate Limit, fixed window, 600 seconds, 5 requests, key: IP address
- Over the limit: Too Many Requests (429). Not "Challenge", which would need a script and a cookie

The app opens `https://brackets.name/simplenap/feedback?app=1.2&android=16`. Each value may have up to 20 letters, digits, dots and hyphens. Anything else is ignored.

## When the app is released

1. Save Google's official badge, unaltered, as `public/simplenap/google-play-badge.svg`. Check the clear space around it: a quarter of its height.
2. Put the app's address in `PLAY_URL` in `src/simplenap/parts.ts`. The build stops if the badge is missing.
3. Change the answer to "What does it cost?" in `simplenap/index.html` to "SimpleNap is free, with no ads.", if that is true then.
4. Connect `brackets.name`. The page addresses, social image and sitemap already use it.
5. If the site moves to another host, change "Vercel" in the privacy policy, and move the headers in `vercel.json` and the rate limit.
