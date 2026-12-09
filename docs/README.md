# Wavelets and Temporal Patterns

An interactive, static explainer of wavelet analysis. It builds from sine waves and Fourier series to the Morlet wavelet and the scalogram, then applies them to self-paced online learners: how they leave, change habits, and come back.

## Run it

It's a plain static site with no build step. ES modules need to be served over HTTP (not opened as `file://`):

```bash
python3 scripts/serve.py 8765   # no-cache, so edits show on reload
```

Then open http://localhost:8765.

## Structure

```
index.html              narrative + figure slots
css/style.css           tokens (light/dark), layout, scrolly
js/main.js              lazy-initialises each figure as it nears the viewport
js/config.js            DATA_SOURCE switch (simulated | CSV path)
js/lib/fft.js           radix-2 FFT, magnitude spectrum
js/lib/cwt.js           Morlet continuous wavelet transform (Torrence & Compo 1998), COI, band power
js/lib/plot.js          theme tokens, HiDPI canvas + pts.js wrappers, scalogram/axis drawing
js/lib/signals.js       teaching signals for Parts 2–4 (incl. the unlabelled-scalogram exercise)
js/lib/learner.js       fine (5-minute) octave CWT with shuffled-baseline normalisation, zoomable scalogram drawing, time axis
js/lib/reel.js          the reel: wind a signal onto a circle (Wrap it, Echoes) + play/slider controls
js/data/personas.js     eight simulated study patterns (regular practice, shift rota, changed routine, growing interest,
                        fading routine, break and return, cramming, spaced review), study blocks over 26 weeks (DOM-free)
js/data/loader.js       simulated or CSV loader
js/figures/events.js    from events to a signal: one learner's actions → 5-minute counts → signal → eight weeks → daily wave (scroll-driven)
js/figures/basics.js    hero, sine, Fourier sum, blind spot
js/figures/winding.js   how Fourier finds rhythms in five steps (wrap onto a circle, test-wave matching, sweep every period, hidden rhythms, echoes)
js/figures/wavelets.js  Morlet anatomy, slide & compare, scalogram build, how-to-read scrolly, unlabelled-scalogram exercise
js/figures/scales.js    nested time scales: the opening learner zoomed 26 weeks → 1 evening, rhythms on an ordinary vs log ruler (scrolly)
js/figures/learners.js  record cut into equal pieces, one row per piece (1 day … 5 weeks), zoomable pattern scalograms (worked example + reveal), leave/return, invent-a-learner (seven steps that unlock the sandbox one clock at a time: a day, a week, 26 weeks, two routines, minutes, loose timing, free play)
scripts/export-sample.mjs  writes the simulated learners as data/sessions.csv
```

## Using real data

1. Export sessions as a CSV with a header row:

   ```
   learner_id,timestamp,minutes
   a17,2026-01-05T19:42:00Z,35
   ```

   Each row is one continuous block of study starting at `timestamp`; `minutes` is optional (defaults to 30). Blocks are counted into 5-minute slots from the Monday 00:00 UTC on or before the earliest event, over 26 weeks (`WEEKS` in `js/data/personas.js`).
2. Put it at `data/sessions.csv` (or anywhere) and set `DATA_SOURCE` in `js/config.js`.

To try the path with the bundled sample: `node scripts/export-sample.mjs`, then set `DATA_SOURCE = 'data/sessions.csv'`.

The narrative text in Part 5 describes the simulated study patterns specifically. If you swap in real data, revise those paragraphs (and the `read` strings in `js/data/personas.js`) to match what your data shows.

## Analysis choices

- Morlet wavelet, ω₀ = 6, computed in the frequency domain.
- Learner series are minutes studied per 5-minute slot over 26 weeks (52,416 samples), analysed at 110 log-spaced periods from 20 minutes to 8 weeks. Each octave is computed on a copy decimated to about eight samples per period, low-passed first in the frequency domain (cosine taper from 0.55 to 0.85 of the new Nyquist). Plain pairwise averaging aliased the 12-hour harmonic into a false band near 4 days.
- Rectified power is divided by a local variance (one Gaussian smoothing per octave), then by the time-mean of the same quantity for a shuffled copy: the same sittings at random times. Bright = more rhythm than chance.
- Each learner's scalogram is scaled to its own 99th percentile. Rhythm-strength lines (leave/return) are band means averaged over a centred 7-day window.
- Invent-a-learner turns painted routines into study blocks and runs the same fine analysis as the simulated patterns (20 minutes to 8 weeks). Each step has a challenge (checked from the painting), a "Show me" button and a marker on the scalogram's period axis.

## Accessibility

- All parameters are real `<input>`/`<button>` controls with labels.
- Scalograms support arrow-key readouts, and the paint canvas supports arrow keys plus space. Scalograms zoom with buttons, pinch, Ctrl + scroll, double-click or + / −, and pan by dragging.
- Figure descriptions update live as you change the controls.
- `prefers-reduced-motion` stops autoplay, and every animation can also be scrubbed by hand.
- Light and dark themes follow `prefers-color-scheme`.

## Dependencies (CDN, pinned)

- pts.js 0.12.9 (drawing and animation loop; pointer input is handled with Pointer Events so touch scrolling keeps working)
- KaTeX 0.16.11 (math in the optional asides)
- Look: everything visual is in `css/theme.css` (currently after Federica Fragapane: neutral grey ground, charts drawn straight onto it, Archivo for labels and Newsreader for reading, one pink-to-indigo colour family); `css/style.css` holds layout only
