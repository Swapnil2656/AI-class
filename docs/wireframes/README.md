# MarketPulse — Low-Fidelity Wireframes

> Milestone 1 deliverable (Task 00). Layout and content only — no colours, fonts or final styling.
> Every element maps to a requirement in [traceability.md](../traceability.md). Elements shown only
> to some roles are marked *(role)*. On phones (< 768 px) the sidebar collapses into a ☰ menu and
> multi-column grids stack into one column.
>
> **Visual design (2026-12-11):** the high-fidelity reference for colours, type and the Dashboard,
> Companies and Company Details screens is the Claude Design canvas "MarketPulse UI redesign"
> (https://claude.ai/artifact/TUgCnZ35Xfhfo1x8Rd5FMC). Theme tokens live in
> `client/src/styles/index.css`; see decisions.md, change log 2026-12-11.

**Shared app shell** (every page after login):

```
┌──────────────┬──────────────────────────────────────────────────────────────┐
│ MarketPulse  │  [Page title]                         🔔 3   Priya (Rep) ▾    │
│──────────────│──────────────────────────────────────────────────────────────│
│ ▸ Dashboard  │                                                              │
│ ▸ Companies  │                                                              │
│ ▸ Contacts   │                     page content                             │
│ ▸ Leads      │                                                              │
│ ▸ Campaigns  │                                                              │
│ ▸ Tasks      │                                                              │
│ ▸ Users (Adm)│                                                              │
└──────────────┴──────────────────────────────────────────────────────────────┘
Menu items are filtered by role (architecture.md §3.6). User menu: Profile · Log out.
```

---

## 1. Login

```
┌────────────────────────────────────────────┐
│               MarketPulse                  │
│   Build. Analyze. Prioritize. Convert.     │
│                                            │
│   Email     [____________________________] │
│   Password  [____________________________] │
│             ⚠ Invalid email or password    │
│                                            │
│             [        Log in        ]       │
│   No account? Register                     │
└────────────────────────────────────────────┘
```
- Field errors under each input; server error shown above the button.
- Register page uses the same card: Name, Email, Password, Confirm password.

## 2. Dashboard

```
┌───────────┬───────────┬───────────┬───────────┐
│ Companies │ Contacts  │ Leads     │ High-int. │
│   128     │   342     │   87      │   14      │
├───────────┼───────────┼───────────┼───────────┤
│ Active    │ Converted │ Conv.     │ Revenue   │
│ campaigns │ leads     │ rate      │ pipeline  │
│   3       │   12      │  13.8 %   │ ₹ 42.5 L  │
└───────────┴───────────┴───────────┴───────────┘
┌─────────────────────────┐ ┌─────────────────────────┐
│ Leads by status   (bar) │ │ Companies by industry   │
│ ▇▇ ▇▇▇ ▇ ▇▇ ▇ ▇▇ ▇      │ │            (donut)      │
└─────────────────────────┘ └─────────────────────────┘
┌─────────────────────────┐ ┌─────────────────────────┐
│ Monthly leads    (line) │ │ Campaign performance    │
│ ╱╲__╱‾‾╲_╱              │ │ targeted / enquiries /  │
│ J F M A M J J A S O N D │ │ converted        (bar)  │
└─────────────────────────┘ └─────────────────────────┘
┌─────────────────────────┐ ┌─────────────────────────┐
│ Top high-intent         │ │ Rep performance (Adm/SM)│
│ ABC Jewellery     92 ●  │ │ Rep   Leads  Conv  Value│
│ Gold Craft        85 ●  │ │ Amit   20     5   ₹8 L  │
└─────────────────────────┘ └─────────────────────────┘
```
- Numbers are scoped to the viewer's role; widgets a role cannot see are hidden.

## 3. Companies list

```
[ 🔍 Search companies…        ]                         [ + Add company ] (Adm/SM)
Industry [All ▾]  Location [All ▾]  Size [All ▾]  Status [All ▾]  Intent [All ▾]
┌────────────────────┬───────────┬──────────┬────────┬──────────┬─────────┬────────┐
│ Company            │ Industry  │ Location │ Size   │ Revenue ⇅│ Intent ⇅│ Status │
├────────────────────┼───────────┼──────────┼────────┼──────────┼─────────┼────────┤
│ ABC Jewellery      │ Jewellery │ Mumbai   │ Medium │ ₹ 40 Cr  │ 80 High │Prospect│
│ Gold Craft Pvt Ltd │ Jewellery │ Jaipur   │ Large  │ ₹120 Cr  │ 55 Med  │Customer│
│ …                  │           │          │        │          │         │        │
└────────────────────┴───────────┴──────────┴────────┴──────────┴─────────┴────────┘
Showing 1–20 of 128                                 ‹ Prev  1 [2] 3 … 7  Next ›
```
- Search is debounced; filters, sort and page live in the URL.
- Row click opens Company Details. Empty, loading and error states replace the table body.

## 4. Company details

```
ABC Jewellery  · Prospect · Medium · Assigned: Priya          [Edit] [Archive] (Adm)
abcjewellery.com · Mumbai, India · Jewellery · 120 employees · ₹40 Cr
┌──────────────────────────────────────┐
│ Intent score  80  ● High             │
└──────────────────────────────────────┘
[ Contacts | Leads | Activity | Intent breakdown ]
───────────────────────────────────────────────────────────────────────────
Activity (tab)
  Today
   🏠 Homepage visit          /             10:02
   📄 Product page visit      /product      10:04
   💰 Pricing page visit      /pricing      10:06
   ⬇ Brochure download       brochure.pdf  10:07
   ✉ Contact form submitted  /contact      10:12
  Yesterday …                                         [ Load more ]

Intent breakdown (tab)
  Event               Count  Points  Subtotal
  Homepage visit        1      5        5
  Product page visit    1     10       10
  Pricing page visit    1     20       20
  Brochure download     1     15       15
  Contact form          1     30       30
  Repeat visit          0     10        0
  Total (max 100)                       80
```

## 5. Leads

```
Status [All ▾]  Assignee [Me ▾] (SM/Adm)  Company [All ▾]           [ + New lead ]
┌──────────────────────┬────────────────┬────────────┬────────────┬──────────┬────────┐
│ Lead                 │ Company        │ Contact    │ Status     │ Value    │ Follow │
├──────────────────────┼────────────────┼────────────┼────────────┼──────────┼────────┤
│ ERP for 3 stores     │ ABC Jewellery  │ R. Sharma  │ Qualified  │ ₹ 6 L    │ 12 Dec │
│ Website enquiry      │ Gold Craft     │ A. Verma   │ New        │ ₹ 3 L    │  —     │
└──────────────────────┴────────────────┴────────────┴────────────┴──────────┴────────┘

Lead detail (side panel)
  Status [Qualified ▾]   Assignee [Priya ▾] (SM/Adm)   Value [₹ 6,00,000]
  Next follow-up [12 Dec 2026]                 [ Save ]  [ + Follow-up task ]
  Notes
   • 10 Dec, Priya — Demo scheduled with CEO
   [ Add a note…                                   ] [ Add ]
```

## 6. Campaign details

```
Jewellery ERP — Q1 Push  · Active · 1 Jan – 31 Mar · by Meera     [Edit] (MM/Adm)
Target: Jewellery · India · Intent ≥ 60 · Medium, Large · Goal: 10 conversions
┌──────────┬──────────┬───────────┬───────────┬───────────┐
│ Targeted │ Contacts │ Enquiries │ Converted │ Conv. rate│
│   24     │   61     │    9      │    4      │  16.7 %   │
└──────────┴──────────┴───────────┴───────────┴───────────┘
[ Audience | Performance ]
Audience
  Matching companies (not yet added)            Current accounts
  ☐ Gold Craft   Jaipur  Large  72              ABC Jewellery   80   [Remove]
  ☐ Shree Gems   Surat   Medium 64              …
  [ Add selected ]
```

## 7. Tasks

```
[ Pending (5) | Overdue (2) | Completed ]                          [ + New task ]
┌───┬───────────────────────────────┬───────────────┬──────────┬────────────┬────────┐
│   │ Task                          │ Related to    │ Due      │ Status     │        │
├───┼───────────────────────────────┼───────────────┼──────────┼────────────┼────────┤
│ ☐ │ Call R. Sharma about demo     │ ABC Jewellery │ Today    │ Pending    │ ✎      │
│ ☐ │ Send proposal                 │ Lead: ERP…    │ 9 Dec ⚠  │ Overdue    │ ✎      │
└───┴───────────────────────────────┴───────────────┴──────────┴────────────┴────────┘
☐ = mark complete. Overdue rows highlighted. Assignee picker only for SM/Adm.
```

## 8. Notifications

```
Bell dropdown (top bar)                 Notifications page
┌─────────────────────────────────┐     [ Mark all read ]
│ ● ABC Jewellery is now High     │     ● ABC Jewellery reached High intent   2 min
│ ● New lead assigned: ERP for…   │     ● New lead assigned to you            1 h
│   Task due soon: Call R. Sharma │       Lead "Send proposal" → Proposal     Yesterday
│            View all ›           │       Campaign "Q1 Push" hit its target   2 days
└─────────────────────────────────┘     ‹ Prev  1  2  Next ›
● = unread. Clicking a notification marks it read and opens the related record.
New notifications arrive live (Socket.IO) and show a toast.
```
