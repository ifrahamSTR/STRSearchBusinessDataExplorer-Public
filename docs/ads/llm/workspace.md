# STRSearch Attribution Workspace: text version

Plain-text copy of the public figures behind `workspace.html` (built 2026-12-11 03:17; sheets read 2026-12-11 after the deterministic fill-up execution (10,818 cells read back)). The page draws everything with JavaScript, so tools that only download HTML see an empty page. This folder holds the same numbers.

Public build: Meta objects use aliases C## (campaign), S### (ad set), A#### (ad); the real IDs are not here. No e-mails, contact IDs, click IDs, URLs or personal names. Sheet-row numbers refer to `Copy of GHL_Contacts`.

## Files

| File | What it is |
|---|---|
| workspace.md | This summary |
| workspace-decisions.csv | The 22 open GHL decisions: candidates by alias and name, replaced 11 Dec decisions, sheet-row ranges |
| workspace-pipedrive.csv | The new Pipedrive clusters |
| workspace-data.json | The full public workspace data (JSON); Meta objects are indices into the `refs` of `../data/ads-data.js` (see also `ads-data.json` here) |

For the Ads Explorer (deal-level reconstruction, 8 Dec snapshot) see `README.md`, `deals.csv`, `campaigns.csv` in this folder.

## What this is

Meta ads attribution recovery in three steps. **Meta** is the reference (campaign -> ad set -> ad, 41 campaigns, 203 ad sets, 1,349 ads). **GHL** (30,312 contacts) is cleaned first, in `Copy of GHL_Contacts` only (the raw `GHL_Contacts` tab, Meta and Pipedrive are never written). **Pipedrive** (4,428 deals of interest) then receives GHL's cleaned values through an e-mail left join; that handover happens after GHL is complete and Carson approves. Nothing here has been written to Pipedrive.

A Meta ID is only ever written when it exists in Meta; an existing valid value is never replaced; a contact with contradictory attribution is held as a whole.

## 1. GHL: where we started and where we are

Coverage is shown on two bases: all 30,312 contacts, and the 7,537 contacts with Meta ad evidence (a Meta ID in the copy, a Meta ID or Meta object name in their own fields with a decision pending, or a paid Meta source tag). The 22,523 contacts with no Meta evidence are organic or another channel, not missing attribution.

| Parameter | Original (raw GHL tab) | Now (cleaned copy) | Coverage, all contacts | Coverage, contacts with Meta ad evidence | Deterministic proposal (not written) |
|---|---|---|---|---|---|
| fbclid | 3,337 | 7,638 | 25.2% | 98.0% (7,386 / 7,537) | – |
| Campaign ID | 838 | 6,163 | 20.3% | 81.8% (6,163 / 7,537) | +7 |
| Ad Set ID | 231 | 4,846 | 16.0% | 64.3% (4,846 / 7,537) | +1,047 |
| Ad ID | 852 | 4,871 | 16.1% | 64.6% (4,871 / 7,537) | – |

## 2. How we got here (cells written, by method)

| Method | When | fbclid | Campaign | Ad set | Ad | Cells | Contacts |
|---|---|---|---|---|---|---|---|
| Previously validated recoveries (P001, before 10 Dec) | before 10 Dec | 0 | 1,047 | 1,047 | 1,047 | 3,141 | 1,047 |
| fbclid extracted from the contact's own landing page | 10 Dec | 4,301 | 0 | 0 | 0 | 4,301 | 4,301 |
| Campaign / Ad Set / Ad IDs written in the landing page or UTM values | 11 Dec | 0 | 3,751 | 2,974 | 2,828 | 9,553 | 4,125 |
| Parent IDs from the Meta hierarchy | 11 Dec | 0 | 147 | 224 | 0 | 371 | 370 |
| Invalid IDs corrected (workflow IDs, corrupted ad set series) | 11 Dec | 0 | 380 | 370 | 0 | 750 | 725 |
| Ad names unique inside a verified ad set | 11 Dec | 0 | 0 | 0 | 144 | 144 | 144 |

Total 18,260 cells in 6,216 unique contacts. A contact can gain cells from several methods. P001 = values from the previously validated Pipedrive combination, applied before 10 Dec. The 11 Dec execution wrote 10,818 cells to 4,838 contacts and read every cell back.

## 3. What remains (reassessed 2026-12-12)

Manual workload: 40 clusters / 418 fill groups (10 Dec plan) -> 76 decisions over 2,622 contacts (11 Dec) -> **22 decisions over 1,568 contacts**, plus **1,054 contacts that resolve deterministically** (1,047 Ad Set IDs, 7 Campaign IDs) and are **not written yet** (awaiting approval).

How a level is resolved: every Meta chain (campaign -> ad set -> ad) must agree with the valid IDs already in the row, exist on the contact's creation date, and match each level's UTM name. Ad sets without a Meta name are matched only through a name that at least 2 other contacts with independently known IDs showed next to that ad set. A level is deterministic only if its evidence pattern passed a leave-one-out back-test (>= 100 predictions, 0 wrong). Later visits, contradictions and ambiguous mappings are kept separate.

