# Handoff brief: "Wavelets and Temporal Patterns" wavelet explainer

A static, scrolling explainer page about wavelet analysis, ending with self-paced online learners. It is plain HTML, CSS and ES modules, drawn mostly with pts.js and canvas, with no build step. **Don't publish or deploy anything.** The owner said "Not yet" to publishing.

## Version history (git)

The project is a local git repository (no remote). Commit after each change the owner approves, one change per commit, so any step can be undone:

```bash
git log --oneline                 # history
git diff HEAD~1                   # what the last commit changed
git revert <commit>               # undo one commit, keeping later work
git checkout <commit> -- <file>   # bring back one file as it was
```

Tag milestones (`git tag <name>`). Tonight's history was rebuilt from Time Machine snapshots and recorded edits, so the first commits carry their original times: 19:45 before the instructional-design pass, 20:19 after it, 21:00 the companion restructure (tag `companion-v1`), 21:32 its revert.

## Run it

```bash
python3 scripts/serve.py 8765
```

Then open http://localhost:8765/. `serve.py` sends `Cache-Control: no-store`, but a browser that loaded the site earlier from a caching server can still hold stale ES modules. A stale module shows up as an error like "does not provide an export named …" even though the file on disk is correct. Fix it by fetching each JS file with `{cache:'reload'}` and then reloading the page. `.claude/launch.json` has a "wavelet" config that runs this server on port 8770, because another local project holds 8765.

After any JS edit, run `node --check <file>`. Note that it missed a `-x ** 2` precedence error that the browser rejected, so still check the console in the browser.

## Page structure (index.html, in order)

0. **From events to a signal** (`#signal`, unnumbered; added 2026-12-03 at the owner's request for "something near the top about constructing a signal from timestamps and events"): `js/figures/events.js`, `initEvents`, steps in `EVENT_STEPS`. A scroll-driven figure (the `.scrolly` layout: sticky canvas, step cards built from `EVENT_STEPS` by `scrollySteps`; Back / Next until 2026-12-08) that **builds the page's own signal, minutes active per 5-minute interval, from events and ends in a wave**. Every step redraws the same marks: (1) events: one tick per active minute, Monday 18:00–24:00 of week 1; (2) count per interval: each tick moves into its 5-minute interval's stack as one block; (3) the signal: each stack shrinks to its top and a curve joins the values; (4) eight weeks: the curve zooms out to week 1 and becomes the first of eight rows (time of the week across, one row per week, the owner's "2d plot of time on one axis and weeks on the other"); (5) the daily wave: a Gaussian weighted average (σ = 90 min) turns every row into a wave with a period of one day. Data: the first eight weeks of the `regular` pattern (`simulateOne('regular')` from `personas.js`), so the opening, Part 5 and Part 6 follow **one simulated learner**: weekday sittings from about 19:30 in 25-on/5-off periods, weekends free, longer sittings through the weekend in the six days before each four-weekly deadline (weeks 4 and 8 here). The counts are exactly the page's signal (`fine`). **Owner rejections, do not bring back:** controls for measure (logins vs minutes active) and interval width ("none of this is a useful distinction in the context of the page"), text about those choices, clock alignment or missing data, and any version that does not end by building the wave from the data. The contents link "Signals" is unnumbered (`.toc li.unnum`), so the Part numbers still match.
1. **Waves** (`#waves`): `basics.js`.
2. **Fourier** (`#fourier`): `winding.js`.
   - **The Fourier transform** (h3 after Step 5, added 2026-12-03 when the owner noted the page never taught the transform itself): `initTransform` in `winding.js`, figure `#fig-ft`. Row 1: the Step 5 mix (dashed) and the running sum of the components added (solid). Row 2: the transform's output, amplitude at every period 15–100 (correlation with a complex exponential: amplitude 2|Σ dev·e^(−iωt)|/N, phase = its argument), with dots on the two peaks. Rows 3+: the average and the two peak components as sine waves, labelled "period P · amplitude A · phase X°". Button `#ft-add` steps through the components (fixed width), slider `#ft-n` sets how many are added. A math note gives the synthesis equation. On phones the component labels sit above their waves (`#ft-canvas` is 500 px tall there).
   - **Step 1: Wrap it up.** A reel winds six bumps onto a circle. `initWrap` uses `drawReel` and `wrapControls` from `js/lib/reel.js`.
   - **Step 2: Hold up a test wave** (`initDial`). The wave is pinned to a crest at the left edge, with a green/red agree strip and a match score.
   - **Step 3: Try every period** (`initTryAll` → `sweepFigure`).
     - It records a curve as you sweep.
     - A **Test-wave start** (phase) slider (`try-phase`, 0–0.5 turn) was added recently. Its dashed curve is the "score with the best start": `S.best(P)`, which is `hypot` of the crest-start and quarter-turn scores.
     - The text explains why phase can be set aside.
   - **Step 4: Rhythms you can't see** (`initMix`).
   - **Step 5: Echoes** (`initEcho`). The reel has turn buttons for 30, 60, 15 and 10 ticks, next to a "size of the pile" curve. That curve is computed analytically for 12 Gaussian bumps.
