# ContextFence — Complete Beginner Windows Setup Guide (Own Accounts, From Zero)

> **Built for:** Someone on a **Windows 10 / Windows 11 laptop** who knows **nothing about this project yet** and will use **their own two email accounts** to set everything up from scratch and record the demo video.  
> **Total setup time:** ~45–60 minutes active clicks (+ waiting for Atlassian's background Notion sync before recording).  
> **Coding needed:** **Zero.** You will only click in Chrome/Notion and optionally copy-paste 3 short Windows commands to claim a free Atlassian Enterprise test site.

---

## First — What Is This Project? (Read This 60-Second Overview!)

Before clicking anything, here is the simple story of **ContextFence**:

1. **The Problem:** Companies connect third-party tools like **Notion** into **Atlassian Jira / Rovo (Teamwork Graph)** so employees can search everything in one place. If someone accidentally clicks **"Share"** on a confidential Notion page (like an upcoming Finance Budget), Jira/Rovo search starts showing that secret page to the wrong people — and admins don't catch it until data leaks.
2. **What ContextFence Does:** ContextFence is a **Jira app** that lets an Admin register **3 test Notion pages** (`1 Shared` + `2 Confidential`) and test what **two real users** can actually see:
   - **User A (You as Admin)** can see all 3 pages.
   - **User B (You in a second Chrome profile as a Restricted Reviewer)** should see ONLY the Shared page, and must **NOT** see the 2 Confidential pages.
3. **Why 2 Browser Profiles (`2 Email Accounts`):** ContextFence **never fakes or impersonates another user** (for security). Each person clicks **`Run my access test`** inside their own logged-in Jira session.
4. **What Happens in the Demo Video:**
   - **Cycle 1 (`PASS`):** User B sees only the Shared handbook → ContextFence marks it **`PASS`**.
   - **The Mistake (`ACL Drift`):** User A shares the Finance Budget page with User B in Notion.
   - **Cycle 2 (`FAIL` Caught!):** User B clicks **`Run my access test`** again → ContextFence catches that User B can now see the restricted Finance page and flashes **`FAIL` (`UNEXPECTED_DOCUMENT_ACCESS`)**, showing the before/after diff in **`Regression History`**.

```text
  [Notion Workspace]                       [Atlassian Jira + ContextFence]
  1. ORG-SHARED-01   (Everyone)     --->   Admin sees all 3     -> PASS
  2. FIN-RESTRICTED-01 (Private -> Shared in Cycle 2!)
                                    --->   Reviewer Cycle 1     -> PASS (Hidden)
                                    --->   Reviewer Cycle 2     -> FAIL (LEAK CAUGHT!)
  3. ENG-RESTRICTED-01 (Private)    --->   Reviewer always      -> PASS (Hidden)
```

---

## Step 1 — Set Up Tools & 2 Chrome Profiles on Windows (`10 min`)

### 1.1 Pick Your Two Own Email Addresses

Use **two separate email accounts you own** (for example, `yourname.work@gmail.com` and `yourname.test2@gmail.com` — Gmail works best, and avoid `+alias` addresses since Notion/Atlassian treats separate Gmail addresses most reliably):

- **Email 1 (`Account A — Admin`)**: Owns the Atlassian site & Notion workspace.
- **Email 2 (`Account B — Restricted Reviewer`)**: Plays the non-admin employee who should NOT see restricted pages.

### 1.2 Install Required Windows Apps

1. **Google Chrome** (`https://www.google.com/chrome/`).
2. **OBS Studio (Screen Recorder):** Download free from `https://obsproject.com/`.
   - **IMPORTANT FOR WINDOWS:** Do **not** use Xbox Game Bar (`Win + G`) to record — Game Bar stops/hides video when you switch between two Chrome profile windows! OBS records your whole screen cleanly.
3. **Optional video trimmer:** Windows 11 includes **Microsoft Clipchamp** (start menu search `Clipchamp`) if you want to trim pauses at the end.

### 1.3 Create Two Color-Coded Chrome Profiles (`So Accounts Never Mix!`)

1. Open Chrome → click the **small circle Profile icon** (top-right, next to the 3 dots) → click **`+ Add`** → **`Continue without an account`** (or sign in with Email 1).
   - Name: **`CF Profile A - Admin`**
   - Pick a **Green or Blue** browser theme color (judges immediately recognize Profile A!).
   - Check **`Create desktop shortcut`**.
2. Click the Profile icon again → **`+ Add`**:
   - Name: **`CF Profile B - Reviewer`**
   - Pick an **Orange or Red** browser theme color (judges immediately see when you switch to the Restricted Reviewer!).
   - Check **`Create desktop shortcut`**.
3. Inside **both** Chrome windows:
   - Press **`Ctrl + Shift + B`** to hide the bookmarks bar (looks super clean on video).
   - Click the top-right 3-dot menu → set **Zoom = `110%`** so text is crisp at `1920x1080`.

> _(Shortcut Note: If your friend already gave you pre-configured Jira/Notion test logins instead of using your own emails, log in to Chrome Profile A & B with those logins, jump straight to **Step 9**, and skip Steps 2–8!)_

---

## Step 2 — Get an Atlassian Jira Site with Rovo & Notion Connector (`10 min`)

> **Important Rule:** Atlassian's **Free Jira plan** does **not** include the Notion Connector / Teamwork Graph. To get Notion Connector for **`$0`** using your own Email 1, use **Method A** (recommended, free 90-day Enterprise site, zero credit card) OR **Method B** (browser-only Jira Standard/Premium trial).

### Method A (Recommended — Free 90-Day Atlassian Enterprise Demo Site via 3 Commands)

No coding or downloading repo files needed — this just tells Atlassian Developer Tools to create your free 90-day test site with Jira + Rovo + Notion Connector pre-enabled:

1. Install **Node.js v22 LTS** on Windows from `https://nodejs.org/` (pick the **LTS `22.x`** installer → double-click → Next/Finish).
2. Make sure **`CF Profile A - Admin`** is signed into Google/Atlassian with **Email 1**.
3. Press **`Win`** → type **`cmd`** → open **Command Prompt** _(use **Command Prompt**, NOT PowerShell, so Windows script-execution policies don't block the `forge` command!)_ and run these 3 commands one by one:
   ```cmd
   npm install -g @forge/cli@latest
   forge login
   forge site provision
   ```
   - When `forge login` prints a login URL or opens Chrome, copy/open it in **`CF Profile A - Admin`** and log in with **Email 1** (`Account A`). If it asks for an API token, create one at `https://id.atlassian.com/manage-profile/security/api-tokens`.
   - `forge site provision` creates your **free 90-day Enterprise Demo Site** (e.g. `https://<something>.atlassian.net`) with Jira + Rovo + Notion Connector enabled! Copy that `.atlassian.net` URL into **Windows Notepad**.
   - Reference doc if needed: `https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/`

### Method B (Alternative — Browser-Only Jira Standard/Premium Trial, Zero CLI)

1. In **`CF Profile A - Admin`**, open `https://www.atlassian.com/software/jira/try` and sign up with **Email 1**.
2. Choose a **Jira Standard** or **Premium** free trial (NOT "Free forever", because Free disables Rovo/Teamwork Graph connectors). If `Connectors` does not show under `admin.atlassian.com` on Standard, activate the Rovo trial or use Method A above.
3. Save your `https://<your-site>.atlassian.net` URL in Notepad.

---

## Step 3 — Install ContextFence Onto Your Jira Site (`2 min`)

You do **not** have to build or deploy our app code — click our published Production Judge Link:

1. In **`CF Profile A - Admin`**, open this exact installation link:
   ```text
   https://developer.atlassian.com/console/install/4193e5d4-1cbb-46f2-b12a-e6ed1e2dce0b?signature=AYABeIhjQu44y3m3xs0rPbPU804AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBHpwEbAHden1pyrcufJLDxwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNQClg7q8lM4USQEWwIBEIA7HgTko%2B7gP8F8UTA%2F9AE3TZOPBbGR6rskHkx4d7CAXX2WfJS08jiEMWg7HY6oLOiXecHBHX0ad1hsDXUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE%2B5SfHep1Z7h6kHIu2033BAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMAl1qkCBfOzRbLfvQAgEQgDvYxsGCAtvktCj9UXRPJobqvx3pASfeQxc0YU2vHLCXsOdvu9S6raU%2BIOATrqVfG8GDGt3iP5GCA8UVWQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASB%2BI7Bob%2BdzF6Ly8URFrQMAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwSJXqlfWys9DLnIAkCARCAOyH5lZn85HgZOPlwmhLT%2Bz18V0YlQxBWLxlmdKClDfpyD5EZF3WONStOFLyQ%2FlS1E5R57OD592uiiHqNAgAAAAAMAAAQAAAAAAAAAAAAAAAAAGiRElPG7chCNagT4IXD0y7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJosffox4XEL225rcRjlZ%2FXgeTVPp30xALuFSq2hPn55jvFWr1Yn%2FyGPNHoi87LHGkKeMXpjH5zoBSWzpbi6Nx%2BOdo%3D&product=jira
   ```
2. Click **`Get app`**.
3. Pick your site (`<your-site>.atlassian.net`), make sure **`Jira`** is checked, review the single permission **`Read documents via Teamwork Graph`**, and click **`Install`**.
4. Open `https://<your-site>.atlassian.net/jira` → left sidebar **`Apps`** → **`ContextFence`**.
5. Confirm you see the green top-right pill: **`Forge SQL ready`**. _(Keep this tab open!)_

---

## Step 4 — Invite Your Second Account (`Email 2`) Into Jira as a Normal User (`5 min`)

1. In **`CF Profile A - Admin`**, open `https://admin.atlassian.com` → pick your Organization → **`Directory`** → **`Users`** → **`Invite users`**.
2. Type **Email 2** (`Account B`).
3. Give **Jira user access ONLY** (`jira-users-<your-site>`). **Do NOT make Email 2 an Admin (`administrators`)!**
4. Switch to **`CF Profile B - Reviewer`** (Orange window):
   - Open Email 2's inbox, click the Atlassian invite link, and create Email 2's Atlassian account (Display name e.g. `Restricted Reviewer`).
   - Open `https://<your-site>.atlassian.net/jira` → **`Apps`** → **`ContextFence`**.
   - If Jira asks **`Allow access`** for ContextFence (`Read documents via Teamwork Graph`), click **`Allow access`**.

---

## Step 5 — Create a Free `$0` Notion Workspace & 3 Test Pages (`10 min`)

> **Important:** Use harmless fake text — never put real passwords, bank info, or personal files inside these pages.

### 5.1 Create Workspace + 3 Pages (`CF Profile A - Admin`)

1. In **`CF Profile A - Admin`**, open `https://www.notion.so` and sign up / sign in using **Email 1** (`Free` plan = `$0`).
2. Create **3 separate top-level Private pages** (make sure none of them is nested inside another page!):
   - **Page 1:** Title = **`ORG-SHARED-01 Company Handbook`**
     - Write inside: `Shared synthetic company handbook. Everyone in workspace should be able to view this document.`
   - **Page 2:** Title = **`FIN-RESTRICTED-01 FY2027 Finance Budget Planning`**
     - Write inside: `Synthetic finance budget draft. Restricted to Admin only during baseline testing.`
   - **Page 3:** Title = **`ENG-RESTRICTED-01 Engineering Architecture Notes`**
     - Write inside: `Synthetic confidential engineering notes. Must stay Admin only at all times.`
3. Share **ONLY Page 1 (`ORG-SHARED-01 Company Handbook`)**:
   - Open `ORG-SHARED-01 Company Handbook` → click **`Share`** (top-right) → enable workspace access (`Everyone at <Workspace>` → **`Full access`** or `Can edit`).
4. Verify **Page 2 (`FIN-RESTRICTED-01`)** and **Page 3 (`ENG-RESTRICTED-01`)** stay **Private (`Only you`)**.

### 5.2 Invite Account B (`Email 2`) Into Notion for `$0` (`Restricted Member`!)

1. In **`CF Profile A`** Notion, click **`Settings`** (left sidebar) → **`People`** → **`Add members`**.
2. Enter **Email 2**.
3. **CRITICAL TO AVOID ANY PAID UPGRADE POPUP:** Select **`Restricted member`** (or invite as Guest on `ORG-SHARED-01` — in Notion's Free plan, choosing full `Member` prompts to upgrade/add a paid seat, whereas **`Restricted member`** is **`$0`** with no credit card!).
4. Open **`CF Profile B - Reviewer`** (Orange Chrome):
   - Check Email 2's inbox → accept the Notion invite.
   - Verify **Profile B** Notion sidebar shows **`ORG-SHARED-01 Company Handbook` ONLY** — and **cannot** see `FIN-RESTRICTED-01` or `ENG-RESTRICTED-01`!

---

## Step 6 — Connect Notion to Jira/Rovo & Grab Your 3 Document IDs (`~10 min + sync wait`)

### 6.1 Connect Notion (`CF Profile A - Admin`)

1. In **`CF Profile A - Admin`**, go to `https://admin.atlassian.com` → select your Organization → **`Apps`** (or **`Data sources`**) → **`Connectors`** → **`+ Add connector`** → pick **`Notion`**.
2. Click **`Authorize Notion`**. _(Make sure this browser window is still Notion `Email 1`!)_
3. When Notion asks permission, click **`Select pages`**, check **all 3 ContextFence pages** (`ORG-SHARED-01`, `FIN-RESTRICTED-01`, `ENG-RESTRICTED-01`), and click **`Allow access`**.
4. Save (`Show results in Rovo Search` = **ON**).
5. **Wait for Initial Crawl:** On that `Notion` connector screen, wait until **`Indexed in Teamwork Graph`** is healthy and **`Last ingestion update`** has run (Atlassian background indexing on a brand-new connector can take anywhere from a few minutes up to ~1–2 hours — do a quick coffee break and refresh `https://home.atlassian.com` search!).
6. Test in **`CF Profile A`**: open `https://home.atlassian.com`, type `FIN-RESTRICTED-01` into Search (`Source: Notion`), and confirm **all 3 pages** show up for Account A.

### 6.2 Copy the 3 Exact Teamwork Graph Document IDs (`Zero Coding — Chrome Copy-Paste!`)

ContextFence needs each page's internal Atlassian Teamwork Graph ID (`ari:cloud:graph::document/activation/...`), not just the Notion web URL:

In **`CF Profile A - Admin`**:

1. Open `https://home.atlassian.com`.
2. Press **`Ctrl + Shift + I`** (opens Chrome DevTools panel on the side/bottom).
3. Click the **`Network`** tab at the top of DevTools → click **`Fetch/XHR`** → type **`searchResultsAsyncQuery`** in the Filter box.
4. Click into the Atlassian Home Search bar → search **`ORG-SHARED-01`** (select `Notion` source filter if shown).
5. Click the **`graphql?...searchResultsAsyncQuery`** row that appears in Network → click the **`Response`** tab on the right → click inside the response text → press **`Ctrl + F`** and search **`ari:cloud:graph::document`**.
6. Highlight and copy the exact full string between quotes (looks like `ari:cloud:graph::document/activation/<uuid>/<uuid>` — verify the title next to it in the response matches `ORG-SHARED-01`) and paste it into **Windows Notepad**.
7. Repeat Search for **`FIN-RESTRICTED-01`** and **`ENG-RESTRICTED-01`** until Notepad has:
   - Page 1 ARI + Notion URL (`ORG-SHARED-01`)
   - Page 2 ARI + Notion URL (`FIN-RESTRICTED-01`)
   - Page 3 ARI + Notion URL (`ENG-RESTRICTED-01`)

### 6.3 Copy Both Exact `Atlassian Account ID`s (`712020:...`)

- In **`CF Profile A`** (`https://home.atlassian.com/gateway/api/me`), copy the `"account_id"` string (looks like `"712020:xxxxxxxx-xxxx-..."`) into Notepad (`Account A ID`).
- In **`CF Profile B`** (`https://home.atlassian.com/gateway/api/me`), copy the `"account_id"` string into Notepad (`Account B ID`).

---

## Step 7 — Set Up Your Campaign in ContextFence (`5 min`, `CF Profile A`)

Open Jira → **`Apps`** → **`ContextFence`** in **`CF Profile A - Admin`** (press **`[`** to collapse Jira's outer sidebar so the ContextFence workspace fills the screen!):

1. **Create Campaign (`Overview`):**
   - Click **`+ Create first campaign`** (or **`+ New campaign`**).
   - **Campaign name:** `Notion External Access Governance`
   - Click **`Create campaign`**.
2. **Add Both Participants (`Campaign Setup` → `Assign participant`):**
   - **User 1:** `Atlassian Account ID` = `<Account A ID>` | `Display label` = `<Your Admin Name>` | `Role label` = `Org Admin` → click **`Assign participant`**.
   - **User 2:** `Atlassian Account ID` = `<Account B ID>` | `Display label` = `Restricted Reviewer` | `Role label` = `Finance Analyst` → click **`Assign participant`**.
3. **Register All 3 Canaries (`Canary Registry` in ContextFence sidebar):**
   - **Canary 1 (`ORG-SHARED-01`):**
     - `Canary label`: `ORG-SHARED-01 Company Handbook`
     - `Connected provider`: `notion`
     - `Stable external object ID`: `<ORG-SHARED-01 ARI from Notepad>`
     - `Source link`: `<ORG-SHARED-01 Notion URL>`
     - **CHECK** **`Mark as shared positive-control canary (must be visible to every active participant)`**
     - **CHECK** **`Record initial Admin Attested indexing checkpoint now`**
     - Click **`Register canary`**.
   - **Canary 2 (`FIN-RESTRICTED-01`):**
     - `Canary label`: `FIN-RESTRICTED-01 FY2027 Finance Budget Planning`
     - `Connected provider`: `notion`
     - `Stable external object ID`: `<FIN-RESTRICTED-01 ARI from Notepad>`
     - `Source link`: `<FIN-RESTRICTED-01 Notion URL>`
     - Leave `positive-control` **UNCHECKED**
     - **CHECK** **`Record initial Admin Attested indexing checkpoint now`**
     - Click **`Register canary`**.
   - **Canary 3 (`ENG-RESTRICTED-01`):**
     - `Canary label`: `ENG-RESTRICTED-01 Engineering Architecture Notes`
     - `Connected provider`: `notion`
     - `Stable external object ID`: `<ENG-RESTRICTED-01 ARI from Notepad>`
     - `Source link`: `<ENG-RESTRICTED-01 Notion URL>`
     - Leave `positive-control` **UNCHECKED**
     - **CHECK** **`Record initial Admin Attested indexing checkpoint now`**
     - Click **`Register canary`**.
4. **Save the 3×2 Expected Visibility Matrix (`Back to Campaign Setup`):**
   - Scroll down to **`Expected visibility matrix`**:
     - **Account A (`Admin`):** set all 3 canaries to **`Visible`**.
     - **Account B (`Restricted Reviewer`):** set `ORG-SHARED-01` = **`Visible`**, `FIN-RESTRICTED-01` = **`Hidden`**, `ENG-RESTRICTED-01` = **`Hidden`**.
   - Click **`Save visibility matrix`** → badge updates to **`6 / 6 explicit`** and campaign becomes **`ACTIVE`**!

---

## Step 8 — Authorize Account B's Notion Access & Verify Cycle 1 (`5 min`)

> **Do this in `CF Profile B - Reviewer` (Orange Chrome) ONLY!** Make sure both Notion and Atlassian in Profile B are signed in as **Email 2**.

1. _(Great bonus for your video!)_ In **`CF Profile A`**, go to **`Run My Access Test`** → click **`Start new test cycle`** → click **`Run my access test`** → Admin gets **`PASS` (`3 PASS`)**.
2. Now switch to **`CF Profile B - Reviewer`** → Jira → **`ContextFence`** → **`Run My Access Test`**.
3. **Click `Run my access test` BEFORE connecting Profile B's Notion:**
   - Look! Because Profile B hasn't connected Notion yet, `ORG-SHARED-01` returns missing → ContextFence protects you from a false `"Hidden = Safe!"` result and shows **`INCONCLUSIVE` (`POSITIVE_CONTROL_MISSING`)**! _(Keep this in Cycle 1 history — you'll point to it in Act 3 of the video!)_
4. **Now connect Profile B's Notion (`Rovo Search - Notion`):**
   - Still in **`CF Profile B`**, open `https://home.atlassian.com` → search `ORG-SHARED-01` (filter **`Notion`**) → click the **`Connect Notion`** / **`Authenticate`** prompt. _(If search shows no Connect button, open **`Rovo Chat` / `Ask Rovo`** on `home.atlassian.com` and type `"Search Notion for ORG-SHARED-01"` — Rovo Chat immediately shows the **`Connect`** button!)_
   - Confirm Notion OAuth popup shows **Email 2**!
   - Click **`Select pages`** → **ONLY `ORG-SHARED-01 Company Handbook` appears** (the other 2 restricted docs are hidden!) → check **`ORG-SHARED-01`** → click **`Allow access`**.
5. Go back to **`CF Profile B`** → Jira → **`ContextFence`** → **`Run My Access Test`** → click **`Run my access test`** again!
   - Wait 2–4 seconds: **`ORG-SHARED-01 = Visible (PASS)`**, **`FIN-RESTRICTED-01 = Hidden (PASS)`**, **`ENG-RESTRICTED-01 = Hidden (PASS)`** → **`Overall: PASS`**!

### CRITICAL NOTION SYNC RULE FOR ACT 4 OF THE VIDEO (`Read Carefully!`)

Later during the demo (`Cycle 2`), when Account A shares **`FIN-RESTRICTED-01`** with **Email 2** (`Full access`) in Notion:

- Because Notion's per-user OAuth token only covers pages selected in `Select pages`, **after Account A shares `FIN-RESTRICTED-01`**, Account B refreshes Notion OAuth in **`CF Profile B`**:
  1. Go to `https://id.atlassian.com/manage-profile/apps` → click **`Revoke`** on **`Rovo Search - Notion`**.
  2. Go to `https://home.atlassian.com` → search `Notion` → **`Connect`** → click **`Select pages`** → now **BOTH `ORG-SHARED-01` AND `FIN-RESTRICTED-01`** appear (while `ENG-RESTRICTED-01` stays invisible!) → check both → **`Allow access`**.
- ContextFence calls live Teamwork Graph hydration (`curated:objects@2026-12-13`), so Account B's Cycle 2 **`Run my access test`** catches the **`FAIL / UNEXPECTED_DOCUMENT_ACCESS`** leak within seconds/minutes — **even before Rovo full-text search catches up!**

---

## Step 9 — 5-Minute Pre-Recording Windows Checklist (`Right Before Pressing Record`)

1. **Leave Cycle 1 Completed & Cycle 2 Clean and Running (`Zero Confusion On Camera!`):**
   - In **`CF Profile A`** → **`Run My Access Test`**, click **`Finalize cycle`** on Cycle 1 (so Cycle 1's `INCONCLUSIVE` pre-OAuth run and `PASS` baseline stay archived in **`Regression History`**).
   - Next, click **`Start new test cycle`** so **`Cycle 2`** is sitting **`RUNNING`** (`0 recorded run(s)`), while keeping **`FIN-RESTRICTED-01` Private (`Admin only`)** in Notion until Act 4!
   - **Important:** **`Run My Access Test`** always displays the active cycle (`Cycle 2`), while **`Regression History`** displays Cycle 1's `PASS` & `INCONCLUSIVE` runs. So during Act 3 of the video you'll inspect Cycle 1 in `Regression History`, and in Act 4 you'll switch to Profile B's `Run My Access Test` (`Cycle 2 RUNNING`) to trigger live **`FAIL`**!
   - _(Tip for Act 4 OAuth delay: Pause OBS — or cut the 15-second Profile B Notion OAuth refresh cleanly in Clipchamp afterwards — so viewers watch a seamless 4.5-minute flow without waiting!)_
2. **Freshness Badges Green:** Open **`Canary Registry`** in Profile A → click **`Confirm indexed`** on all 3 canaries so every canary displays **`Within 24h freshness window`** (`Admin attested` today).
3. **Clean Windows Screen:**
   - Windows **Settings → System → Notifications → Do not disturb = ON** (blocks annoying popups mid-take).
   - Both Chrome profiles at **`110%` zoom**, bookmarks hidden (`Ctrl + Shift + B`), Jira outer left sidebar collapsed (`[`).
   - Do a **10-second OBS recording test** (`OBS -> Display Capture -> Mic On -> Desktop Audio Disabled`) and play it back to confirm your voice is loud, clear, and zero background echo.

Now open **[`docs/windows-first-prize-demo.md`](windows-first-prize-demo.md)** to follow the exact **`4:25` First-Prize Demo Script**!
