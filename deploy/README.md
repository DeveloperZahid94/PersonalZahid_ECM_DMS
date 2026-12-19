# Putting the shop online

> On **Render** instead (free, nothing to install on a server): see [RENDER.md](RENDER.md).

The shop runs on the same server as arn-me.com, next to it and apart from it: its own folder
(`/var/www/crimson`), service, port, database, nginx site and certificate. Nothing of arn-me is changed.

After the first setup, every push to `main` builds the shop and installs it.

## First time

1. **Address.** Where your domain is managed, add a DNS record: type `A`, name `shop`
   (for shop.arn-me.com; use `@` for a whole new domain), value = the server's IP address.
2. **Server.** In the project folder on your PC:

       powershell -ExecutionPolicy Bypass -File deploy\Setup-Server.ps1

   Answer the questions and type the server password twice. At the end it shows the
   **Super Admin password once**. Write it down.
3. **GitHub.** A page opens by itself. Name: `DEPLOY_KEY`. Secret: press Ctrl+V. Click *Add secret*.
4. **Go.** Commit everything (with `deploy/server.conf` and `deploy/known_hosts`) and push to `main`.
   Watch it under *Actions* on GitHub.
5. **Shop.** Open `https://your-address/super-admin`, sign in, and make an admin, the colours,
   email and Razorpay keys.

## Later

- **Change the database:** add a file `Database/YYYY-MM-DD_What.sql`. It runs once, with the next release.
- **A release does not start:** the previous version comes back by itself; *Actions* shows why.
  Database scripts are not undone, but a backup is made just before they run.
- **On the server** (as root):

  | Command | What it does |
  |---|---|
  | `crimson-superadmin-password` | Sets and shows a new Super Admin password |
  | `crimson-backup` | Backs up the database now (also runs every night; 14 are kept in `/var/backups/crimson`) |
  | `journalctl -u crimson -n 100` | Last messages of the shop |
  | `systemctl restart crimson` | Restarts the shop |

- **Keep safe, outside the server:** `/etc/crimson.env`, `/var/www/crimson/shared` (pictures and keys)
  and a recent backup. The nightly backup holds the database only, not the pictures.
- **Different address or a new server:** run `Setup-Server.ps1` again.
