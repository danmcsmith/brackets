# [brackets]

One page for brackets.name: the word, in front of a handmade puppet theatre.

## Run it

```sh
npm install
npm run dev      # work on it
npm test         # check the time logic and the word's contrast
npm run build    # make the static site in dist/
npm run preview  # look at that build
npm run models   # rebuild public/models from assets/
```

## See another time of day

Add these to the address. They work together, and none of them shows anything on the page.

- `?time=06:30`: start at this time
- `?date=2026-06-21`: on this date
- `?tz=Asia/Tokyo`: in this time zone
- `?speed=60`: run this many times faster. Above about 600, props can't keep up with the sky.

## Things to play with

Nothing on the page explains these, and none of them does anything useful.

- Pull any prop, then let go. It bounces, swings and settles.
- Press the hills, the cloud or the moon to dent them. Stroke the hills or the cloud and the nap stays brushed for a few seconds.
- At night, tap one star and then another. A thread is sewn between them, and comes undone after a minute.

They are off for visitors who ask for reduced motion.

## How it knows the time of day

It uses the browser's clock and time zone, and nothing else. It never asks for a location, looks up an IP address or calls another service.
A table in the site gives the main city of each time zone, and the sun's height is calculated for that city today.
So it is an estimate: someone far from their zone's main city can see sunrise an hour or more early or late.

| The sun's height | Scene |
|---|---|
| below -6° | night |
| -6° to 6°, morning | sunrise |
| above 6° | day |
| 6° to -6°, evening | sunset |

Where the sun stays low all day, sunrise runs into sunset around noon. Where it never sets or never rises, the scene stays as it is.
A zone that belongs to no place, such as UTC, has sunrise from 6 to 8, day until 18, sunset until 20, then night.

## Where things are

- `index.html` and `src/page`: the word.
- `src/time`: the clock, the sun and the zone table.
- `src/scene`: the stage. `sky.ts` has every colour, `programme.ts` says which props hang where in each scene, and `manager.ts` brings them on and off.
- `src/props`: one file for each prop.
- `src/play`: tugging, pressing and joining the stars.
- `src/craft`: felt, wool, wood, cork, card, foil, brass and stitching.
- `simplenap` and `src/simplenap`: the pages for the SimpleNap app, plain HTML and CSS. In `npm run dev`, open `/simplenap/` with the last slash.
- `api/feedback.ts`: emails the SimpleNap feedback form to the owner. It runs only when deployed, not in `npm run dev`.
- `design/simplenap`: what those pages are built from, and how to set up the form and release the app.
- `vercel.json`: addresses and security headers.
- `assets`: the editable source of every model. See `assets/README.md`.
