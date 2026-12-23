# UNFOLD — Supabase Authentication & Cloud Publishing Setup

Authentication, cloud progress sync, and live admin-only publishing (without redeploying) are wired into `assets/auth.js` and `supabase/schema.sql`, **disabled safely by default** until you attach your own Supabase project.

> **Status:** Not yet configured or tested against a live Supabase project. Until you add your URL and public anon key in `assets/config.js`, UNFOLD runs cleanly in guest/browser-local mode.

## Step 1 — Create a free Supabase project
1. Sign in at https://supabase.com/dashboard and click **New project**.
2. Save the database password securely.

## Step 2 — Run the schema & RLS policies
1. Open **SQL Editor → New query**.
2. Copy the entire contents of `supabase/schema.sql` and click **Run**.
3. This creates `profiles`, `published_cases`, `user_progress`, `drill_attempts`, and `user_activity_days` with Row Level Security (RLS) enabled on every table.

## Step 3 — Enable authentication providers
1. Go to **Authentication → Providers**:
   - **Email:** enabled by default. Configure confirmation email template and Site URL under **Authentication → URL Configuration**.
   - **Google:** toggle on **Google**, add your OAuth Client ID and Client Secret from Google Cloud Console, and add the Supabase callback URL (`https://<your-ref>.supabase.co/auth/v1/callback`) to Google's authorized redirect URIs.
2. Add your local preview URL (`http://localhost:5500/app.html`) and deployed URL to **Authentication → URL Configuration → Redirect URLs**.

## Step 4 — Connect `assets/config.js` (public keys only)
1. Go to **Project Settings → API**.
2. Paste **Project URL** and the **anon / public** key (**never** the `service_role` secret key!) into `assets/config.js`:

```js
supabase: {
  url: 'https://YOUR_PROJECT_REF.supabase.co',
  anonKey: 'YOUR_PUBLIC_ANON_KEY'
}
```

## Step 5 — Promote your account to Administrator
1. Sign in to UNFOLD once with your own email or Google account.
2. In the Supabase SQL Editor, run:

```sql
update public.profiles
set role = 'admin'
where email = 'your-email@example.com';
```

3. Refresh UNFOLD. Your profile now shows the **Admin** badge, unlocking the protected Creator Studio & live Publish/Unpublish workflow. Regular users cannot view drafts, access Studio, or mutate `published_cases` (enforced by PostgreSQL RLS).

## Security checklist
- Never commit or paste `service_role` keys into frontend files.
- Always keep RLS enabled on every table in `public`.
- Users can only read/write their own `user_progress`, `drill_attempts`, and `user_activity_days`, and cannot escalate their own `role`.
