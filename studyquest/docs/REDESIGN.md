# Platform redesign (stage 1): cleanup and new structure

This stage improves the existing platform in place. No new site, application or database was
created. Accounts, sign-in, scores, grades, groups, rankings, course progress, presentations,
tests, videos, PDFs, the library and reading progress, games, Premium, payments, service orders,
private conversations with the administrator, notifications and old links all keep working.
No database record was deleted or rewritten.

## Principles

Fewer features, higher quality, a calmer interface. Each card shows only what is needed and
has one main action; details live on detail pages. Empty sections are hidden.

## Design system

| File                       | Purpose                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/theme.css`            | Design tokens: colours, radii, shadows, type sizes, layout sizes; light and dark mode; aliases for older variable names (`--violet`, `--muted`, …).                                   |
| `app/ui.css`               | New components (`ds-*` classes): shell, header, sidebar, mobile bottom bar, cards, rows, home, courses, topic list, profile, branding admin, arena header, sign-in page. Loaded last. |
| `components/ui/button.tsx` | Button variants on the tokens.                                                                                                                                                        |

Colours: background `#F7F8FA`, cards `#FFFFFF`, text `#182230`, secondary text `#667085`,
accent `#5264B5` (administrator can change it), soft accent `#EEF1FF`, borders `#E5E7EB`,
success `#16865C`, warning `#B7791F`, error `#C24141`. Font: Inter (`next/font`).

Older stylesheets (`globals.css`, `platform.css`, `unistay-ui.css`, `refresh.css`, …) still
style the inner screens. Their hard-coded violet/indigo colours were mapped to the accent scale
(`--acc-50 … --acc-950`, derived from the brand colour), and the rules of removed screens were
deleted (about 3,000 lines). `app/motion.css` (decorative animations) was removed.
The page-change animation was removed too; the shell still opens each route afresh (a keyed
wrapper in `components/shell.tsx`), so a page such as Services reloads its data when reopened.

## Modules and navigation

`lib/modules.ts` is the single list of primary modules:

| Module      | Route       | Status                                                               |
| ----------- | ----------- | -------------------------------------------------------------------- |
| Bosh sahifa | `#home`     | live                                                                 |
| Kurslar     | `#courses`  | live                                                                 |
| Kutubxona   | `#library`  | live                                                                 |
| Grantlar    | —           | planned (hidden)                                                     |
| Xizmatlar   | `#services` | live (shown when the administrator opens it; hidden in the Play app) |
| Do‘kon      | —           | planned (hidden)                                                     |
| Chegirmalar | —           | planned (hidden)                                                     |
| Arena       | `#arena`    | live                                                                 |
| Profil      | `#profile`  | live                                                                 |

The desktop sidebar and the phone bottom bar are built from this list. Modules a student has
closed (`user.closed`) and planned modules are not shown. The phone bar has at most five items:
primary modules first (Bosh sahifa, Kurslar, Grantlar, Xizmatlar, Profil); while a primary
module is hidden or planned, the next live module (Kutubxona, Arena) takes its place. To launch a
planned module later: build it, set `status: 'live'` and its route in `lib/modules.ts`.

Achievements, ranking, «Adminga xabar», the phone app page and settings moved into the profile.
Personal details, notifications and account settings are folded sections, so the profile opens with the
essentials: picture (top-10 avatar), name, group, points, Premium and activity.

## Home page

`components/home.tsx`. Signed-in users see a greeting («Salom, Ism!»), module shortcuts, up to
three reminders (automatic plans such as today’s topic or a live quiz never push out reminders
written by a teacher or administrator), and sections with at most three items each and a «Barchasini ko‘rish» link:
continue studying, current applications and orders (course access requests, active service
orders), reading (library books in progress), popular services, arena (current game). Sections
without data are not rendered. Guests see a short introduction, sign-in buttons, shortcuts and
the course catalogue.

Sections for scholarships, products and discounts are registered (`lib/site-settings.ts`,
`ready: false`) so the administrator can already order them; they appear once those modules work.

## Branding (administrator)

**Sayt boshqaruvi → Sayt ko‘rinishi → 🏷 Brending** (`components/backoffice/brand-admin.tsx`):

- platform name, short name (phone app), browser title, description;
- accent colour (rejected when white text would not be readable on it);
- logo and icon (favicon and phone app icon) uploads, with removal;
- home page sections: on/off and order;
- reset to defaults (uploaded images stay).

