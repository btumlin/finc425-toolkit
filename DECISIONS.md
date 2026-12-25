# Decisions

Choices made where the build spec was silent or left room. The spec wins over anything here.

## Answer key

- **Row 6 is a rounding difference, not a disagreement.** At full precision the duration-only price is 84.46635, which the app shows as **84.4664**. The key's 84.4663 comes from multiplying by the already rounded -4.1581%. The test checks both routes.
- The known slide errors listed in the spec follow the spec's table: -3.75% (Module 7, slide 45), 7349.4513 (Module 7, slide 34), and averages labeled per quarter (Module 2, slide 7).

## Finance

- **Yield to worst includes put dates**, because row 16 does. The page says that a put is the investor's choice.
- **Binomial callable bond**: rates jump at once to one of two levels, and the price is the probability-weighted average of the two values with no extra discounting. This is what matches rows 24 to 26.
- **Short sale margin** is the class version: equity posted divided by the value of the shares owed. Profit and dividends owed are shown but do not change the margin.
- **Margin on a stock purchase** ignores accrued loan interest. Interest only affects the return, as in rows 41 and 42.
- **Futures margin calls** refill the account to the initial margin. The margin amounts are sample values.
- **Realized yield** assumes one rate change right after purchase, with coupons reinvested at the new yield. It is quoted as periodic rate x m.
- **Regression variances** use n - 1.
- **Duration table**: price, yield, coupon and maturity can be solved on the Bond price page. The full table itself is not run backwards. The "Estimate a price change" view does solve for duration, convexity or the change.
- Fractional periods are not supported when pricing: years x payments per year must be a whole number. Solving for maturity can return a fraction.

## App

- **Charts** are one shared component built on D3's scale and shape modules. That gives the draggable points, on-line labels and projector sizes the spec asks for.
- **Links** use the part after `#`, so GitHub Pages needs no redirect setup.
- **Explainers are drawn live, not stored as video.** All five load only when played, are 14 to 16 seconds, silent and captioned, and take their numbers from `src/finance/`. With reduced motion on, they step instead of playing.
- **Concept cards, prospect theory, practice and the worksheet maker** do not use the inputs/results/Present layout where it would make no sense.
- **"Hidden in slides"** tags risk-adjusted yields, yield-implied default probability, the CDS payout and the binomial callable bond. Practice topics from that material are grouped under the same tag.
- "Show work" updates a moment after the chart while dragging, so the chart stays smooth.
- Concept cards and quiz questions were written for this app. No slide text or images are included, and `.gitignore` blocks `.pptx` and `.pdf` files.