3. **Wavelets** (`#wavelets`): `wavelets.js`.
4. **Scalograms** (`#scalogram`): `wavelets.js`.
   - `initStack` builds a scalogram row by row.
   - `initRead` is the "How to read a scalogram" scrolly, with steps 0–5. It morphs between steps (band, island, slant, flame, hole), and step 5 is the cone of influence: wavelets drawn at their own period row, with the part that runs off the edge dashed. The gap step also explains that a long gap's edges raise the score at long periods (Break and return shows a patch near 4 weeks during its absence).
   - **Exercise** (`initCheck`, `#fig-check`, signal `checkSignal()` in `signals.js`): an unlabelled scalogram (steady 10- and 120-tick bands, a gap at 230–390, a rhythm slowing 20 → 60 ticks; no patch, no streak). Five toggle buttons and Check; feedback lists each feature as Correct/Incorrect with the reason, and the answer is drawn on the canvas. Changing a selection clears the feedback.
5. **Clocks within clocks** (`#scales`): **new**, `js/figures/scales.js`, `initScales`.
   - A scrolly with steps 0–5 zooms into one simulated learner: `simulateOne('regular')`, the learner of the opening section and the Regular practice pattern of Part 6 (the separate generator in `scales.js` was removed in the 2026-12-03 instructional-design pass).
   - The zoom levels are 26 weeks (4-week rhythm), 4 weeks (1 week), 1 week (1 day) and one evening (30 min). The magnifier connects each level to the next.
   - All four periods then go onto a ruler that is ordinary at step 4 and log at step 5.
   - This **replaced the old standalone log-ruler figure**, which the owner called "terrible and disconnected". The old `initLogScale` is deleted.
   - Checked on desktop and mobile.