The platform name and icon are excluded from the on-page text and picture editor (`[data-brand]`), so
they cannot drift from the browser title, favicon and PWA name; in edit mode they point to «Brending».

Storage: Realtime Database `site/settings/{brand,home}` (server only); images through the existing
site image system (`site/images`, `site/blob`, paths `/brand/logo.png`, `/brand/icon.png`).
Server: `lib/server/site-settings.ts` (validated, administrator only, 30 s cache, defaults if the
database is unreachable). Consumers: `app/layout.tsx` (title, description, icons, accent colour),
`app/manifest.ts` (PWA name, short name, colour, icons), the shell, the sign-in page, the
install page and the race page. The default brand is the current production name **Unistay**.
Course names (for example «Tadbirkorlik asoslari») and course URLs do not depend on the brand.

## Removed from the interface

| Removed                                                                                                                 | Notes                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rotating announcements box in the sidebar (`NewsBox`) and the floating envelope button                                  | Announcements, offers and the next live game are in the «E’lonlar» list in the bell menu (the bell shows a dot while something is unread) and in the one-time pop-up.               |
| Second announcements box / offers in the sidebar (`PromoBox`)                                                           | Offers remain in the «E’lonlar» list; the admin section «Reklama e’lonlari» is kept.                                                                                                |
| Premium card in the sidebar (`PremiumSideCard`)                                                                         | Premium (offer, active subscription, perks, «Obunani uzaytirish») is in the profile.                                                                                                |
| Home banner, achievements preview, quick links, push invite, avatar hero                                                | Replaced by the new home page. Notifications are switched on from the bell or the profile. The top-10 avatar is set by tapping the profile picture (or the own row in the ranking). |
| Home page stickers in the image directory                                                                               | No longer displayed; course covers (`/visuals/courses/<id>-cover`) were added instead. Uploaded files stay stored.                                                                  |
| Library «Book of the day» banner and «random book», empty reading-stats tip, duplicate type list in the library sidebar | Filters, shelves, favourites, reading progress, stats (once reading starts) and the reader are unchanged.                                                                           |
| Paid services «launching soon» survey (suggestion form and pop-up)                                                      | Excluded feature (surveys). Users see a short «not open yet» note; their own orders stay available. Historical suggestions are kept.                                                |
| Premium upsell box on the services page, AI marketing header and statistics                                             | Services keep the catalogue, ordering, orders, files and private order conversations.                                                                                               |
| Arena hero banner with statistics, gradient category tiles, large footer banner                                         | Arena keeps all games, tools, live quizzes, PIN join and the catalogue.                                                                                                             |
| Arena in-game room chat between students                                                                                | Disabled in the platform copy of `arena.html` by `scripts/sync-legacy.mjs` (`disableRoomChat`). The source file and old `rooms/*/chat` data are untouched.                          |
| Status and module filters on the main course topic list; large topic covers and point breakdowns on topic cards         | Topic cards are compact rows; the point breakdown stays on the topic page. Grouped courses keep their module filter.                                                                |
| Decorative sign-in animations, full-screen violet sign-in page                                                          | Calm light page with the configured brand.                                                                                                                                          |
| `app/motion.css`, `components/illustration.tsx`, static `public/manifest.webmanifest`                                   | Replaced by the design system and `app/manifest.ts`.                                                                                                                                |

The general student chat had already been removed in earlier work; private conversations with the
administrator («Adminga xabar», service order chats, payment and course access messages) remain.

## Preserved

All API routes and their data formats, authentication (including legacy codes and Google), role
checks, database rules, academic and reading data, payments and Premium, service orders and
their conversations, notifications, legacy presentations and their scoring engine, PWA and the
Play Market app behaviour, and old hash links (`#chat`, `#ranking`, `#badges`, `#library/...`,
`#services/mine`, `#arena/...`).

## Tests

- `tests/site-settings.test.ts`: branding and home layout (administrator only, validation, colour
  contrast, images, reset) and the module registry (live modules only, at most five on phones).
- Browser tests were updated for the new structure (home page, course rows, profile folds and avatar,
  announcements list in the bell menu, services launch note, arena header, library filters, branding in the
  editor);
  `tests/browser/motion.spec.ts` was removed together with `app/motion.css`.
- Phone layouts are checked at 320–412 px with long names, enlarged text and long unbroken words
  (`tests/browser/mobile-layout.spec.ts`); ranking tabs, the library toolbar and home section headers
  wrap or share the width instead of widening the page.
