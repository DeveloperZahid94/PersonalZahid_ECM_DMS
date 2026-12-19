# Putting the shop on Render (free)

The website and the API run as one free Render service. The database is a free **Neon** database,
because Render's own free database is deleted after 30 days. Everything else (setting up the database,
keys, updates) happens by itself. The settings are in `render.yaml` in the project folder.

## One time: about 15 minutes

### 1. Database (Neon)
1. Go to **neon.com** and sign up (the GitHub button is quickest).
2. Create a project: any name, any region, leave the rest as it is. `region` in `render.yaml` must be the
   same place (now `ohio`, next to Neon's US East 2 / Ohio).
3. Click **Connect**, show the password, then **copy** the connection string. It starts with `postgresql://`; keep it for step 2.

### 2. Shop (Render)
1. Go to **render.com** and sign up with **GitHub**. Allow it to see this repository.
2. Click **New** → **Blueprint**, then choose this repository. Render reads `render.yaml`.
3. It asks for **DATABASE_URL**: paste the Neon string, then click **Deploy Blueprint**.
4. Wait about 10 minutes for the first build. The service shows **Live** when it's ready.

### 3. Sign in
1. In Render, open the service, then **Environment**, then show **SuperAdmin__InitialPassword** and copy it.
2. Open your shop's address (at the top of the service page, such as `https://crimson-n-nuts.onrender.com`)
   and add `/super-admin`. Sign in with that password, then **change it** under Super Admin.
3. Create your admin. Then set up email (a Brevo or Resend key), Razorpay and the shop's look.
   The shop starts empty; products on your PC are not copied.

## After that
- **Updates:** push to `main`. GitHub builds it first, and Render installs it only if the build passed
  (about 5–10 minutes). When an update fails, the previous version keeps running.
- **Database changes:** add a script named `YYYY-MM-DD_What.sql` to `Database/`. It runs once, on the
  next start. A script that fails stops the update and leaves the shop as it was.
- **Never change** the values Render made up (`JwtSettings__SecretKey`, `EmailService__EncryptionKey`,
  `DataProtection__Secret`). Changing them signs everyone out, and saved email and payment keys stop working.
- **Backup:** Super Admin → database → download backup.

## Limits of the free plans
- The shop **sleeps after 15 minutes** without visitors. The next visitor waits about a minute.
  Before showing it to someone, open it a minute early. A paid Render plan (about $7 a month) never sleeps.
- Neon free: 1 GB of data (photos included; they are made smaller before upload) and a limited number of
  database hours a month. The database sleeps a few minutes after the last visitor, so a small shop
  should stay within it; Neon's dashboard shows how much is used.
- Email: Render's free plan blocks the usual mail-server ports, which is why this app sends through
  Brevo or Resend.

## Something wrong?
Render → the service → **Logs** shows what the shop is doing, and why a start failed.
