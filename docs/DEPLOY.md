# Deploying to one VPS

This is for someone doing it for the first time. You need a small Linux server (a VPS), a domain name, and about an hour. The host company is your choice: any provider that gives you a Linux VPS with a public IP works. Suggested size: 2 vCPU, 4 GB RAM, 40 GB disk (GDD section 14).

What you get: one server running four containers with Docker Compose (`docker-compose.prod.yml`).

| Container  | Job                                                                           | Reachable from the internet? |
| ---------- | ----------------------------------------------------------------------------- | ---------------------------- |
| `caddy`    | HTTPS, serves the game page, passes `/ws` and `/api` to the game server       | Yes, ports 80 and 443 only   |
| `server`   | The game server (Node)                                                        | No                           |
| `postgres` | The database                                                                  | No                           |
| `backup`   | Dumps the database every night                                                | No                           |

The game server and the database are on a private Docker network with no route to the internet. Caddy is the only door. Every container has a read-only file system, and the game server, Caddy and the backup job run as normal users, not root.

Files: `Dockerfile.prod`, `docker-compose.prod.yml`, `deploy/Caddyfile`, `deploy/backup.sh`, `deploy/restore-test.sh`, `.env.prod.example`.

## 1. Before you start

- A domain name you control, and access to its DNS settings.
- A VPS with Ubuntu 24.04 LTS (or another current Linux), and SSH access to it.
- Decide where backups will be copied to outside the server (section 9).

## 2. Provision the server

1. Create the VPS at your provider. Choose a region near your players. Add your SSH key.
2. Note its public IPv4 address (and IPv6 if it has one).
3. Connect: `ssh root@<server-ip>`.
4. Make a normal user and stop using root:
   ```
   adduser deploy
   usermod -aG sudo deploy
   mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/ && chown -R deploy:deploy /home/deploy/.ssh
   ```
   Open a second terminal and check `ssh deploy@<server-ip>` works before going on.
5. Turn off password login and root login over SSH: set `PasswordAuthentication no` and `PermitRootLogin no` in `/etc/ssh/sshd_config`, then `sudo systemctl restart ssh`.
6. Update the system: `sudo apt update && sudo apt -y upgrade`. Turn on automatic security updates: `sudo apt -y install unattended-upgrades`.
7. Firewall. Only SSH, HTTP and HTTPS may come in:
   ```
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw allow 443/udp
   sudo ufw enable
   ```
   Also use the firewall in your provider's control panel if it has one. Docker publishes ports around `ufw`, which is why this stack publishes only Caddy's ports and nothing else.

## 3. Install Docker

Follow the official steps for your system at <https://docs.docker.com/engine/install/ubuntu/> (Docker Engine with the Compose plugin). Then:

```
sudo usermod -aG docker deploy      # log out and back in afterwards
docker --version
docker compose version
```

## 4. Point the domain at the server

At your DNS provider, add an `A` record for the name you chose (for example `game.example.com`) with the server's IPv4 address, and an `AAAA` record if you have IPv6. Wait until it resolves:

```
dig +short game.example.com
```

Do this before the first start. Caddy asks Let's Encrypt for a certificate as soon as it runs, and that only works when the name already points at this server and ports 80 and 443 are open. If you start too early it retries by itself, but Let's Encrypt limits failed attempts per hour.

## 5. Get the code and the settings

```
git clone https://github.com/TyArndt/untitled-game.git
cd untitled-game
cp .env.prod.example .env
chmod 600 .env
openssl rand -hex 24          # copy the output: this is the database password
nano .env
```

In `.env` set:

- `DOMAIN` to your name, for example `game.example.com`.
- `PUBLIC_ORIGIN` to `https://` plus the same name, for example `https://game.example.com`. No slash at the end.
- `POSTGRES_PASSWORD` to the random value from above.

