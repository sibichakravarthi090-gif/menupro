# 🍽️ MenuPro – Restaurant Menu Management System

> **Data Alcott Systems – Web Development Internship**
> Project Task ID: **WD-RES-004** · Domain: Menu Management – Food & Hospitality

MenuPro is a complete, working restaurant menu management web app built with plain **HTML, CSS and JavaScript** – no backend, no build step. Restaurant staff can manage dishes, categories, prices, offers, ingredient stock and dietary tags, and publish a beautiful **customer-facing digital menu**. Everything is saved in the browser (Local Storage), so your data is still there after you refresh the page.

| | |
|---|---|
| Admin app | open `index.html` |
| Customer menu | open `menu.html` (also linked from the sidebar) |
| Test status | **162 / 162 automated browser checks pass** – see [TEST_REPORT.md](TEST_REPORT.md) (including what was *not* tested) |

![Dashboard](docs/screenshots/dashboard-desktop.png)

---

## 1. Project objectives

1. Build a professional, fully working menu-management dashboard using only HTML, CSS and JavaScript.
2. Practise structured data handling with JavaScript arrays/objects and Local Storage, with correct relationships between categories, items, inventory, pricing and analytics.
3. Provide role-based access (Admin / Manager / Staff) with simulated authentication.
4. Deliver a responsive, appetising UI (desktop, tablet, mobile) with dark mode.
5. Keep the code readable and well organised so a beginner can follow it.

## 2. Technologies used