6. **Learners** (`#learners`): `learners.js`, with data from `js/data/personas.js`.
   - **Cut into equal pieces** (`initFold`, uses `blocks`). See below.
   - **Eight patterns, eight scalograms** (`initLearners`). Regular practice is a worked example (description always shown); for the other seven the description is hidden behind "Show the description" (`#learner-reveal`, fixed width) with a prompt to predict the features first. The canvas aria-label omits the description until it is revealed.
     - A fine CWT from 20 min to 8 weeks on a log axis, zoomable to 26 weeks, 4 weeks, 1 week or 1 day.
     - No slider (owner: "no window slider on the scalogram - zoom and pan"). Shared `scaloViewer`: span buttons animate the zoom; pinch, Ctrl/⌘ + scroll, double-click (Shift zooms out) or + / − zoom; drag or sideways scroll pans; 0 resets. Plain vertical scrolling is left to the page. A thin track at the top shows the window's place in the 26 weeks. Minimum span 12 h. Tap gives a readout on touch.
     - An activity strip on top and a hover readout.
   - **Leaving, and coming back** (`initLeave`):
     - It plots 1-day and 1-week band strength, each averaged over a 7-day window, for the `fading` and `return` patterns.
     - The marker sits where the daily rhythm first stays below 40% of its weeks-2–4 level for **21 days** (`HOLD`). With 10 days, one missed Sunday in Break and return put a false marker at week 6. Now both learners break at week 9 (fading's last login is week 11).
7. **Your turn: invent a learner** (`#yours`): `initPaint(paintCanvas, scaloCanvas)`. Reworked again on 2026-12-03 (owner: "part 7 needs a total rework … think about how you can build up to the full sandbox") into **seven steps that unlock the sandbox** one clock at a time:
   1. **A day:** one 24-hour row; editing it writes all seven days, so every day is the same. Watch 1 day (and 12 h). Challenge: a second sitting 10–14 h from the first. "Show me" uses an 11 h gap, because exactly 12 h makes the 1-day band vanish (the text says so: a nice point in itself).
   2. **A week:** the row unfolds into seven (same marks, animated). Challenge: make the days differ, so a 1-week band appears.
   3. **26 weeks:** the week strip fades in; a click turns a week off or on. Challenge: six or more alternating weeks, so a 2-week band appears.
   4. **Two routines:** Routine A shrinks to half width and Routine B slides in (below on phones); week clicks now cycle off → A → B. Challenge: B painted, different from A, used in 4+ weeks.
   5. **Minutes:** the "Inside a sitting" select appears and the scalogram zooms to 12 h around a mid-course sitting. Challenge: any broken-up style. "Show me" stretches sittings to 3 h, enough cycles for the 30-min streak to read.
   6. **Loose timing:** the looseness select appears. Challenge: any looseness.
   7. **Free play:** the presets appear. Challenge: rebuild the shift rota (A/B alternating for 6+ weeks); "Show me" caps looseness at "roughly" so its 2-week band is visible.
   - Each step has text, a "Try" challenge with a ring that fills when met (checked from the painting, not the scalogram), a "Show me" button, and a marker on the scalogram's period axis (`view.mark([...])`). Steps also set the zoom (`view.zoomTo(span, centre)`).
   - Controls gated by step use `data-from="N"` in the HTML. The stepper is a 7-column grid (numbers only on phones), so there is never an orphan.
   - Your work carries forward. Going back restores the snapshot taken when you left that step (`saved[k]`), so a step's rules always hold (step 1's days identical, no B before step 4, and so on).
   - Editor geometry comes from `paintLayout(w, stage)`, which returns numbers only. Step changes blend two layouts over 650 ms (rows unfold, panels move); panels coming or going fade on a cube so they're nearly gone before anything slides past. The canvas sets its own height (the max of the two layouts during a change).
   - Painted hours → blocks → `binBlocks` → `fineCWT`, shown in the same `scaloViewer` as Part 6. Recompute is debounced, with an "updating…" veil. Jitter uses a per-sitting seeded RNG.
   - Checked step by step on desktop, at 375 px and in dark mode: every challenge's band appears where the text says.
8. **Summary** (`#summary`): ties back to the three learners in the lede and gives a table (`table.sig`) of the eight patterns' signatures. Re-check it if a generator changes.
9. Limitations and further reading.

## Companion page (companion.html), built 2026-12-03