`.env` holds the only secret. It is not in git (`.gitignore`). Do not paste it in chat or email. Keep a copy in your password manager: without it you cannot use the database volume.

## 6. Start

```
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

The first build takes a few minutes. After about a minute all four services should be `Up`, and `postgres`, `server` and `backup` should say `(healthy)`. Then open `https://game.example.com` in a browser: you should see the sign-in page with a valid certificate. Sign up, make a character, and walk. Look at the logs if something is wrong:

```
docker compose -f docker-compose.prod.yml logs --tail 50 caddy
docker compose -f docker-compose.prod.yml logs --tail 50 server
```

Common first-time problems:

| Symptom                                   | Cause and fix                                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Certificate errors in the browser         | DNS not pointing here yet, or port 80 or 443 blocked. Check `dig`, `ufw status` and the provider firewall. |
| Page loads but "Offline. Reconnecting..." | `PUBLIC_ORIGIN` does not match the address in the browser. Fix `.env`, then `up -d` again.              |
| `set POSTGRES_PASSWORD in .env`           | `.env` is missing or not in the folder you run the command from.                                        |
| Server keeps restarting                   | `docker compose ... logs server`. A wrong database password after the first start shows here (see below). |

The database password is stored in the database volume the first time Postgres starts. Changing `POSTGRES_PASSWORD` in `.env` later does not change it. To change it on purpose, run `ALTER USER` inside the database, then edit `.env`.

## 7. Update to a new version

```
cd untitled-game
git pull
docker tag untitled-game-server:prod untitled-game-server:previous   # keep the old image for rollback
docker tag untitled-game-web:prod untitled-game-web:previous
docker compose -f docker-compose.prod.yml exec -T backup backup.sh once   # a fresh backup first
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

Players are disconnected for a few seconds while the server restarts. The server saves positions when it stops, and database changes (migrations) run by themselves at start.

## 8. Roll back

If the new version is broken:

1. Go back to the old code: `git log --oneline` to find the last good commit, then `git checkout <commit>`.
2. Rebuild and start: `docker compose -f docker-compose.prod.yml up -d --build`.

Migrations only go forward. If the new version changed the database and the old code cannot use it, restore the backup you took before the update (section 10) after step 1. Without that backup you cannot undo a migration. When you are ready to follow the main branch again: `git checkout main && git pull`.

## 9. Backups

The `backup` container makes a dump when it starts and every night at 03:00 UTC (`BACKUP_HOUR_UTC`). Files are in the Docker volume `backups`, named `game-YYYYMMDD-HHMMSS.dump`. It keeps 14 days (`BACKUP_KEEP_DAYS`). It reports `healthy` while the newest dump is under 26 hours old.

List them and make one now:

```
docker compose -f docker-compose.prod.yml exec backup ls -lh /backups
docker compose -f docker-compose.prod.yml exec -T backup backup.sh once
```

A backup that sits on the same server is lost if the server is lost. Copy them somewhere else every day. The simplest way is to copy the newest one to your own computer:

```
docker compose -f docker-compose.prod.yml cp backup:/backups/<file>.dump .
scp deploy@<server-ip>:untitled-game/<file>.dump ~/game-backups/
```

For an automatic copy, use a tool such as `rclone` to an object storage bucket from a cron job on the server. This is not set up yet (section 14).

## 10. Restore

**Test a backup (safe, do this once a month).** It restores the newest dump into a scratch database, counts the rows, and deletes the scratch database. The live database is not touched.

```
docker compose -f docker-compose.prod.yml exec -T backup restore-test.sh
```

Good output ends with `restore test OK`, and the row counts are not zero once you have players. To test a specific file: `restore-test.sh /backups/<file>.dump`.

**Restore for real** (the database is lost or damaged). This replaces all current data with the backup.

```
docker compose -f docker-compose.prod.yml stop server caddy
docker compose -f docker-compose.prod.yml exec -T backup sh -c '
  psql -d postgres -c "DROP DATABASE IF EXISTS \"$PGDATABASE\"" -c "CREATE DATABASE \"$PGDATABASE\"" &&
  pg_restore --dbname="$PGDATABASE" --no-owner --exit-on-error "$(ls -1t /backups/*.dump | head -n 1)"'