| Technology | Purpose |
|---|---|
| HTML5 | Page structure (`index.html` admin app, `menu.html` customer menu) |
| CSS3 | Custom design system with CSS variables, grid/flexbox, animations, dark mode, responsive layouts |
| JavaScript (ES6+) | All application logic – no framework |
| Local Storage | Saves all data in the browser |
| [Chart.js 4.6.3](https://www.chartjs.org/) (MIT) | Dashboard & analytics charts – **already included** in `js/vendor/` |
| [qrcode-generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator) (MIT) | QR code – **already included** in `js/vendor/` |
| Google Fonts (Inter, Playfair Display) | Typography – loaded from the internet; the app falls back to system fonts offline |
| Unsplash photos | Sample food images – loaded from the internet; a built-in placeholder appears if one cannot load |

**Extra dependencies you need to install: none.** Both libraries are bundled, so the app also works offline (except fonts and photos).

## 3. Main features

**Required modules**
- **Dashboard** – total items/categories, available / limited / out-of-stock counts, live offers, revenue chart, items-per-category chart, popular items, inventory alerts, recent menu updates and category statistics. Everything is calculated from the data, so it updates when you change the menu or inventory.
- **Categories** – add, edit, delete (with a "move its items to…" step so nothing is orphaned), search, view details, and set the display order (form field or ▲▼ buttons).
- **Menu items** – add, edit, delete, view details; search by name/description/ingredients; filter by category, dietary tag and availability; card and table views; quick status change; image preview with automatic fallback pictures. Statuses: Available, Limited Stock, Out of Stock, New Item.
- **Digital menu** (`menu.html`) – restaurant-style page with branding, categories, "Today's Specials", Chef's Special badges, discount ribbons, allergens, search, category & diet filters, "hide sold-out", recommendations ("you may also like") and a demo order cart.
- **Menu versioning** – every significant change creates a numbered version (what changed, who, when). Price-change log, view any old version (with a comparison against the current menu), save manual snapshots, and **restore** a previous version.
- **Pricing & offers** – edit prices; create percentage-off, amount-off or fixed special-price offers for one item or a whole category; start/end dates; activate/deactivate; original and discounted prices shown everywhere. Prices are rounded to 2 decimals and offers recalculate when the base price changes.
- **Inventory** – add/edit/delete ingredients, restock / record usage / set exact quantity, reorder levels, usage history, low-stock and out-of-stock alerts, search and filters. **Linked dishes switch to Limited Stock / Out of Stock automatically** and come back to Available after restocking.
- **Dietary tags** – add, edit, delete tags (deleting removes them from items); assign multiple tags per item; filter by tag.
- **Analytics** – views, orders, revenue, sales trend, category performance, most/least popular items, conversion and a per-item performance table, with 7/14/30-day ranges. **Clearly labelled as simulated** (see section 7).
- **Reports** – six reports (menu items, categories, inventory, pricing, popular items, stock alerts) with date filters, summary cards, tables, **CSV export** and **PDF export**.

**Bonus features implemented**
Advanced search & filters · Today's specials · QR code for the digital menu (download SVG / print table card) · Dark mode · Multi-language (English, Hindi, Tamil – navigation, dashboard headings and the customer menu) · Item recommendations · Export the menu as PDF · Notification panel · Food image previews.

**Login & registration** – Admin, Manager and Staff roles; the sidebar and actions change with the role (table below).

## 4. Project structure

```
MenuPro/
├── index.html            Admin app (login, sidebar, pages)
├── menu.html             Customer-facing digital menu
├── css/
│   └── style.css         All styles (light + dark theme, responsive)
├── js/
│   ├── data.js           Sample data + Store (localStorage save/load/reset, unique IDs)
│   ├── utils.js          Helpers: money/dates, prices & offers, icons, Stock rules, Track, translations, theme
│   ├── ui.js             Toasts, modals, confirm dialogs, CSV/print helpers, Chart.js helper
│   ├── auth.js           Login, registration, roles/permissions, user management
│   ├── versions.js       Menu version history, price log, restore
│   ├── categories.js     Category management
│   ├── tags.js           Dietary tag management
│   ├── menuItems.js      Menu item management
│   ├── pricing.js        Prices, discounts, promotional offers
│   ├── inventory.js      Ingredient inventory + alerts
│   ├── analytics.js      Analytics page + charts
│   ├── reports.js        Reports + CSV/PDF export
│   ├── script.js         App shell: routing, sidebar, notifications, QR, Dashboard, Settings
│   ├── menu.js           Customer menu logic (menu.html)
│   └── vendor/           Chart.js and qrcode-generator (third-party, bundled)
├── assets/images/        favicon (add your own dish photos here if you like)
├── docs/screenshots/     Screenshots used in this README / report
├── tests/                Optional automated browser tests (not needed to run the app)
├── README.md
├── PROJECT_REPORT.md
└── TEST_REPORT.md
```

The scripts are plain files loaded in order by `<script>` tags (no modules/bundler), so you can open any file and read it top to bottom. Each file starts with a comment explaining what it does.

## 5. Installation & running in VS Code

You do **not** need Node.js, npm or a database.

1. **Install VS Code** from <https://code.visualstudio.com/> if you don't have it.
2. **Unzip** `MenuPro.zip`, then in VS Code choose **File → Open Folder…** and select the `MenuPro` folder.
3. Install the **Live Server** extension (Extensions icon in the left bar → search *Live Server* by Ritwick Dey → Install).
4. Right-click `index.html` → **Open with Live Server**. The app opens at `http://127.0.0.1:5500/index.html`.
5. Sign in with a demo account (next section).

> **Simpler option:** just double-click `index.html` – it also works straight from the file system. Live Server is nicer because the page reloads automatically when you save a file, and the QR code uses a real address.

> **Tip:** the admin app and the customer menu share the same data only when they are opened from the *same address* (e.g. both through `127.0.0.1:5500`). Open the menu with the **Digital Menu** link in the sidebar.

## 6. Demo login credentials

| Role | Username | Password | What they can do |
|---|---|---|---|
| **Admin** | `admin` | `Admin@123` | Everything, including Settings, users, backup/restore and reset |
| **Manager** | `manager` | `Manager@123` | Categories, items, pricing, inventory, tags, versions (incl. restore), analytics, reports. No Settings/user management |
| **Staff** | `staff` | `Staff@123` | Dashboard, view menu items and **change item availability**, update ingredient stock. Cannot add/edit/delete items, prices, categories, reports |

You can also create **Manager** or **Staff** accounts from the *Register* tab (Admins can create other Admins in *Settings & Users*).

> ⚠️ **Frontend-only authentication is a demonstration, NOT secure.** The login is checked by JavaScript in the browser and passwords are stored as plain text in Local Storage. Anyone can read or change them with the browser's developer tools, and "roles" can be bypassed the same way. A real product needs a server that stores hashed passwords and issues secure sessions. Never type a real password into this app.

## 7. Data storage explanation

- All data is kept in **one JSON object** under the key `menupro_db_v1` in the browser's **Local Storage** (categories, items, inventory, inventory log, pricing, versions, analytics, users, tags, settings, ID counters). Your theme, language and login session are separate small keys.
- **First visit:** realistic sample data is created (8 categories, 35 dishes, 21 ingredients, 5 offers, 30 days of analytics, 3 users). **After that** the saved data is used, so changes survive refreshing or closing the browser.
- Data lives **only in this browser on this computer**. It is not shared with other devices or browsers. Use **Settings → Download backup (JSON)** to save a copy and **Restore from backup** to load it elsewhere. **Settings → Reset to sample data** wipes everything and starts again. Clearing the browser's site data also deletes it.
- IDs are unique and never reused (`CAT-001`, `ITM-036`, `ING-022` …). Relationships: items → `category_id`; inventory → `item_id`; offers/analytics → `item_id`. Deleting a category asks where its items go; deleting an item removes its offers/analytics and detaches its ingredients.
- If saved data is damaged, the app falls back to fresh sample data instead of crashing, and shows a message if the browser's storage is full.
- **Simulated analytics:** the 30 days of views/orders/revenue created on first run are **generated sample data** (created by a seeded random generator, with more orders on weekends). They are labelled *Simulated* in the app. Real activity – a guest opening a dish or placing a demo order on the digital menu – is recorded on top and updates the charts and reports. *New sample data* on the Analytics page regenerates the simulated part.
- Table fields follow the project brief (e.g. `Pricing: id, item_id, price, special_price, start_date, end_date, is_active`) plus a few extra fields the app needs (such as `title`, `discount_type`, `usage_per_order`).

## 8. Deploying to GitHub Pages

1. Create a free account at <https://github.com> and click **New repository**. Name it e.g. `menupro`, keep it **Public**, and create it (no need to add a README – you already have one).
2. **Upload the project** – easiest way: on the new repository page click **uploading an existing file**, drag the **contents** of the `MenuPro` folder (so `index.html` is at the top level of the repository), then **Commit changes**.
   *Or with Git in VS Code's terminal:*
   ```bash
   git init
   git add .
   git commit -m "MenuPro – restaurant menu management system"
   git branch -M main
   git remote add origin https://github.com/<your-username>/menupro.git
   git push -u origin main
   ```
3. In the repository go to **Settings → Pages**. Under **Build and deployment → Source** choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. Wait 1–2 minutes. Your site is live at `https://<your-username>.github.io/menupro/` (the admin app) and `https://<your-username>.github.io/menupro/menu.html` (the customer menu).
5. Open **QR code** (top bar icon) in the admin app *on the deployed site* and the code will point to the public menu address; print it for your tables. A phone can only open it from the deployed site, not from `file://` or `127.0.0.1`.

> Remember: each visitor's data is stored in **their own browser**, so a deployed demo always starts with the sample data. That is expected for a frontend-only project.

## 9. Known limitations

- Data is per-browser (no server). Local Storage holds roughly 5 MB; the app keeps full snapshots for the newest 30 menu versions to stay within it.
- Authentication and permissions are simulated (see section 6).
- "PDF export" uses the browser's print dialog – choose **Save as PDF** as the destination.
- Sample food photos come from Unsplash. If a photo is removed or you are offline, a placeholder is shown. Replace any picture from *Edit item* (paste an image address or use a file path such as `assets/images/my-dish.jpg`).
- A guest's demo order may change a dish's status automatically (when an ingredient runs out) without writing a version-history entry.
- Tested in Chrome only – see [TEST_REPORT.md](TEST_REPORT.md).

## 10. Screenshots

| Menu items | Customer menu (mobile) | Analytics |
|---|---|---|
| ![Items](docs/screenshots/items-desktop.png) | ![Menu](docs/screenshots/mobile-menu.png) | ![Analytics](docs/screenshots/analytics-desktop.png) |

*(Screenshots were taken in an offline sandbox, so dish photos show the built-in placeholders; online you will see the real photos.)*

---

Made for the Data Alcott Systems Web Development Internship · MIT-licensed third-party libraries: Chart.js, qrcode-generator.
