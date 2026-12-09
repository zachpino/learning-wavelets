# Audit of the companion page (companion.html)

Audited on 2026-12-04, at commit `4ef25bb`. The checks were made in the browser at desktop width and at 375 px, in light and dark mode. They cover all four parts and all 18 steps.

The audit covers four areas: learning content, data literacy, accessibility, and communication support. Findings are ranked by priority. **High** means it can mislead a reader or block access. **Medium** means it weakens understanding. **Low** means polish. Each finding names where it occurs and suggests a fix.

## What already works

- **No sudden switches.** Every figure builds each step from the marks of the step before. The through-line runs from the record, to the spectrum, to chance, to the group, to the plan, and each part starts from what the previous part ended with.
- **Encoding does not rely on hue alone.** Pass and fail are shown by filled and open dots. Learner and copy differ in both hue and lightness. Every figure has a legend or direct labels.
- **Computed numbers.** Simulated numbers are computed, not typed, and the paper's figures sit beside them.
- **Accessibility basics are in place:**
  - native buttons, with visible keyboard focus;
  - a skip link and `lang="en"`;
  - canvases hidden from screen readers, with an `sr-only` caption for each figure;
  - step text in a live region (`aria-live="polite"`);
  - reduced motion respected;
  - no horizontal scroll at 375 px;
  - dark mode renders correctly.
- **Contrast.** Body text (ink on paper) is 15.7:1. Muted text is 6.5:1, and the learner hue is 4.9:1.

---

## High priority

### H1. A filled dot can be read as "this learner has a rhythm" (data literacy)
**Where:** Part 3, steps 2–4.
**Problem:** The test with one copy is noisy for any single learner. A second copy "passes" 48% of the time. The paper stresses that its results hold for the group, not for individual learners. The page never says this. Readers may conclude that each filled dot is a learner with a rhythm and each open dot is one without.
**Fix:** Add to step 2 or 3: "One copy decides each comparison, so a single dot is close to a coin toss. The evidence is the share of filled dots across the group, compared with the second copies." Optionally cite the paper's strict per-learner count: 41% and 32% of learners showed no rhythm.

### H2. Simulated numbers sit beside the paper's without saying the group is not fitted (data literacy)
**Where:** Part 3, step 1 onward, and Part 4, step 5.
**Problem:** "All learners are simulated" appears once, in the introduction. Elsewhere, simulated figures and paper figures are placed side by side, for example "74% … in the paper, 72%". Readers can take this as a replication. The fact that the group "is not fitted to the paper's data" appears only in code comments and HANDOFF.
**Fix:** In Part 3, step 1, add: "The group is simulated to illustrate the method; it is not fitted to the paper's data, and its numbers are not a replication." In Part 4, say that the weekly estimates of the plan are invented (see M4).

### H3. Part 2 and Part 3 use different comparisons without saying so (data literacy)
**Where:** Part 2, step 5, against Part 3, step 2.
**Problem:** Part 2 compares the learner's peak with the copies *at the same period* (the band). Part 3 compares the learner's largest multi-day peak with the copy's *largest multi-day peak*, wherever it falls. That is the rule the paper's code uses (see `notes/chance-test-briefing.md`). A careful reader will see two rules and not know why.
**Fix:** In Part 3, step 2, add a sentence such as: "Unlike the band in Part 2, this compares the two largest peaks wherever they fall in the band." Settle the wording with the co-authors first, so the companion matches the revised paper.

### H4. An inaccurate statement about the 7-day family (content accuracy)
**Where:** Part 3, step 5: "In the paper, the 7-day family had the largest chance count subtracted, so its small net share means that weekly peaks were barely more common than chance."
**Problem:** The net 7-day share was small only for degree learners (7%). For non-degree learners, 7 days was the *most common* family (36%).
**Fix:** "… so a small net 7-day share, as among degree learners (7%), means that weekly peaks were barely more common than chance, not that they were rare."

### H5. On phones, the new step text appears off-screen after Next (accessibility, usability)
**Where:** Every figure.
**Problem:** The step text sits above the figure and the Next button below it. At 375 × 812, the distance from the step title to the Next button is greater than the screen height in 12 of 18 steps (727–995 px). Pressing Next changes text the reader cannot see. A screen reader announces it, but a sighted reader must scroll up after every step and back down to the button.
**Fix:** Pick one of these:
- After Next or Back, scroll the step title into view when it is off-screen (`scrollIntoView({block: 'nearest'})`);
- move the buttons between the text and the canvas on narrow screens;
- shorten the step text (see M1).

The first fix is the smallest. The explainer's stepped figures share the same layout, so the fix could go into both pages.

