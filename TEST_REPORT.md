# MenuPro – Test Report

**Result: 162 of 162 automated checks passed.**

All checks below were run by a script (`tests/e2e.js`) that drives the real application in headless Google Chrome 158: it clicks, types and submits the actual forms, then inspects the page and localStorage. Run on 21 Dec 2026.

## What was NOT tested (honest limitations)

- **Real food photos:** the test sandbox blocks internet access, so the Unsplash photo URLs could not be loaded. What *was* verified: when an image fails to load, every card shows the built-in placeholder picture (all 35 images render). Please open the app once online and check the photos; replace any broken URL from the *Edit item* form.
- **Google Fonts:** also blocked in the sandbox, so the screenshots use fallback fonts. Online, *Inter* and *Playfair Display* load.
- **The real "Save as PDF" print dialog:** a headless browser cannot show it. Verified instead: the PDF/print HTML is generated with the right title, tables and notes, and the hidden print frame is created. Please try it by hand in Chrome.
- **Other browsers and real devices:** only Chrome was used. The "mobile" and "tablet" checks use emulated viewports (390 px and 820 px wide), not physical phones. Firefox, Safari and Edge are untested.
- **QR scanning:** the QR code is generated and checked to be non-empty; it was not scanned with a phone camera. A phone can only open it once the site is deployed (see README).
- **Known limitation:** when a guest's demo order on the digital menu uses up the last of an ingredient, the dish status changes automatically but that change is not written to the version history (the customer menu page does not load the versioning module). Changes made in the admin app are always recorded.

## Results by area

### 1 Login (11/11)

- PASS – login screen shown when logged out
- PASS – wrong password rejected with message
- PASS – app stays hidden after wrong password
- PASS – admin login succeeds, app visible
- PASS – admin sees all 10 nav pages
- PASS – session survives page refresh
- PASS – logout shows login screen + clears session
- PASS – registration validation catches taken username / weak password / mismatch
- PASS – valid registration creates a user
- PASS – newly registered user can log in
- PASS – self-registration as admin is blocked

### Roles (5/5)

- PASS – staff nav = dashboard, items, inventory only
- PASS – staff blocked from #settings via URL
- PASS – staff has no Add/Delete item buttons but can change status
- PASS – manager nav has 9 pages (no settings)
- PASS – staff can update stock but cannot add/edit/delete ingredients

### 2 Categories (7/7)

- PASS – 8 default categories rendered as cards
- PASS – add category works with unique ID
- PASS – new category placed at display order 3 and orders renumbered 1..9
- PASS – duplicate category name rejected (case-insensitive)
- PASS – search filters category list
- PASS – view details modal shows category
- PASS – move up changes display order

### 3 Categories (1/1)

- PASS – edit category renames it

### 4 Categories (3/3)

- PASS – delete category moves its items to chosen category (no orphans)
- PASS – display orders renumbered after delete
- PASS – delete empty category works

### 5 Items (6/6)

- PASS – item cards rendered (35 sample items)
- PASS – add item saved with unique ID
- PASS – ingredients de-duplicated + tags saved + price 129.5
- PASS – item with no image still gets an <img> placeholder
- PASS – validation rejects bad price / short description / unsafe image URL
- PASS – blocked/unreachable photos fall back to placeholder (all images render)

### 6 Items (3/3)

- PASS – edit item updates name + price
- PASS – edit created a new version with a price-change record
- PASS – view details modal works

### 8 Search/filter (6/6)

- PASS – search "paneer" matches name/description/ingredients
- PASS – category filter shows only pizzas (4)
- PASS – dietary tag filter (Vegan) shows only vegan items
- PASS – availability filter (Out of Stock)
- PASS – no-match shows empty state
- PASS – table view renders rows

### 7 Items (2/2)

- PASS – delete item removes it
- PASS – delete item records a version

### Dashboard (3/3)

- PASS – dashboard stat cards match data
- PASS – dashboard charts drawn (2 canvases with Chart instances)
- PASS – stats update after changing an item to Out of Stock

### 9 Digital menu (11/11)

- PASS – menu page renders restaurant name + items by category
- PASS – Today's Specials section + chef's special badges shown
- PASS – discount shows original + offer price + % OFF
- PASS – sold-out dish is dimmed and cannot be added
- PASS – menu search works
- PASS – category filter works
- PASS – dietary filter works
- PASS – opening a dish shows details + recommendations and records a view
- PASS – cart button appears with count
- PASS – demo order adds to analytics orders (+2)
- PASS – demo order reduces ingredient stock (0.15kg x 2 = 0.3kg)

### Session (1/1)

- PASS – admin still logged in after navigating between pages

### 10 Tags (5/5)

- PASS – 7 default tags shown
- PASS – add tag works
- PASS – edit tag works
- PASS – assign multiple tags (new tag added alongside existing)
- PASS – delete tag removes it from items too (no dangling refs)

### 11 Pricing (15/15)

