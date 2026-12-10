# SH consultation context verification

Tracking: [PROD-2872](https://linear.app/gentoo/issue/PROD-2872/repair-sh-consultation-greeting-history).
Verification date: December 10, 2026 (KST). Merge requires user approval.

## Causes and repair boundaries

1. Both Imweb SDKs treated every nonempty `idx` query value as a product ID.
   Imweb board views and editors also use `idx`, so they entered the product
   greeting flow. SH's existing Boot Config HOME override mitigates this today.
2. Previously stored automatic product greetings could be restored for 24 hours
   and suppress the configured consultation greeting. The prior backend repair
   excluded exactly two such replies while preserving all 1,120 original rows.
3. The console inquiry notification hook had been removed. The prior backend
   notification restoration is already deployed; this SDK change does not alter it.

This change fixes the shared Imweb product-ID resolver used by both desktop and
modal SDKs. A `bmode` parameter or `t=board` identifies board context. Board IDs
are excluded before requesting Boot Config, and chat routes use HOME with no
product ID. Ordinary product URLs retain PRODUCT_DETAIL and their original IDs.
Admin overrides retain their existing priority. Other platform SDKs are unchanged.

## Customer complaint comparison

| Complaint | Before evidence | Verified result and scope |
| --- | --- | --- |
| Closed bubble changes to product recommendations after opening a post | Original console request 217, November 26 | Live collapsed consultation bubble verified on 62 desktop URLs; no product wording |
| Open chat shows product wording instead of SH's greeting | November 26 photo and December 10 follow-up photos | Live opened chat verified on the same 62 desktop URLs; configured SH greeting appears |
| Desktop differs from mobile | Original request | Desktop 62/62 and narrow viewport 34/34 passed; actual imweb-modal bundle selected at 390px |
| Existing visits remain wrong after the earlier fix | December 10 follow-up and production reproduction | Prior two-row history repair verified by API and same reproducing browser tab; photographed customer visitor ID was not captured |
| Request unanswered since November 26 | December 4 follow-up | Prior inquiry notification restoration deployed; 61 notification service/renderer tests and one snapshot passed again |
| Repeated requests since July | Original request | Shared classification fix replaces reliance on per-shop board exceptions; approval and rollout remain pending |

## Validation

- Live desktop: both `injurypro.imweb.me` and `injurypro.co.kr`, 18 home/menu
  routes plus one representative article in each of 13 board sections per domain,
  62 URLs total. Checked the closed floating text and opened chat on every URL.
- Narrow viewport: 390x844, all 31 routes on the Imweb domain plus custom-domain
  home, list and article, 34 URLs total. Desktop user agent, actual modal SDK;
  this is responsive-browser coverage, not a physical Samsung device test.
- SDK classes: 319 discovered/regression URLs through both real entry classes,
  638 proposed-SDK cases. Before: 514 board-ID misclassifications; after: zero.
  No Boot Config overrides were applied in this classification comparison.
- Actual CDN bundles versus locally compiled proposed production bundles:
  316 baseline and 316 proposed cases passed their respective expected behavior.
  Proposed bundles send HOME and null item ID before Boot Config overrides.
  All requests were mocked locally; no production dialogue writes occurred.
- Read-only current production Boot API: 319/319 URLs returned the configured
  consultation floating text and greeting with the proposed HOME/null input.
- Eight real-product controls across baseline/proposed and desktop/modal kept
  PRODUCT_DETAIL and the product ID.
- SDK suite: 95/95 tests, after compiling the development bundles required by
  the existing build-contract tests. Both affected production bundles compiled
  with no unreplaced API environment variables. Generated bundles are not part
  of this source PR; the existing merge workflow rebuilds them.

Menu routes: `/`, `/index`, `/service`, `/15`, `/16`, `/17`, `/20`, `/21`, `/22`,
`/30`, `/33`, `/19`, `/18`, `/contact`, `/32`, `/26`, `/31`, `/24`.

## Limitations and rollout

- The real site's writing action returned “작성 권한이 없습니다.” Editor access
  is not verified. The original editor URL and view/write/new-post variants are
  covered by the SDK and Boot API checks without submitting or editing posts.
- Individual historical posts behind every pagination page were not all opened.
  All menu sections and their representative article routes were opened. The
  shared parser does not depend on article contents or a particular post ID.
- The customer's own device, authenticated editor session, and refresh result
  have not been observed. No email or Slack message was sent in this follow-up.
- The source fix is not merged or deployed. Main merges automatically build and
  deploy this repository to the production SDK CDN. Obtain user approval first,
  then verify both CDN bundles and repeat live view/editor checks available to us.