### Clusters (every contact in exactly one)

| Cluster | Status | Description | Contacts | With Meta evidence |
|---|---|---|---|---|
| R01 | R | Deterministically recoverable — awaiting approval to write | 1,054 | 1,054 |
| M01 | M | One Meta object fits — requires manual approval | 560 | 560 |
| X01 | X | Several Meta objects still fit — insufficient evidence | 496 | 496 |
| X02 | X | Later visit: object created after the contact | 276 | 276 |
| X03 | X | Contradictory attribution (stale names, conflicting IDs) | 236 | 236 |
| D01 | D | All three IDs valid in the copy | 4,845 | 4,845 |
| D02 | D | Valid in the copy as far as the evidence goes | 47 | 47 |
| N01 | N | No ID and no UTM name | 22,489 | 17 |
| N02 | N | UTM name not in Meta | 309 | 6 |

Status: R deterministic (not written), M one Meta object fits (needs approval), X insufficient or contradictory, D completed, N nothing to recover.

### The 22 open decisions (most contacts first)

| # | Contacts | Level | Kind | UTM name | Why | Candidates (alias name) | Replaces |
|---|---|---|---|---|---|---|---|
| N01 | 276 | * | later | – | Later visit: object created after the contact |  | Q004, Q010, Q021, Q022, Q024 |
| N02 | 264 | campaign | pick | Call Funnel: VIDEOS - Direct Response - Launch OS | Several Meta objects still fit — pick one or leave blank | C22 Call Funnel: VIDEOS - Direct Response - Launch OS; C23 [Lead Magnet] STR Tax Loophole - Launch OS; C24 4/3/26 Refresh - Call Funnel:  Direct Response - Launch OS; C25 4/3/26 Refresh - Call Funnel:  Direct Response - Launch OS (+6 more) | Q001 |
| N03 | 236 | * | contra | – | Stale names and contradictory attribution |  | Q001, Q010, Q011, Q026, Q031 |
| N04 | 164 | campaign | approve | VSL for High-Growth Founders - v2 | One Meta object fits all evidence — approve or reject | C07 VSL for High-Growth Founders - v2 | Q005 |
| N05 | 163 | campaign | approve | (LAL) VSL for High-Growth Founders | One Meta object fits all evidence — approve or reject | C09 (LAL) VSL for High-Growth Founders | Q006 |
| N06 | 113 | campaign | approve | instagram-link-in-bio-airbnb-data-guy | One Meta object fits all evidence — approve or reject | C04 oSS: US: MF: 30-60: Interests: B-roll: Angle 2 | Q008 |
| N07 | 66 | adset | pick | Direct Response - VIDEO Lookalike - Launch OS | Several Meta objects still fit — pick one or leave blank | S152 (no name in Meta); S153 (no name in Meta) | Q013 |
| N08 | 60 | campaign | pick | Call Funnel: Direct Response - Launch OS | Several Meta objects still fit — pick one or leave blank | C21 Call Funnel: Direct Response - Launch OS; C24 4/3/26 Refresh - Call Funnel:  Direct Response - Launch OS | Q015 |
| N09 | 54 | adset | pick | Direct Response - VIDEO Warm - Launch OS | Several Meta objects still fit — pick one or leave blank | S080 (no name in Meta); S082 (no name in Meta); S151 (no name in Meta); S152 (no name in Meta) (+1 more) | Q017 |
| N10 | 41 | adset | approve | Direct Response - VIDEO Broad - Launch OS | One Meta object fits all evidence — approve or reject | S151 (no name in Meta) | Q009 |
| N11 | 25 | campaign | approve | bianchis-aha-moment | One Meta object fits all evidence — approve or reject | C35 6/26 Test - Call Funnel: VIDEOS | Q029 |
| N12 | 25 | campaign | approve | Real Estate - VSL for High-Growth Founders | One Meta object fits all evidence — approve or reject | C19 Real Estate - VSL for High-Growth Founders | Q028 |
| N13 | 22 | campaign | approve | (Cold) VSL for High-Growth Founders | One Meta object fits all evidence — approve or reject | C14 (Cold) VSL for High-Growth Founders | Q032 |
| N14 | 15 | adset | pick | 7/20 Thunderdome - Broad | Several Meta objects still fit — pick one or leave blank | S197 (no name in Meta); S200 (no name in Meta) | Q034 |
| N15 | 14 | adset | pick | 7/20 Thunderdome - Lookalike | Several Meta objects still fit — pick one or leave blank | S199 (no name in Meta); S200 (no name in Meta) | Q035 |
| N16 | 10 | campaign | pick | 2.0 Call Funnel: Direct Response - Launch OS | Several Meta objects still fit — pick one or leave blank | C28 4/27 Refresh - Launch OS; C32 2.0 Call Funnel: Direct Response - Launch OS | Q037 |
| N17 | 7 | campaign | pick | 4/27 Refresh - Launch OS | Several Meta objects still fit — pick one or leave blank | C22 Call Funnel: VIDEOS - Direct Response - Launch OS; C23 [Lead Magnet] STR Tax Loophole - Launch OS; C28 4/27 Refresh - Launch OS | Q043 |
| N18 | 6 | campaign | pick | 4/3/26 Refresh - Call Funnel:  Direct Response - Launch OS | Several Meta objects still fit — pick one or leave blank | C23 [Lead Magnet] STR Tax Loophole - Launch OS; C24 4/3/26 Refresh - Call Funnel:  Direct Response - Launch OS; C25 4/3/26 Refresh - Call Funnel:  Direct Response - Launch OS | Q044 |
| N19 | 3 | campaign | approve | Call Funnel: VIDEOS - Direct Response - Launch OS - Copy | One Meta object fits all evidence — approve or reject | C35 6/26 Test - Call Funnel: VIDEOS | Q049 |
| N20 | 2 | campaign | approve | We Wanna Buy Your Airbnb ([name]'s targeting) | One Meta object fits all evidence — approve or reject | C10 We Wanna Buy Your Airbnb ([name]'s targeting) | Q056 |
| N21 | 1 | campaign | approve | 5/21/26 Refresh - Launch OS | One Meta object fits all evidence — approve or reject | C33 5/21/26 Refresh - Launch OS | Q067 |
| N22 | 1 | campaign | approve | [Lead Magnet] STR Tax Loophole - Launch OS-1.5 | One Meta object fits all evidence — approve or reject | C29 [Lead Magnet] STR Tax Loophole - Launch OS-1.5 | Q072 |