- PASS – offers table + price table render
- PASS – seeded 20% offer on ₹349 = ₹279.2 (correct math)
- PASS – effectivePrice uses live offer
- PASS – expired offer (Festival Sweet) does not discount
- PASS – inactive offer (Caesar) does not discount
- PASS – scheduled (future) offer does not discount yet
- PASS – changing base price recalculates % offer (400 → 320)
- PASS – price change logged in versions
- PASS – create ₹39-off offer: ₹289 → ₹250, live today
- PASS – new offer is live and shown as discounted
- PASS – offer validation: too-big discount + end-before-start rejected
- PASS – category-wide offer creates one offer per item (4 desserts)
- PASS – deactivate offer removes discount
- PASS – reactivate offer restores discount
- PASS – delete offer

### 12 Inventory (9/9)

- PASS – inventory table + stats render
- PASS – restock +10kg updates quantity
- PASS – record usage -8.5 → 1.5 and now below reorder(2) = low
- PASS – cannot use more than in stock (validation)
- PASS – add ingredient (unique ID, linked item)
- PASS – edit reorder level → item back to Available
- PASS – search inventory
- PASS – filter inventory by alerts
- PASS – delete ingredient

### 13 Low stock (9/9)

- PASS – seed data has low and out-of-stock ingredients
- PASS – BBQ pizza is Out of Stock because ingredient is 0
- PASS – item auto-returns to Available when ingredient restocked
- PASS – alerts count dropped (out → ok)
- PASS – item becomes Limited Stock automatically
- PASS – using all stock → Out of Stock item + usage logged
- PASS – notification panel lists the out-of-stock ingredient
- PASS – nav badge shows inventory alert count
- PASS – new low ingredient flags linked item Limited Stock

### 14 Versions (9/9)

- PASS – timeline lists every version, numbers increase by 1
- PASS – each version has date + author
- PASS – inventory auto-status changes recorded as versions
- PASS – price change log tab lists price changes
- PASS – manual snapshot saved with note
- PASS – view previous version shows diff vs current
- PASS – restore previous version removes later changes
- PASS – restore is itself recorded as new version
- PASS – IDs are never reused after restore (counter kept)

### 15 Analytics (6/6)

- PASS – simulated-data banner is shown
- PASS – 4 charts created with data
- PASS – date range changes totals (14d > 7d)
- PASS – revenue = Σ orders×price consistency (sim rows)
- PASS – charts/rankings update when data changes (5000 orders pushes item to #1)
- PASS – least popular table renders

### 16 Reports (9/9)

- PASS – items report renders cards + table
- PASS – categories report renders cards + table
- PASS – inventory report renders cards + table
- PASS – pricing report renders cards + table
- PASS – popular report renders cards + table
- PASS – alerts report renders cards + table
- PASS – item report rows = number of items
- PASS – date filter changes popular-items totals (7d < 30d)
- PASS – stock alert report lists only non-OK ingredients

### 17 Export (6/6)

- PASS – CSV export: file name, header row and one line per item
- PASS – CSV has UTF-8 BOM and quotes commas
- PASS – CSV protects against formula injection
- PASS – PDF export builds printable report HTML (title, table, note)
- PASS – menu PDF export lists categories + items, hides sold-out
- PASS – real printHtml creates hidden print frame (browser print dialog opens in a normal browser)

### 18 Persistence (3/3)

- PASS – all data identical after browser refresh
- PASS – data stored under localStorage key
- PASS – corrupted localStorage → graceful fallback to sample data (no crash)

### Settings (6/6)

- PASS – settings page shows users + demo-auth warning
- PASS – backup JSON contains every table
- PASS – restaurant name change saved
- PASS – reset to sample data restores original name and logs out
- PASS – admin can add a user with a role
- PASS – cannot delete or demote the last admin

### 19 Dark mode (3/3)

- PASS – toggle switches theme and background colour
- PASS – charts re-render with theme (still present)
- PASS – dark mode remembered after refresh

### Bonus (4/4)

- PASS – Hindi language switch translates navigation
- PASS – notification panel opens with items
- PASS – mark all read clears badge
- PASS – QR code is generated for menu URL

### 20 Responsive (18/18)

- PASS – tablet (820px): no horizontal page overflow on #dashboard
- PASS – tablet (820px): no horizontal page overflow on #items
- PASS – tablet (820px): no horizontal page overflow on #inventory
- PASS – tablet (820px): no horizontal page overflow on #pricing
- PASS – tablet (820px): no horizontal page overflow on #analytics
- PASS – tablet (820px): no horizontal page overflow on #reports
- PASS – tablet: sidebar collapses off-screen with hamburger shown
- PASS – tablet: hamburger opens sidebar
- PASS – tablet: digital menu has no horizontal overflow
- PASS – mobile (390px): no horizontal page overflow on #dashboard
- PASS – mobile (390px): no horizontal page overflow on #items
- PASS – mobile (390px): no horizontal page overflow on #inventory
- PASS – mobile (390px): no horizontal page overflow on #pricing
- PASS – mobile (390px): no horizontal page overflow on #analytics
- PASS – mobile (390px): no horizontal page overflow on #reports
- PASS – mobile: sidebar collapses off-screen with hamburger shown
- PASS – mobile: hamburger opens sidebar
- PASS – mobile: digital menu has no horizontal overflow

### Errors (1/1)

- PASS – no uncaught JS errors / console errors during whole run

## How to re-run

```bash
cd tests
npm install
node e2e.js .. ./output
```

Needs Node.js and Google Chrome (set `CHROME_PATH` if Chrome is installed elsewhere). The app itself needs none of this; the tests are optional.