# Mobelea.com

**Give Furniture a New Home.** Mobelea is a free customer-to-customer marketplace for new and used furniture in Egypt. Listings are free and there are no commissions. Buyers contact sellers directly through Mobelea messages or WhatsApp. There is no checkout and no payment collection.

- Arabic (RTL) and English (LTR), with the language choice saved
- All 27 Egyptian governorates and their main cities, 13 furniture categories with subcategories, prices in EGP
- Real SMS phone verification (Supabase Auth). A user cannot publish ads, open a store or message sellers until their phone is verified.
- Individual sellers and professional stores with their own store pages
- Every ad starts as **pending** and goes live only after an admin approves it. Statuses: draft, pending, active, rejected, paused, sold, expired. Ads expire after 60 days and can be renewed.
- Search with filters, favorites, internal messaging with photo attachments (realtime), blocking and reporting
- Verified reviews. Only a buyer the seller marked as the purchaser can review, and every review is moderated.
- Admin panel: dashboard, ad approval queue, users, reports, reviews, stores, categories, locations, website content (banners, homepage sections, pages, contact details, translation overrides) and an audit log
- SEO: per-page titles and meta tags, Open Graph, canonical URLs, JSON-LD, `robots.txt` and a dynamic `sitemap.xml`

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Vite, react-router, plain modern CSS (logical properties for RTL/LTR) |
| Backend | Supabase: Postgres, Auth (phone OTP and email), Storage, Row Level Security, Realtime, pg_cron |
| Hosting | Vercel (static SPA plus one serverless function for the sitemap) |

Supabase is the backend, so there is no separate API server. All business rules live in the database and are enforced there:

- **RLS policies** on every table.
- **Guard triggers.** These stop users from approving or featuring their own ads, editing protected fields, making invalid status changes, giving themselves admin rights, or reviewing without a confirmed purchase.
- **`security definer` RPCs** for search, conversations, contact reveal and the admin statistics.
- **Rate limits** on ad creation, messages, reports and reviews.

The frontend checks are only for convenience.

## Project structure

```
src/
  components/    reusable UI (cards, selects, modals, gallery, uploader…)
  layouts/       main, account and admin layouts
  pages/         public pages, auth/, account/, admin/
  contexts/      i18n, auth, reference data, favorites, unread counts, toasts
  services/      Supabase data access (ads, messages, stores, admin…)
  hooks/ utils/ types/ translations/ styles/
supabase/
  migrations/    schema, triggers, RLS, RPCs, storage, seed data
  tests/         rls_smoke_test.sql (runs in a transaction and rolls back)
api/sitemap.ts   Vercel function that serves /sitemap.xml
public/          favicon, icons, Open Graph image, robots.txt, manifest
```

## Local setup