docker compose -f docker-compose.prod.yml start server caddy
```

To use a different file, replace the `ls` part with its path. If the whole server is gone: set up a new one (sections 2 to 6), stop `server` and `caddy`, copy your saved dump into the `backup` container (`docker compose cp <file>.dump backup:/backups/`), then run the restore above.

## 11. Everyday commands

Run these in the `untitled-game` folder on the server.

| Task               | Command                                                        |
| ------------------ | -------------------------------------------------------------- |
| Status             | `docker compose -f docker-compose.prod.yml ps`                 |
| Logs               | `docker compose -f docker-compose.prod.yml logs -f server`     |
| Restart the game   | `docker compose -f docker-compose.prod.yml restart server`     |
| Stop everything    | `docker compose -f docker-compose.prod.yml down` (data stays)  |
| Disk use           | `df -h` and `docker system df`                                 |

`down` keeps the volumes (`pgdata`, `backups`, `caddy_data`). `down -v` deletes them, and with them the database and all backups. Never use `-v` on a real server.

## 12. Update the pinned base images

`Dockerfile.prod` and `docker-compose.prod.yml` name the Node, Caddy and Postgres images by digest (`@sha256:...`), so a rebuild uses exactly the same bytes. To take security fixes, about once a month:

```
docker buildx imagetools inspect node:26-slim --format '{{.Manifest.Digest}}'
docker buildx imagetools inspect caddy:2-alpine --format '{{.Manifest.Digest}}'
docker buildx imagetools inspect postgres:17 --format '{{.Manifest.Digest}}'
```

Put the new values in the files, rebuild, test, and open a pull request. Moving to a new major Postgres version is not a digest change: it needs a dump and restore (section 10).

## 13. Try the production stack on your own PC

Use this to see it run before you have a server. It uses a local certificate, so the browser warns once.

1. In the repo folder (the folder that holds `docker-compose.prod.yml`), make `.env` with these lines (the password must be letters and digits only):
   ```
   DOMAIN=localhost
   PUBLIC_ORIGIN=https://localhost:8443
   HTTP_PORT=8080
   HTTPS_PORT=8443
   POSTGRES_PASSWORD=<a random value>
   ```
2. Start: `docker compose -p mateprod -f docker-compose.prod.yml up -d --build`
3. Open <https://localhost:8443> and accept the certificate warning.
4. **Stop it** from the same folder: `docker compose -p mateprod -f docker-compose.prod.yml down`. Add `-v` to also delete the test data (database, backups, certificate).

`-p mateprod` is a name for this test copy, so it does not mix with the dev stack (`docker compose up`). Use the same `-p` on every command. Run the commands in the folder that holds `docker-compose.prod.yml` (the `-f` path is relative to it). If you started it from a git worktree, run `down` from that worktree's folder, not from another checkout that lacks the file.

## 14. What is not done yet (needs the real server)

- Choosing and paying for the host, and the domain's DNS records.
- The real certificate from Let's Encrypt (the local test uses Caddy's own certificate).
- Off-server copies of the backups, and a restore on a fresh server.
- Monitoring and alerts (is the site up, is the disk filling, did the backup fail).
- Terms and privacy pages, and moderation tools (GDD section 15): needed before real players.
- A content security policy header. The game's renderer needs some relaxations, so it was left out of `deploy/Caddyfile` for now.
- The game server uses the database's main user. A limited user for the game, with the main user kept for backups and migrations, is better once real data exists.
- A container image scan in CI (ARCHITECTURE_REVIEW section 3).
- Load test on the real machine: `pnpm --filter @game/server bots -- 100 120`.