This is a separate page for the accompanying paper (anonymous for review, so always "the accompanying paper"). It is linked from the explainer's Further reading, and its entry point is `js/companion.js`. Each part is a scroll-driven figure (the explainer's `.scrolly` layout: a sticky canvas beside step cards, stacked on phones) that animates the same marks from step to step. The cards are built from each figure's `*_STEPS` by `scrollySteps` in `plot.js`, which also returns `setText` for step text that depends on results computed later. Until 2026-12-08 these were Back/Next figures; the owner asked for passive step-by-step figures to scroll, keeping buttons only for invent-a-learner, where each step has a task. Every learner follows the paper's method in `js/lib/hourly.js`, restored from the `companion-v1` tag.
1. **The paper's record** (`record.js`). This learner follows the explainer's shift-rota pattern, using simulation seed 6, which was chosen because its daily and multi-day peaks both clear the copies. The steps go from 5-minute minutes, to active hours, to a day × hour raster. It exports `HOUR`.
2. **Rhythm or chance** (`chance.js`). The steps are the Morse scalogram with its cone of influence; each row averaged outside the cone into the spectrum; the two bands; one random-placement copy; and 200 copies (middle 90%). It exports `SPEC` and `COPY_SPEC`.
3. **Many learners** (`many.js`). This part covers 160 learners: the learner of Part 2 plus 159 from `js/data/group.js`. Each spectrum line contracts to a dot at its largest multi-day peak. The dots then form blocks for the one-copy test against a second copy, and the both-peaks test. Finally they stack into family columns. The test compares the learner's peak with the copy's peak in the same band, as `switching_checks.js` does, as the final paper's text now also says (§3.2, §3.3); notes/chance-test-briefing.md records the earlier mismatch. The last family column is "other periods", as in the paper's Figure 3.
4. **Progress against the plan** (`plan.js`). The steps are the plan, the learner's progress, days off the plan, the plan-following copy, and every learner. Progress comes from `workOf()` in `group.js`, where each burst has its own rate and each learner has a speed-up or slow-down trend.

The simulated numbers are computed, not typed. The group is not fitted to the paper's data, and the introductions to Parts 3 and 4 say so. After the audit (`notes/companion-audit.md`, 2026-12-04):
- **Step texts** hold one idea each, about 50–85 words, with few of the paper's numbers. The comparisons with the paper are in tables after Parts 3 and 4 (`#tbl-many`, `#tbl-plan`). Their simulated cells (`data-sim`) are filled by `many.js` and `plan.js` once the group is analysed. The paper's values come from its Table 2 and Section 4.2, and the second-copy rates are 169/321 and 127/248.
- **Technical notes** (`details.math`, KaTeX as in the explainer) follow Parts 2–4. They cover the Morse wavelet and spectrum, the tests and families, and days off the plan.
- **Closing sections:** "What the paper concludes" (`#conclusions`) and "Limitations".
- **Navigation and accessibility:**
  - The section bar uses `js/lib/toc.js`, which is shared with `main.js`.
  - Step animation (2026-12-08): each figure's animated values are `springs` (plot.js), critically damped, so a step reached mid-motion continues at its current speed instead of restarting an ease from rest. The figures use `ptsFig(..., { idle: true })`: `animate` returns whether anything is still moving, and the canvas keeps its last frame otherwise (wake with `api.wake()` on a step change or when data arrive). Part 4's last step had cost 13–18 ms a frame.
  - The step cards are ordinary page text, read in order, so the figures have no live regions. `revealStep` in `plot.js` is now used only by invent-a-learner.
  - The Next buttons get an `aria-label` without the arrows.
- **Canvas labels** are at least 11 px. The period axes carry a rotated "period (log scale)" title (`labelUp` in `plot.js`).
- **Part 3, step 2** jitters dots within their period's row.
- The paper PDF (review version) is at `~/Documents/Research/LAK 2027 – Learning Design & Trajectories/LAK27_paper_626.pdf`. The final version was uploaded on 2026-12-08 to the session's uploads folder (not a durable location); the page follows the final version. It names the authors and the code repository, but the page still calls it "the accompanying paper" until the owner decides otherwise.
- Details from the final version (2026-12-08): the sample (569 = 321 + 248, inclusion rule, about 4% of hours active), the event definition and UTC times (Part 1), the record grid turned to one row per day as in the paper's Figure 1, the waking-hours caveat and the illustrative band (Part 2), the cone and halves in the wavelet note (variance division dropped; energy normalisation is stated as this page's), the merged 5.5- and 7-day share and the unsimulated tests (Part 3), the plan-following copy completing the rest at the last sitting (`progress()` in `hourly.js`), the plan's biggest week, unevenness and last completion (Part 4), the three design revisions and the extra references (Conclusions), and four more limitations.