Requirements: Node 20+ and npm.

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:5173
```

`.env.local`:

```
VITE_SUPABASE_URL=https://djdkanincjwhgkhqyivb.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key from Supabase → Project Settings → API Keys>
VITE_SITE_URL=http://localhost:5173
```

Only the **publishable (anon) key** is used in the browser. Never put the service-role or secret key in any `VITE_` variable or commit it. `.env*` files are git-ignored except `.env.example`.

Other scripts: `npm run build` (type check and production build), `npm run lint`, `npm run preview`, `npm run gen:types` (needs the Supabase CLI and `supabase login`).

## Database

The live Supabase project (`mobelea`, eu-central-1) already has every migration in `supabase/migrations` applied, in filename order. To set up a fresh project, run them in order with the Supabase CLI (`supabase link` then `supabase db push`) or paste them into the SQL editor one by one.

To verify the security rules, run `supabase/tests/rls_smoke_test.sql` in the SQL editor. It creates test users, ads, messages and reviews, checks around 30 rules, prints `ALL CHECKS PASSED`, and rolls everything back.

## Phone verification switch

SMS verification is currently **off**, at the site owner's request, until an SMS provider is connected. People sign up with their mobile number and a password, and can post and message right away. Under the hood the number is mapped to a login email `20XXXXXXXXXX@phone.mobelea.com`, and nothing is ever sent to it. That needs **Authentication → Sign In / Providers → Email → "Confirm email" turned OFF** in Supabase. Password reset by SMS is unavailable in this mode, so users contact the team instead. Unverified accounts never receive admin roles automatically.

To turn SMS verification back on, connect the SMS provider (below). Then set `VITE_REQUIRE_PHONE_VERIFICATION=true` in the build environment, and run `update public.site_settings set value = 'true' where key = 'auth.require_phone_verification';`.

## Required Supabase configuration (dashboard)

These settings cannot be stored in the repository. Set them before launch.

1. **SMS provider (required for sign-up).** Go to Authentication → Sign In / Providers → Phone. Enable it and connect an SMS provider that delivers to Egyptian numbers (Twilio, Vonage, MessageBird or Textlocal), or use a *Send SMS* auth hook. Until this is done, sign-up and phone verification show "SMS sending is not configured yet". OTPs are never simulated.
2. **URL configuration.** Go to Authentication → URL Configuration. Set *Site URL* to `https://mobelea.com` and add these redirect URLs: `https://mobelea.com/**`, `http://localhost:5173/**` and your Vercel preview domain.
3. **Email.** Email is optional for users, and is used for password reset links and email change confirmation. Configure a custom SMTP sender (Authentication → Emails) for production deliverability.
4. **Optional: image transformations.** On a Pro plan you can set `VITE_IMAGE_TRANSFORMS=true` to serve resized ad thumbnails. Images are already compressed to WebP (max 1600px, about 1 MB) in the browser before upload.

## Administrators

The account 01001121612 is an administrator. Administrators grant or remove the admin and moderator roles for other users in **Admin → Users**, through the `admin_set_role` database function. Nobody can change their own roles, and the last administrator cannot be removed. Every change is written to the audit log.

### Creating the first administrator (fresh database)

Admin rights can only be granted from a trusted backend context, never from the website. After the person has signed up, run this in the Supabase SQL editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where phone = '201XXXXXXXXX';   -- or: where email = 'you@example.com'
```

You can also pre-authorise a number before that person signs up. They get the role automatically the moment they confirm that number by SMS code (01001121612 is already pre-authorised as admin):

```sql
insert into public.admin_invites (phone, role) values ('2010XXXXXXXX', 'admin');
```

Use `'moderator'` instead of `'admin'` for a moderator. Moderators can approve and reject ads, handle reports and moderate reviews. Only admins can manage users, stores, categories, locations, content and the audit log. To revoke a role, delete the matching row from `public.user_roles`.

## Deploying to GitHub Pages

`.github/workflows/deploy-pages.yml` builds the site and publishes it to `https://osmanovich91-dotcom.github.io/mobelea/` on every push to `main`. One-time setup: go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. With the default "Deploy from a branch" setting, GitHub serves the unbuilt source code, and you get a blank white page. Pages can't rewrite deep links, so this build uses hash URLs (`/mobelea/#/search`). Add the Pages URL to the Supabase redirect URLs.

## Deploying to Vercel

1. Import the GitHub repository in Vercel. The framework (Vite) and the settings in `vercel.json` are detected automatically.
2. Add these environment variables for Production and Preview:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SITE_URL=https://mobelea.com`
   - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SITE_URL`, which the sitemap function uses
3. Deploy, then add the `mobelea.com` domain and update the Supabase URL configuration (above).

`vercel.json` rewrites all routes to the SPA, serves `/sitemap.xml` from `api/sitemap.ts`, caches hashed assets for a year and adds basic security headers.

## Future paid features

The data model and the admin panel include feature flags (`site_settings.features`) for paid ad promotion, store subscriptions and email/SMS notifications. They are **disabled** and cannot be switched on from the UI. Ad featuring exists, but only admins can set it, free of charge. No payment or checkout code exists.

## Known limitations

- This is a client-rendered SPA. Google renders JavaScript, but some social networks' link previews only see the default Open Graph tags in `index.html`, not per-ad tags. Server-side rendering or prerendering of `/ad/*` would fix that if needed.
- Arabic text search uses Postgres `simple` dictionary matching plus trigram similarity, with no Arabic stemming.
