---
title: "Briefing: how the RQ1 test is described"
---

**Status (2026-12-08): resolved.** The final version of the paper describes the test peak to peak (§3.2, §3.3, Figure 1 caption).

**Summary.** The paper's text describes the RQ1 test differently from how the analysis code runs it.

- **The text** says a learner's peak is compared with **the same period** in their random-placement copy (§3.2, §3.3, §4.1).
- **The code** compares the learner's **biggest peak in a band with the copy's biggest peak in the same band** (peak to peak).

The results are correct for the test the code runs, so the fix is wording only.

**What the code does** (`switching_checks.js`, `run()`, lines 65–139).

- **Rhythmic** (72% / 81%): the learner's maximum over 48–200 h (2–8 days on the grid) against the copy's maximum over the same band; ties dropped, sign test against one half.
- **Multiple** (47% / 58%): the same for the daily (18–32 h) and multi-day bands; a second copy judged the same way gives the chance rate (20% / 25%).
- **Families** (232 → 169, 200 → 127; Figure 3): peak to peak for the learners and for the second copy alike.

**Why the wording matters.** Under the rule the text describes, a rhythm-free copy beats another well over half the time: the peak is a maximum and the reference a single value, so chance is about *K*/(*K*+1) for *K* roughly independent values in the band. In an independent simulation, the same-period rule gave chance rates of 74–93% (multi-day) and 50–66% (both peaks), against 45–53% and 13–26% for peak to peak. The paper's second-copy rates (52.6%, 51.2%; 20%, 25%) fit peak to peak. As written, a reviewer could question the 50% null, and the text would not reproduce Table 2.

**Suggested changes**

- **§3.2:** "…each peak is tested only against the same period in a copy…" → "…each band's biggest peak is compared with the biggest peak in the same band of a copy of the learner's own data, whose power grows with period in the same way." Keep the next sentence about longer periods being favoured.
- **§3.3:** "…if their multi-day peak exceeds the same period in their random-placement copy" → "…if their biggest multi-day peak exceeds their random-placement copy's biggest multi-day peak"; change "both their daily and multi-day peaks exceed their copy" in the same way.
- **§4.1:** "larger than the same period in the learner's random-placement copy" → "larger than the biggest multi-day peak in the learner's random-placement copy". Consider adding the measured chance rate: "against 50% expected by chance (53% and 51% for a second copy)".
- **Dominant rhythm share (§3.3, §4.1):** this measure does compare at the same period (lines 89–105), as the text says. Make that explicit ("counting each peak only where it exceeds the copy at that period") to separate it from the test above.
- **Abstract, Table 2, §5 and Figure 3:** no change needed.

**To confirm:** that the paper's numbers came from a run of these functions (the file's comments describe a Node run of `spectraSync` and `run`).