## Data and analysis

- **Learner data** (`personas.js`, DOM-free):
  - Learners are lists of study blocks, `[startMinute, lengthMinutes]`, over 26 weeks. Minute 0 is Monday 00:00.
  - `binBlocks` turns blocks into `fine` (minutes per 5-minute bin, 52,416 bins) and `daily` (182 days).
  - `builder.sit(start, len, {on, off})` makes sittings that are either broken into bursts or unbroken.
- **The eight learners are study patterns, not personas.** The owner insists on this: no person names, and no he/she.
  - The ids are `regular`, `rota`, `switch`, `growing`, `fading`, `return`, `cram` and `spaced`.
  - Each has `name` (the pattern name), `tagline` (what the learner does) and `read` (what to look for in the scalogram).
  - The `read` texts were checked against the rendered scalograms. **Re-check them if you change any generator.**
  - Generators were made more realistic on 2026-12-03 (`lognorm`, `chance`, `checkin`, jittered on/off bursts, sittings split by short idle gaps): missed slots, colds, late starts, check-ins, a catch-up binge, uneven cram effort. Fading routine and Cramming were reworked the most.
  - `regular` was rewritten on 2026-12-03 to be the shared learner (see the opening section and Part 5). Its scalogram: 30-min spots within sittings, 1-day, 1-week and a strong 4-week band, and a 2-week harmonic of the deadline cycle (the copy uses this as the harmonic example). `simulateOne(id)` builds one pattern identical to its entry in `simulatedLearners()`.