### H6. Labels in the pink "above chance" colour fail text contrast (accessibility)
**Where:** Part 2, step 5: the "24 h" and "7.1 d" labels drawn in the wavelet colour.
**Problem:** The contrast is 3.66:1 on paper, below the 4.5:1 that WCAG 1.4.3 requires for text at 11 px.
**Fix:** Draw the label text in ink and keep the coloured filled dot as the marker, or use a darker shade of the colour for text only.

---

## Medium priority

### M1. The step texts are long, and the reader must look back and forth between text and figure (learning content)
**Where:** Most steps. Many run to 90–112 words, for example Part 1, step 1; Part 2, step 1; and Part 3, steps 1 and 5. Part 4, step 5 runs to about 130 words.
**Problem:** Each step asks the reader to hold a paragraph in mind while watching the figure change below it. The paper's numbers, cited in the middle of sentences, add load. This also causes H5.
**Fix:** Keep each step to one idea in about 60 words or fewer. Move the comparisons with the paper into a short table after each figure (see C2). Move method details into optional maths blocks (see M3).

### M2. Terms are used without being defined (learning content, data literacy)
**Where:**
- "octave" (Part 2, step 1);
- "95th percentile", "middle 90%" and "median" (Part 2, step 5);
- "sign test" (Part 3, step 3);
- "net of chance" (Part 3, step 5);
- "degree and non-degree learners" (first used in Part 3, step 1, and never introduced);
- "weighted by estimated time" (Part 4).

**Fix:**
- Introduce the paper's two groups once in the introduction: learners who passed one of three courses, as degree or non-degree learners.
- Give each statistical term a short definition the first time it appears, for example: "the 95th percentile: the value that 95% of the copies fall below".
- Explain the sign test in one sentence, or put it in a maths block.

### M3. Maths in the body text breaks the page's own convention (learning content)
**Where:** Part 2, step 1: "generalized Morse wavelet (γ = 3, β = 20) … six periods per octave".
**Problem:** The explainer keeps parameters and formulas in optional `<details class="math">` blocks. The companion has none, and puts γ and β in the main text, where they mean nothing to most readers.
**Fix:** Say "a generalized Morse wavelet, similar in shape to the Morlet wavelet" in the step text. Add a maths block after each figure:
- **Part 2:** γ, β, periods and normalisation (power divided by variance, averaged outside the cone, scaled to sum to 1).
- **Part 3:** the comparison rule and the families' limits.
- **Part 4:** the definition of days off the plan.

### M4. The plan's weekly estimates are invented, and the page doesn't say so (data literacy)
**Where:** Part 4, step 1. The text says the plan "rises faster in weeks with more estimated work". The weekly minutes (`PLAN_WEEKS`) are illustrative values, not the courses' estimates.
**Fix:** Add "The weekly estimates here are illustrative; the paper uses each course's own."

### M5. "Days off the plan" doesn't say that being ahead also counts (data literacy)
**Where:** Part 4, step 3.
**Problem:** The measure averages the absolute gap, so a learner ahead of the plan is "off" by the same amount as one behind it. "The days between" leaves this implicit, and readers may assume that off the plan means behind.
**Fix:** Add "ahead of or behind the plan".

### M6. Several dots at the same position look like one dot (data literacy)
**Where:** Part 3, step 2.
**Problem:** The peaks fall on the 39 analysed periods, so many learners share a row and some dots overlap exactly. The figure under-shows how many learners peak at common periods.
**Fix:** Add a small vertical jitter within each period's row, or note that dots can overlap.

### M7. The period axis doesn't say it is logarithmic (data literacy)
**Where:** The spectrum panels in Parts 2 and 3.
**Fix:** Add "(log scale)" to the axis or panel title, as in the paper's captions.

### M8. Some information exists only in the canvas (accessibility)
**Where:**
- Part 3, step 5: the count and the net difference for each family appear only as canvas labels.
- Part 3, step 2: the spread of the peaks across the band.

**Problem:** Screen-reader users and anyone who can't make out the small labels miss them.
**Fix:** After Part 3, add a small data table (or a `<details>` with a table) giving learners, second copies and the net count for each family, plus the test results. The same table serves C2.

### M9. There is no closing summary and no limitations (learning content)
**Problem:** The page ends with Part 4 and the colophon. There's no synthesis of the three research questions, no statement of the paper's stance that departing from the plan isn't a risk signal, and no limitations. The explainer itself ends with "Limitations". The relevant limitations are:
- the paper's choices of window, burst definition and thresholds;
- the group-level nature of the results;
- the simulation.

**Fix:** Add a short final section, "What the paper concludes, and what it cannot show", in four or five sentences, with links back to each part.

---

## Low priority

### L1. Small canvas labels (accessibility)
Axis and tick labels are 10 px. They pass contrast at 6.5:1 but are hard to read on phones. Consider 11 px as a minimum for axis labels.

