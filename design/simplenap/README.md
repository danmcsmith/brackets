# SimpleNap website kit

The mocks, screens and privacy text that the `/simplenap` pages are built from. None of this is deployed.

- `make-assets.py` makes the web fonts and images. `social.html` is the source of the social image.
- The page stops the Trends screen above "This week vs typical".

## When the app is released

1. Save Google's official badge, unaltered, as `public/simplenap/google-play-badge.svg`. Check the clear space around it: a quarter of its height.
2. Put the app's address in `PLAY_URL` in `src/simplenap/parts.ts`. The build stops if the badge is missing.
3. Check that "What does it cost?" is still true.
4. Connect `brackets.name`. The page addresses, social image and sitemap already use it.