- **Fine CWT** (`js/lib/learner.js`, `fineCWT`):
  - Morlet with ω0 = 6, computed one octave at a time on decimated copies. **Each copy is low-passed in the frequency domain before decimation** (`decimations()`: one FFT of the whole series, then a cosine taper from 0.55 to 0.85 of each level's Nyquist). Plain pairwise averaging aliased the 12-hour harmonic of twice-daily study into a false band near 4 days; it was visible in Changed routine and in the invent-a-learner tool.
  - Rectified power is divided by the local variance (one Gaussian smoothing per octave), then by the time-mean of a **shuffled-sittings baseline**: the same blocks dropped at random times.
  - The display scale is the 99th percentile. A run takes about 330 ms per learner and is cached in `learnerResult`.
  - Also exports `drawFineScalogram`, `drawActivity`, `timeAxis`, `bandDaily`, `FINE_PERIODS` (110 periods), `FINE_TICKS` and `FINE_GUIDES` [1, 24, 168].
- **CSV path** (`js/data/loader.js`): one row per block, `learner_id,timestamp,minutes`. Running `node scripts/export-sample.mjs` writes `data/sessions.csv`. **Re-run it whenever `personas.js` changes**; it currently has 1,807 rows. `js/config.js` holds `DATA_SOURCE`.
- **Shared reel** (`js/lib/reel.js`):
  - `drawReel(ctx, box, {amt, P, ts, vs, span, centres, turnLabel, R0, A, lineWidth, color, lineStride})`. It zooms in over amt 0–0.25, then winds over 0.25–1.
  - `wrapControls(btnId, sliderId, {duration})` runs its own rAF timer, so the button works even while the pts loop is paused. Set `c.wake = () => fig.space.resume()`.
- **Visual style: after Federica Fragapane** (owner's choice, 2026-12-03). The owner rejected two earlier looks: cream + Fraunces + rust ("garbage AI design"), and a cobalt "signal lab" restyle ("so much worse"). Don't invent a new direction; restyle only from a reference the owner gives.
  - **All styling lives in `css/theme.css`**: fonts (via `@import`), page ground, plates, ink, data colours, scalogram scale, hero colours, controls, radius and measure. `style.css` is layout and components only, and the canvases read the same tokens through `theme()` in `plot.js` (fonts included: `--font-ui`, `--font-data`). To restyle, edit or swap `theme.css`.
  - The owner's verdict on the first attempt (warm grey, white plates, faint italic serif labels): "hard to read … the warm gray background is particularly a poor choice". Rules taken from a wider look at her work: a **neutral cool grey ground (#efefef) with charts drawn straight onto it** (no plates); **near-black sans labels** (Archivo, bold names, italic notes) rather than faint serif; Newsreader only for reading text.
  - **Keep one distinct hue per meaning.** A single pink-violet family made data, tool, agree/disagree and the Part 5 clocks look alike, and the owner asked "what happened to the color coding? Why is everything so flat now?" Her plates use several clearly different hues, so the palette does too.
  - Current tokens, taken from her own hues (Behance portfolio: periwinkle against hot pink in the radar/diverging pieces, mint-teal against dusty pink in the bar pieces, wine-red line work, coral accents): periwinkle `--signal` (data), hot pink `--wavelet` (the tool), teal / coral for agree/disagree, matched in strength (owner: agree and disagree count equally, so neither may look fainter; up/down already separates them). Both figures that show the product (Part 2 strip in `drawMatch`, Part 3 slide) use the same two labels, "agree ▲" above and "disagree ▼" below, each in its own colour; the copy no longer says "dark"/"pale", Part 5's four clocks `--r1`–`--r4` in coral, wine, periwinkle and teal, and a ground → pale mint → periwinkle → hot pink → wine scalogram scale (strong = dark). A generic blue/amber/orange recolour in between was rejected as not her style. The hero sits on the same grey ground as the page (`--hero-bg: var(--bg)`), as her usual light-ground work does; an earlier pink ground was rejected as copying one project. Its hairline rows take the four clock hues in bands, short scales at the bottom (`--r1`) to long at the top (`--r4`), and the stretch the pointer lifts fades into the wavelet's hot pink (`--hero-hot: var(--wavelet)`) through a horizontal gradient, so no whole row turns pink.
  - The copy no longer names colours ("orange" etc.): highlighted items use `<span class="sw wavelet">`, so the text stays right when the theme changes.
- The TOC highlight follows scroll position (the last part heading above the top third of the screen) and scrolls the active link into view on phones. `plot.js` redraws all canvases on `document.fonts.ready`.
- **Theme tokens** (`plot.js` `theme()`): `ink`, `muted`, `faint`, `rule`, `paper`, `signal` (data), `wavelet` (the tool), `product`, `agree` (dark), `disagree` (pale), `r1`–`r4` (ramp, short to long rhythms), `accent` (= wavelet), `sans`/`mono` (fonts), `heroHot`, and the `cm` colormap. Dark mode is driven by CSS variables.
- **Buttons keep a fixed width when their label changes** (owner request). Register every button whose text changes with `fixedLabels(btn, [all its labels])` from `plot.js`: it sets `min-width` to the widest label and re-measures after the fonts load and on resize. Currently used for the wrap/unwrap buttons (`reel.js`), Sweep, Show/Hide components, the slide Play/Pause and Part 7's Next. `.btn` is `white-space: nowrap`.
- **Button rows never leave an orphan.** The owner objected to 7 learner tabs wrapping 7 + 1. `.tabs` and the paint presets are a 4-column grid (2 on phones); the Part 7 stepper is a 7-column grid.
- **Curves are drawn smoothly** (owner: "draw curves more smoothly"). `smoothPath(ctx, pts)` in `plot.js` draws a monotone cubic (Fritsch–Carlson) through the points when x increases monotonically and straight segments otherwise; `linePath` and `Pts.CanvasForm.line` both use it, and every canvas uses round joins and caps. Use `smoothPath` for any new hand-drawn curve.
- **Helpers**: `ptsFig` pauses while off-screen, and `canvasFig` is a plain HiDPI canvas. In `main.js`, `lazy(el, init)` initialises each figure as it nears the viewport.

## "Cut the record into equal pieces" (replaced the folded calendar and the learner reel, 2026-12-03)

The owner called "Back on the reel" buggy and pointless. An audit agreed:
- It was a third figure teaching "fold at a period", after Step 1's reel and the folded calendar.
- Its piles threw away *when* sessions happened, which is the thing the article argues for keeping.
- The reel spun while it built, and most of the tape was off screen.

Both figures are now one: `initFold` in `learners.js`, `#fig-fold`.
- **Layout:** the record is cut into pieces of length F, **one row per piece, time running across** (transposed on 2026-12-03 to match the opening figure's "one row per week"; the copy says it is the same layout). Study blocks are drawn exactly from `blocks` (minutes), and a block that runs past the end of a piece wraps to the next row. A right period gives vertical stripes.
- **Controls:** a log slider covers 20 h to 5 weeks, snapped to whole hours below 48 h and whole days above. The presets are 1 day, 1 week, 2 weeks and 4 weeks, and the drawing glides in log steps when F changes.
- **Labels:** hour labels on 1-day pieces; on whole-day pieces of 2+ days, alternate shaded day bands with centred labels; otherwise "+N h" from the piece start.
- **What it shows:** a right length gives flat stripes and a wrong one (23 h, 6 days) tilts them. Drift, like the fading routine slipping later, shows as a slant.
- **Gotcha:** the block-splitting loop must always advance. Rounding once put `pos` exactly on a piece boundary and froze the page. Keep the `Math.max(Fm - pos, 1e-3)` guard.
- **Text:** the bullets under the figure were checked against the rendered pictures for all eight patterns. Re-check them if a generator changes.

## To-do list (owner's latest requests)

1. **(Older request, still open) Use the block-painting idea earlier.** The owner said: "I'm not convinced it's worth this block visualization logic at the very end; it should be used earlier to help explain the basics too." The proposal is a simple 1-D paintable strip of blocks (about 64–128 cells) in Part 4 (Scalograms), for example after "How to read a scalogram". Readers toggle blocks and watch the scalogram update live: regular blocks make a band, a gap makes a hole, a speed-up makes a slant. Use the abstract `cwt.js` (see how `wavelets.js` builds its teaching scalograms).
2. **Verify everything** in the browser at desktop and mobile (375 px) widths, and check the console for errors.
3. **Update README.md** for any new or removed figures.

## Owner's standing directives (keep all of these)

- No persona names or gendered pronouns for learners; describe them as learning patterns.
- No "lap" or "balance point" wording from Step 2 onward. Fourier is taught through test-wave matching. Keep the Wrap-it reel, which the owner likes and asked to reuse.
- Pin test waves to the left edge.
- No redundant captions: nothing that restates slider values, what the canvas already labels, or what the next paragraph says. The live captions on the sine wave, Fourier sum, wavelet and slide figures were removed for this; the sine wave keeps a static screen-reader-only caption, the slide and scalogram captions keep only what isn't drawn (thin vs thick line; the hover hint), and the fold caption shows just the pattern's description (its name is already in the menu). Canvases are `aria-hidden`, so a figure's static figcaption is its screen-reader description: keep one.
- Learners are tracked over weeks, with patterns from minutes to weeks, shown on log period axes.
- Scrolly figures must animate between steps.
- **Copy is concise, academic and clear** (owner, 2026-12-03: "remove all nonsense like 'a clock you can draw'… none of this cutesy language"). No metaphors or chatty asides ("clock", "reel", "pile", "island", "flame", "hole", "payoff", "fatal", "oracle", "For the curious", "Let's", "Your turn", "invent", "sandbox"). Use the standard terms: rhythm, period, time scale, harmonic, localised patch, sloping band, vertical streak, gap, cone of influence, linear / logarithmic axis. Imperatives are fine for interactions ("Select the pulse target"). Maths stays optional in `<details class="math">`, now titled "Mathematical note:" / "Technical note:". Script-drawn text follows the same rule: canvas labels, the reel buttons (Wrap / Unwrap / Continue), the pattern taglines and reads in `personas.js`, and the Part 7 step text in `learners.js`.
- **Terms are unified** (instructional-design pass, 2026-12-03): one "match score" for Fourier, wavelet and scalogram (agree/disagree measured from the mean in both); wavelets are labelled by period, not scale (slider "Wavelet period", "60 ticks"); "ticks" is defined at the start of Part 2; Part 2's sub-steps are numbered 2.1–2.5 so "Step" refers only to stepped figures. Amplitude and scalogram colour are defined as regularity, not amount of study. Keep these consistent in new copy.
- Current headings: 1 Sine waves · 2 Fourier analysis (2.1–2.5: wrapping a signal around a circle, comparison with a test wave, scanning all periods, components that are not visible, harmonics; then the limitation of the Fourier transform) · 3 The wavelet · 4 The scalogram (reading a scalogram) · 5 Nested time scales · 6 Rhythms in study records (scalograms of the eight patterns; disengagement and return) · 7 Constructing a study pattern (last step "All controls") · Limitations · Further reading. The section notes above still use some older names (Wrap it up, Echoes, Clocks within clocks, Your turn, Free play) for the same figures.
- No generic "AI" styling (see Visual style above).
- Lay out at phone width with no horizontal scroll.
- Don't publish.

## Recent changes, for context

- 2026-12-03, evening: a "companion to the paper" restructure was tried, then reverted at the owner's request. Their reason: "it's so hard to follow now without the foundational material". That version moved the analysis to the paper's 56-day hourly coding and Morse wavelet, rewrote the patterns, and added Parts 8–9 (chance copies, progress against the plan). It is kept in git as the tag `companion-v1` (its own README and HANDOFF are in that commit); `git show companion-v1:js/figures/paper.js` prints a file from it. The site was restored to its state before that change, rebuilt from the 19:45 local Time Machine snapshot plus the replayed instructional-design edits, and checked against the 20:45 snapshot. The owner then chose a **separate companion page** linked from the explainer, built one step at a time with review, reusing the figures in `companion-v1` (`paper.js`, `hourly.js`).

- 2026-12-03 instructional-design pass (owner approved all six audit items): colour/amplitude meaning; gap explanation; unified terms; one learner and one layout throughout; Fourier phase and synthesis prose compressed (the `#fig-ft` figure is kept, since the owner asked for it); worked example, predictions and the exercise; a goals sentence in the intro, the log axis introduced in Part 4, and the Summary. The sine-wave figure is now in days ("one period = 1 day").

- The echo curve was switched to an analytic pile size, because the earlier curve rang badly.
- The leave-figure lines are now averaged over a week. Before, Sunday sittings caused spikes and put the marker on the wrong learner.
- Parts were renumbered: Clocks within clocks is 5, Learners 6 and Your turn 7. The table of contents has a "Time scales" link.
- Reel sliders could move without redrawing. The cause: `ptsFig`'s pause-when-off-screen observer read only the *first* queued visibility entry, so after a fast scroll or a contents-bar jump a visible figure could stay paused, and only the play buttons (which call `wake`) still worked. It now reads the newest entry, and `wrapControls` also wakes the figure on slider input.
- The Part 2 reels (Wrap it, Echoes) now wind tape only up to just after the last bump (`REEL_TS`). The flat tail to tick 180 used to trace a stray arc under the pile.
- Buttons in a controls row sit together ahead of the sliders (Step 3: Sweep + Clear curve; Step 4: Sweep + Reveal), so a wrap never leaves a button on its own line.
