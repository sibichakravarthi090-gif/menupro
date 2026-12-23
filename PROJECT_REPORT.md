# MenuPro – Restaurant Menu Management System
**Project Report · Data Alcott Systems Web Development Internship · Task ID WD-RES-004**
Domain: Menu Management – Food & Hospitality

## 1. Introduction
Restaurants change their menus all the time: prices move, ingredients run out, seasonal offers start and end. Doing this on paper or in scattered spreadsheets causes mistakes, such as guests ordering dishes the kitchen can no longer make. MenuPro is a web application that gives restaurant staff one place to manage the whole menu and gives guests an attractive digital menu that is always up to date. It is built entirely with HTML, CSS and JavaScript and stores its data in the browser, so it runs without any server.

## 2. Objective
- Build a complete, working menu-management system, not just a static design.
- Model the restaurant's data (categories, menu items, inventory, pricing, versions, analytics, users) with JavaScript arrays and objects and keep the relationships between them correct.
- Persist data with Local Storage so that it survives a browser refresh.
- Provide role-based access (Admin, Manager, Staff) with simulated authentication.
- Deliver a responsive, professional interface that works on desktop, tablet and mobile.

## 3. Technologies used
HTML5, CSS3 (custom properties, grid, flexbox, dark theme) and JavaScript (ES6+) with no framework; browser Local Storage; Chart.js 4.6.3 for charts and qrcode-generator 2.0.4 for the QR code (both MIT-licensed and stored locally in `js/vendor/`); Google Fonts and Unsplash photos for typography and sample images. Development used Visual Studio Code with Live Server; testing used Puppeteer driving Google Chrome.

## 4. Features implemented
- **Dashboard** with live counts, charts, popular items, inventory alerts, recent updates and category statistics.
- **Category management** with full CRUD, search, details view and display ordering.
- **Menu items** with CRUD, details, search, filters (category, dietary tag, availability), image fallbacks and four statuses.
- **Digital menu** page for customers: branding, categories, daily and chef's specials, discounts, allergens, search and filters, recommendations and a demo order cart.
- **Menu versioning:** every change creates a numbered version with author and date; price-change log; view and restore earlier versions.
- **Pricing and offers:** percentage, amount-off and fixed special prices, start/end dates, activation, and automatic recalculation when a base price changes.
- **Inventory** with restock/usage/exact-count updates, reorder levels, usage history, alerts, and automatic Limited/Out-of-Stock status on linked dishes.
- **Dietary tags** with CRUD and multi-tag assignment and filtering.
- **Analytics** (clearly marked as simulated) and **six reports** with date filters, summary cards, CSV and PDF export.
- **Bonus:** QR code, dark mode, English/Hindi/Tamil, recommendations, notification panel, menu PDF export.
- **Login/registration** with three roles whose navigation and actions differ.

**Testing.** An automated script drives the real app in Chrome and checks the 20 areas from the brief. 162 of 162 checks pass (see `TEST_REPORT.md`). Not covered: real "Save as PDF" printing, browsers other than Chrome, physical phones, scanning the QR code, and loading the Unsplash photos (the test environment had no internet; the placeholder fallback was verified instead).

## 5. Learning outcomes
- Designing a data model with IDs and relationships, and keeping it consistent when records are added, changed or deleted (for example, moving items when a category is deleted).
- Using Local Storage safely: serialising data, handling corrupted or full storage, and giving each record a unique, never-reused ID.
- Splitting an application into small, single-purpose JavaScript files and sharing code between two pages.
- Form validation and clear error messages, and escaping user text before showing it, to avoid broken pages and injection.
- Working with Chart.js, CSS variables for theming, responsive layout, and accessibility basics such as focus styles and keyboard-friendly controls.
- Writing automated browser tests, and learning that "it looks right" is not the same as "it is verified".

## 6. Challenges faced
- **Keeping pricing correct:** offers depend on the base price and on dates. The special price is stored with each offer, recalculated when the base price changes, and rounded to two decimals; an offer counts as live only while it is active and today is between its start and end dates.
- **Connecting inventory to the menu:** a dish must become *Limited* or *Out of Stock* when any ingredient is low, and return to *Available* only if the system, not a person, had changed it. This needed an "automatic status" flag so a manual choice is never overwritten.
- **Versioning without filling the storage:** full snapshots make restore possible but use space, so only the newest 30 versions keep a snapshot while older ones keep their change list.
- **Honest analytics:** there is no real sales data in a frontend-only demo, so the history is simulated and labelled as such, while real views and demo orders are added on top.
- **Security limits:** frontend-only login cannot be secure, so the app states this on the login screen, in Settings and in the README.
- **Testing surprises:** several failures turned out to be problems in the test itself, such as lazy-loaded images and a page that did not re-render for an unchanged URL, and fixing them required telling those apart from real bugs.

## 7. Conclusion
MenuPro meets the brief: all ten required modules work end to end with persistent data, and the main bonus features are in place. It looks like a real restaurant product and the code is organised so that a beginner can read it file by file. Its main limits are inherent to a frontend-only design: data lives in one browser, and authentication is a demonstration. The natural next step is a small backend (database, hashed passwords, real sessions) so that several devices share one menu, and real order data could replace the simulated analytics.