### L2. The copies' band has low graphical contrast (accessibility)
The band of copies is filled at 14% ink with no edge, so its boundary is faint. That boundary is the key graphic in Part 2, step 5. Stroking its edges with a thin line, or raising the fill slightly, would bring it closer to WCAG 1.4.11's 3:1 for meaningful graphics.

### L3. Live-region announcements (accessibility)
All four stage regions are filled by JavaScript when the page loads, and some screen readers announce live regions filled at load. Each Next also re-announces 60–130 words. Consider setting `aria-live` only after initialisation. Shorter steps (M1) would also make the announcements shorter.

### L4. "↺ Start again" (accessibility)
Screen readers read the arrow symbol aloud. Adding `aria-label="Start again"`, or hiding the symbol with `aria-hidden`, avoids this.

### L5. No section navigation (communication)
The explainer has a "Sections" bar; the companion has none. Add the same bar with its four parts, and the summary once M9 is added.

### L6. No deep links to the explainer (communication)
"Cone of influence", "scalogram" and "spectrum" are used as known concepts, but the only link is to the explainer's top. Link the first mention of each term to its section of the explainer (`index.html#scalogram`, `#fourier`).

### L7. Labels and names (communication)
- The strip of active hours in Part 4 has no label in the chart; the text explains it, but the chart doesn't.
- On narrow screens the "between" column of Part 3 is labelled "other". Use one name.

### L8. No prompts to predict (learning content, optional)
The explainer's approach invites readers to predict before revealing. One or two prompts before key steps would turn the steps into checks of understanding, for example: "Before the next step: will the copy keep the daily peak?" (Part 2, step 4).

---

## Suggested order of work

1. **Accuracy and misreading:** H4, H1, H2, H3, M4 and M5. These are text changes.
2. **Access:** H6, H5 and M8.
3. **Load and structure:** M1, M2, M3 and M9, with C2 (a table comparing the simulation and the paper after Parts 3 and 4).
4. **Polish:** the remaining low-priority items.

### C2: a table comparing the simulation and the paper (supports M1, M2 and M8)
After Parts 3 and 4, add a small table with these columns: measure, simulated group, paper (degree), paper (non-degree). The step text then stays short, readers can scan the comparisons, and screen readers get the numbers in a structured form.

---

## Status

Fixed in the commit after `4ef25bb`:

- **H1, H3:** Part 3, step 2 now says that the test compares the two largest peaks, unlike the band of Part 2. It also says that one dot says little about one learner, and the evidence lies in the share across the group.
- **H2:** The introductions to Parts 3 and 4 say that the group is simulated, is not fitted to the paper's data, and is not a replication.
- **H4:** The 7-day sentence now names degree learners (7%).
- **M4, M5:** Part 4 says that the weekly estimates are illustrative, and that days off the plan count both ahead and behind.
- **H6:** The peak labels in Part 2 are drawn in ink. The filled dot still marks a peak above the band.
- **H5:** After Back or Next, `revealStep` (in `js/lib/plot.js`) scrolls the step heading back into view when it is off-screen. This is used in all four figures on the companion page, and in the explainer's two stepped figures (events, and constructing a learner).

Also in that commit: Part 4's curves now use `smoothPath`.

Fixed in the next commit:

- **M1:** The step texts are 49–84 words, down from 56–130. The comparisons with the paper are in tables.
- **C2, M8:** Tables after Parts 3 and 4 compare the simulated group with the paper's two groups. They include the per-family results as net counts and net shares.
- **M2:** The introduction defines degree and non-degree learners. Percentile, median and net count are explained where they first appear, and the sign test is explained in a technical note.
- **M3:** Technical notes follow Parts 2, 3 and 4. γ and β are no longer in the step text.
- **M6:** The dots in Part 3, step 2 are spread within their period's row.
- **M7:** The period axes carry the title "period (log scale)".
- **M9:** New closing sections: "What the paper concludes" and "Limitations".
- **L1:** Canvas labels are at least 11 px.
- **L2:** The copies' band has edge lines.
- **L3:** The live regions are silent until a figure's buttons are first used.
- **L4:** The Next and Back buttons have names without arrows.
- **L5:** A section bar was added.
- **L6:** The introduction links to the explainer's sections. A `#cone` anchor was added to the explainer.
- **L7:** Part 4's strip has a label, and the last family column is "between" at every width.

**Not done:** L8 (prompts to predict). The wording for H3 matches the final paper (2026-12-08), which now describes the test peak to peak.

**2026-12-08:** the four companion figures and the explainer's events figure are now scroll-driven (`scrollySteps`), at the owner's request. H5 and L3 no longer apply to them: the step cards are page text, with no buttons and no live regions. `revealStep` remains in invent-a-learner.