Kinds: `approve` = one Meta object fits, approve or reject; `pick` = several objects fit, pick one or leave blank; `later` = Meta object created after the contact (a later visit); `contra` = stale names or contradictory attribution, decided contact by contact.

## 4. Pipedrive: e-mail join of the cleaned GHL values onto 4,428 deals (analysis only)

3,827 deals match a GHL contact by e-mail, 601 do not; 0 match several contacts, 0 have conflicting GHL attribution, 40 share an e-mail with another deal, 52 have a GHL contact created after the deal. Pipedrive's own Campaign / Ad Set / Ad / Click ID fields are blank in every deal.

| Parameter | Pipedrive own fields | Previous Explorer basis | GHL join, actual | + deterministic GHL proposals | + manual GHL approvals |
|---|---|---|---|---|---|
| fbclid | 0 | – | 3,493 (78.9%) | 0 | 0 |
| Campaign ID | 114 | 3157 | 3,171 (71.6%) | 1 | 40 |
| Ad Set ID | 103 | 3106 | 2,479 (56.0%) | 491 | 40 |
| Ad ID | 11 | 3062 | 2,500 (56.5%) | 0 | 35 |

"GHL join, actual" uses only values already in the cleaned copy. Proposals are not written.

### New Pipedrive clusters (regenerated around the remaining gaps)

| Cluster | Category | Deals | Won | Description |
|---|---|---|---|---|
| C01 | C | 2,478 | 77 | Complete from GHL (Campaign, Ad Set and Ad) |
| P01 | P | 492 | 18 | Completes with the deterministic GHL proposals (Task 1, not written) |
| P02 | P | 345 | 18 | Waits on a GHL decision without a single candidate (pick, later visit, contradiction) |
| P03 | P | 71 | 5 | Waits on a GHL approval (one Meta object fits) |
| G01 | G | 1 | 0 | GHL to Campaign — no deeper evidence in GHL |
| G02 | G | 1 | 1 | GHL to Ad Set — no deeper evidence in GHL |
| I01 | I | 36 | 0 | No GHL contact with the deal's e-mail — previous Explorer value only |
| I02 | I | 30 | 0 | GHL to Campaign; deeper level only in the previous Explorer basis |
| I03 | I | 19 | 3 | Previous Explorer value only — GHL contact has no Meta ID |
| U01 | U | 565 | 18 | No GHL contact with the deal's e-mail and no Meta evidence |
| U02 | U | 353 | 24 | GHL contact without a Meta ID or open decision (no paid Meta evidence) |
| U03 | U | 37 | 22 | GHL contact created after the deal, no Meta ID |

Categories: C complete from GHL, P waits on GHL decisions, G GHL as far as it goes, I needs investigation, U no paid Meta evidence.

Previous combinations P001-P130: 30 no longer needed, 24 partly resolved, 76 unchanged.

## How to read the JSON

`workspace-data.json` keys: `completeness` (per parameter: orig, before, written, current, meta_*), `methods`, `evidence`, `decisions` (the 11 Dec queue, 76), `reassess` (summary, decisions = the 22 current ones, clusters, old, backtest), `pd` (summary, clusters, old), `meta` (per Meta object: GHL contacts now, written 11 Dec, repeated-name count), `executed`, `checks`. Meta objects in `cands` / `meta` are indices into `refs` of `ads-data.json` (`refs.camp / adset / ad`, row = alias, name, ...).
