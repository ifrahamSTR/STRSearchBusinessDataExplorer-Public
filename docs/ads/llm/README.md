# STRSearch Ads Data Explorer: text version

Plain-text copy of the public figures behind the interactive site (built 2026-12-08 06:03). The site draws everything with JavaScript, so tools that only download HTML see an empty page. This folder holds the same numbers as text. Live site: https://ifrahamstr.github.io/STRSearchBusinessDataExplorer-Public/ads/

## Files

| File | What it is |
|---|---|
| README.md | This summary: definitions, scenarios, coverage tables, reconciliation |
| deals.csv | 4,428 deals (pseudonymised D-####), every field decoded into words, path level in all six scenarios |
| campaigns.csv | 41 Meta campaigns with ad set and ad counts |
| ads-data.json | The full public data as pure JSON (compact arrays; column names in `cols`, labels in `codes`) |

Public build: deals and Meta objects use stable aliases (D-####, C##, S###, A####). No e-mails, click IDs, URLs or personal names. Real IDs exist only in the private build.

## What this is

A reconstruction of Meta ads attribution for Pipedrive deals. It asks how far each paid-Meta deal can be traced to a campaign, ad set, ad, click ID and referral URL, using Pipedrive fields, GHL contacts (linked by a unique e-mail match) and exact name matching to Meta objects. The explorer re-reads the notebook's decisions; it does not re-run matching. Nothing was written to Pipedrive (0 production writes).

## Source population

| Item | Count |
|---|---|
| Pipedrive deals (all) | 25,038 |
| GHL contacts | 30,312 |
| Meta campaigns / ad sets listed / ads | 41 / 100 / 1,349 |
| Working population: paid-Meta deals (UTM or CRM source) | 4,428 |
|   marked by UTM | 2,587 |
|   marked by CRM source | 2,957 |
|   marked by both | 1,116 |
| Deals matched to a GHL contact by unique e-mail | 3,827 |
| Deals with no e-mail match in GHL | 601 |

Every percentage below uses the working population of 4,428 deals unless stated.

## Definitions

- **Field**: one of five attribution values per deal: Campaign ID, Ad Set ID, Ad ID, Click ID, Referral URL. 22,140 deal x field decisions in all.
- **Entry level**: the strictest scenario in which a value is connected: 0 = Already in Pipedrive; 1 = High approval group; 2 = Medium approval group; 3 = High/Medium tier held by the 6.2 guardrails; 4 = Review tier (weak or uncorroborated); 5 = Review-only suggestion (fuzzy / bottom-up); 6 = No candidate.
- **Path level**: how far a deal's trail reaches in a scenario: Full chain to the ad; Campaign + ad set; Campaign only; Click ID / URL only; Not traced. 'Traced' means campaign or deeper.
- **Evidence basis**:
  - Already in Pipedrive: stored on the deal before this work, never overwritten.
  - Observed: a stable Meta ID or click ID read from the deal's own fields or referral URL.
  - Inferred via contact: an ID read on the GHL contact, linked to the deal only through a unique e-mail match.
  - Inferred by name: a campaign, ad set or ad name matched to a Meta object. Names can be reused or renamed.
  - Ambiguous: sources disagree, or a name fits several objects. Held for review, never assigned.
  - Missing: no usable evidence at all for this field.
  - Suggested (review only): a fuzzy or bottom-up suggestion. Not an accepted ID.
- **Tiers** High / Medium / Review are the notebook's proposed rules, not calibrated probabilities.

## Scenarios (nested: each contains the previous one)

| Scenario | Rule | Notebook source |
|---|---|---|
| **S0** Pipedrive today | Only values already stored on the deal. Nothing recovered. | 6.3 Before |
| **S1** Approve High only | Existing values + proposals in the High approval group. | 6.3 Projected High only |
| **S2** Approve High + Medium | Existing values + every proposed field (High and Medium) that passed the 6.2 guardrails. | 6.2 / 6.3 Projected High + Medium |
| **S3** Confidence tiers only | Every High or Medium candidate from the 6.1 tier rules, before the 6.2 proposal guardrails. | 6.1 High + Medium |
| **S4** All consistent candidates | Every consistent candidate, including the Review tier (name-only, uncorroborated, rejected-date). | 5.20 Consolidated coverage |
| **S5** Candidates + review queues | Adds fuzzy and bottom-up suggestions as review-only possibilities. Not accepted IDs. | 5.19 / 5.21 queues |

A value is connected in scenario s when its entry level <= min(s, 4). S5 adds review-only suggestions (entry level 5), which are never counted as traced.

## Coverage by field and scenario (deals with the value connected)

| Field | S0 | S1 | S2 | S3 | S4 | S5 |
|---|---|---|---|---|---|---|
| Campaign ID | 0 (0.0%) | 628 (14.2%) | 2,071 (46.8%) | 2,071 (46.8%) | 3,800 (85.8%) | 3,800 (85.8%) |
| Ad Set ID | 0 (0.0%) | 121 (2.7%) | 860 (19.4%) | 863 (19.5%) | 1,992 (45.0%) | 1,992 (45.0%) |
| Ad ID | 0 (0.0%) | 33 (0.7%) | 774 (17.5%) | 774 (17.5%) | 1,515 (34.2%) | 1,515 (34.2%) |
| Click ID | 0 (0.0%) | 29 (0.7%) | 1,159 (26.2%) | 1,404 (31.7%) | 3,362 (75.9%) | 3,362 (75.9%) |
| Referral URL | 474 (10.7%) | 474 (10.7%) | 1,312 (29.6%) | 1,567 (35.4%) | 1,950 (44.0%) | 1,950 (44.0%) |

S5 equals S4 here because suggestions are not counted as connected. Notebook cross-check (5.20 consolidated, candidates only): Campaign ID 3,800, Ad Set ID 1,992, Ad ID 1,515, Click ID 3,362, Referral URL 1,650. Referral URL in S4 counts existing values plus candidates so the scenarios stay nested; the notebook's candidate-only referral figure is 1,650.

## Path level by scenario (deals)

| Path level | S0 | S1 | S2 | S3 | S4 | S5 |
|---|---|---|---|---|---|---|
| Full chain to the ad | 0 (0.0%) | 33 (0.7%) | 774 (17.5%) | 774 (17.5%) | 1,515 (34.2%) | 1,515 (34.2%) |
| Campaign + ad set | 0 (0.0%) | 88 (2.0%) | 86 (1.9%) | 89 (2.0%) | 477 (10.8%) | 477 (10.8%) |
| Campaign only | 0 (0.0%) | 507 (11.4%) | 1,211 (27.3%) | 1,208 (27.3%) | 1,808 (40.8%) | 1,808 (40.8%) |
| Click ID / URL only | 474 (10.7%) | 213 (4.8%) | 198 (4.5%) | 198 (4.5%) | 289 (6.5%) | 289 (6.5%) |
| Not traced | 3,954 (89.3%) | 3,587 (81.0%) | 2,159 (48.8%) | 2,159 (48.8%) | 339 (7.7%) | 339 (7.7%) |

### Traced to a campaign or deeper

| Group | n | S0 | S1 | S2 | S3 | S4 | S5 |
|---|---|---|---|---|---|---|---|
| All deals | 4,428 | 0.0% | 14.2% | 46.8% | 46.8% | 85.8% | 85.8% |
| Qualified | 4,268 | 0.0% | 14.2% | 47.1% | 47.1% | 86.1% | 86.1% |
| Won | 186 | 0.0% | 8.1% | 27.4% | 27.4% | 78.0% | 78.0% |

Won deals trace to a campaign less often than the average deal in every scenario that recovers values (S1 to S4).

## Where the evidence comes from (campaign field)

| Evidence basis | Deals | Share |
|---|---|---|
| obs | 137 | 3.1% |
| contact | 1,954 | 44.1% |
| name | 1,709 | 38.6% |
| amb | 3 | 0.1% |
| miss | 46 | 1.0% |
| sugg | 579 | 13.1% |

Campaign decision status (notebook): Exact name evidence only 1,709, GHL and name agreement 1,084, GHL evidence only 870, Unresolved 474, Direct Pipedrive evidence 137, Cross-source conflict - review 131, Internal ID conflict - review 23.

## Campaign ranking: which campaigns gain most (S2 proposal vs S4 all candidates)

| Campaign | Name | Deals S2 | Deals S4 | Won S2 | Won S4 |
|---|---|---|---|---|---|
| C22 | Call Funnel: VIDEOS - Direct Response - Launch OS | 256 | 1363 | 13 | 66 |
| C35 | 6/26 Test - Call Funnel: VIDEOS | 434 | 455 | 12 | 12 |
| C33 | 5/21/26 Refresh - Launch OS | 391 | 410 | 14 | 16 |
| C13 | [Lead Magnet] Airbnb Data Basics (COLD) | 315 | 369 | 0 | 3 |
| C21 | Call Funnel: Direct Response - Launch OS | 26 | 228 | 0 | 13 |
| C20 | [Lead Magnet] Airbnb Data Basics (Real Estate) | 201 | 211 | 0 | 0 |
| C40 | 7/20 Thunderdome - Launch OS | 159 | 206 | 5 | 6 |
| C09 | (LAL) VSL for High-Growth Founders | 0 | 93 | 0 | 9 |
| C07 | VSL for High-Growth Founders - v2 | 0 | 91 | 0 | 7 |
| C31 | 2.0Call Funnel: VIDEOS - Direct Response - Launch OS | 66 | 77 | 1 | 2 |
| C23 | [Lead Magnet] STR Tax Loophole - Launch OS | 50 | 65 | 1 | 1 |
| C04 | oSS: US: MF: 30-60: Interests: B-roll: Angle 2 | 48 | 49 | 3 | 3 |

Rankings depend on whether name-only matches are accepted: the largest gains come from deals whose only evidence is an exact name match.

## Roadmap status (from the site)

Notebook sections 2-5 done; 6.1-6.3 done; 6.4 in progress; 7 and 8 not started. Spend and ROAS are not established (no Meta spend in the notebook); Airbyte metadata is outside the analysis.

## Reconciliation

78 of 78 build checks match the notebook outputs.

| Group | Check | Value |
|---|---|---|
| Meta reference | Ad set master size | 203 |
| Meta reference | Ad sets linked to several campaigns | 0 |
| Meta reference | Ad sets only known from the Ads tab | 103 |
| Meta reference | Campaigns: records / unique names / ambiguous names | [41, 40, 1] |
| Meta reference | Ad Sets: records / unique names / ambiguous names | [100, 82, 13] |
| Meta reference | Ads: records / unique names / ambiguous names | [1349, 377, 287] |
| Snapshot | Ledger rows (deal x field) | 22140 |
| Snapshot | Working deals | 4428 |
| Snapshot | Evidence rows | 4428 |
| Population | Pipedrive deals in extract | 25038 |
| Population | Paid Meta via UTM | 2587 |
| Population | Paid Meta via CRM source | 2957 |
| Population | Paid Meta via both | 1116 |
| Population | Working population = UTM or CRM | true |
| Population | Deals with a GHL contact ID | 0 |
| Population | Deals with a stored Campaign ID | 0 |
| Population | Deals with a stored Ad Set ID | 0 |
| Population | Deals with a stored Ad ID | 0 |
| Population | Deals with UTM campaign | 4390 |
| Population | Deals with UTM content | 1948 |
| Population | Deals with Keyword | 373 |
| Population | Deals with a stored Referral URL | 474 |
| Model | Hierarchy holds in every confirmed scenario (child connected => parent connected) | 0 |
| Model | No unknown Meta IDs in candidates | 0 |
| Scenarios | Campaign ID: existing / High / Medium | [0, 628, 1443] |
| Scenarios | Campaign ID: candidates | 3800 |
| Scenarios | Campaign ID: hold / unresolved | [1883, 474] |
| Scenarios | Campaign ID: 6.1 tiers H/M/R/U | [628, 1443, 1883, 474] |
| Scenarios | Ad Set ID: existing / High / Medium | [0, 121, 739] |
| Scenarios | Ad Set ID: candidates | 1992 |
| Scenarios | Ad Set ID: hold / unresolved | [1177, 2391] |
| Scenarios | Ad Set ID: 6.1 tiers H/M/R/U | [123, 740, 1174, 2391] |
| Scenarios | Ad ID: existing / High / Medium | [0, 33, 741] |
| Scenarios | Ad ID: candidates | 1515 |
| Scenarios | Ad ID: hold / unresolved | [744, 2910] |
| Scenarios | Ad ID: 6.1 tiers H/M/R/U | [33, 741, 744, 2910] |
| Scenarios | Click ID: existing / High / Medium | [0, 29, 1130] |
| Scenarios | Click ID: candidates | 3362 |
| Scenarios | Click ID: hold / unresolved | [2344, 925] |
| Scenarios | Click ID: 6.1 tiers H/M/R/U | [29, 1375, 2099, 925] |
| Scenarios | Referral URL: existing / High / Medium | [474, 0, 838] |
| Scenarios | Referral URL: candidates | 1650 |
| Scenarios | Referral URL: hold / unresolved | [638, 2478] |
| Scenarios | Referral URL: 6.1 tiers H/M/R/U | [157, 1101, 655, 2515] |
| Scenarios | Campaign ID: all-candidate scenario = 5.20 consolidated | 3800 |
| Scenarios | Ad Set ID: all-candidate scenario = 5.20 consolidated | 1992 |
| Scenarios | Ad ID: all-candidate scenario = 5.20 consolidated | 1515 |
| Scenarios | Click ID: all-candidate scenario = 5.20 consolidated | 3362 |
| Proposal | Proposed fields | 5702 |
| Proposal | Deals with a proposal | 2071 |
| Proposal | Proposed High / Medium | [811, 4891] |
| Proposal | Proposal snapshot file 02 = ledger proposals | 5702 |
| Proposal | Review package coverage file 01 | {"Campaign_ID": [0, 3800, 628, 1443, 1883, 474], "AdSet_ID": [0, 1992, 121, 739, 1177, 2391], "Ad_ID": [0, 1515, 33, 741 |
| Proposal | Exception reasons (6.3) | {"AdSet_ID + Conflict or ambiguous evidence": 45, "AdSet_ID + Insufficient confidence": 1129, "AdSet_ID + Missing Ad Set |
| Recovery | Campaign status (5.12) | {"Exact name evidence only": 1709, "GHL and name agreement": 1084, "GHL evidence only": 870, "Unresolved": 474, "Direct  |
| Recovery | Campaign confidence (5.13) | {"Review - exact name only": 1671, "Medium - GHL ID within 1 day": 854, "Medium - GHL and name agreement": 589, "High -  |
| Recovery | Ad set status (5.15) | {"Unresolved": 1763, "GHL ID evidence": 1317, "Campaign unresolved": 628, "Name-based recovery": 552, "Direct Pipedrive  |
| Recovery | Ad status (5.16) | {"Parent unresolved": 2436, "GHL ID evidence": 1318, "Unresolved": 474, "Name-based recovery": 164, "Direct Pipedrive ID |
| Recovery | Click ID sources (5.20) | {"GHL": 3333, "Unresolved": 925, "Conflict - review": 141, "Both agree": 21, "Pipedrive": 8} |
| Recovery | Referral URL sources (5.20) | {"Unresolved": 2515, "GHL": 1493, "Conflict - review": 263, "Pipedrive": 155, "Both agree": 2} |
| Identity | Matched to a GHL contact | 3827 |
| Identity | No GHL contact match | 601 |
| Identity | Contact-to-deal timing (5.7) | {"Within 1 day": 2979, "1-7 days": 53, "Deal precedes GHL by 0-1 day / simultaneous": 39, "Over 90 days": 369, "7-30 day |
| Recovery | Click conflicts on deals | 141 |
| Recovery | Referral URL conflicts on deals | 263 |
| Recovery | Hierarchy conflicts (5.18) | 0 |
| Recovery | Ad set candidates without a creation date (5.18) | 1279 |
| Queues | Scope review deals | 850 |
| Queues | Scope review flags | {"meta_review": 16, "direct_meta_evidence": 16, "ghl_meta_evidence": 672, "name_evidence": 324} |
| Queues | Scope evidence combinations | {"0 + 0 + 1 + 0": 511, "0 + 0 + 0 + 1": 147, "0 + 0 + 1 + 1": 160, "1 + 0 + 0 + 0": 13, "1 + 0 + 0 + 1": 3, "0 + 1 + 0 + |
| Queues | Fuzzy suggestions (5.19) | {"ad": [4, 10, 96.15], "adset": [35, 84, 97.76], "campaign": [578, 1608, 95.32]} |
| Queues | Bottom-up review (5.21) | {"Previous conflict - review": 72, "Conflicting evidence": 22} |
| Queues | Queue sizes (6.3) | [850, 617, 94] |
| Queues | Scope queue does not overlap the working population | 0 |
| Population | GHL contacts | 30312 |
| Population | GHL paid Meta contacts | 6277 |
| Population | GHL uncertain contacts | 275 |
| Population | GHL contacts with fbclid field | 3346 |

## Caveats

- Counts are for the December snapshots (Meta lookups 6 Dec, CRM extracts 7 Dec 2026); production must recheck live values.
- Won, qualified and deal value come from the Pipedrive extract as a lookup only.
- The 850 out-of-scope deals are a separate population and are not in these tables.
