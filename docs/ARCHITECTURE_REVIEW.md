# Architecture, security and hosting review

**Date:** 2027-01-01
**Scope:** `docs/GDD.md`, `README.md`, `.kiro/steering/project-context.md`, `docker-compose.yml`, `Dockerfile`, `.env.example`, `.github/workflows/security.yml`, `packages/server/src/index.ts`.
**Limit:** Only roadmap Task 1 (scaffold) is built. The server has a `/health` route and nothing else. This reviews the design, not working code. Prices are estimates from memory, not live quotes. Check them in the AWS Pricing Calculator before committing.

## 1. Verdict

The architecture is sound for the alpha target (50 to 100 bots, a few dozen testers). The core choices are right: server-authoritative play, schema-validated messages, transactions for item and currency moves, chunk-based interest management, and zones and houses as instances. The gaps are persistence timing, scheduled jobs, production hardening and backups.

## 2. Architecture gaps (priority order)

1. **Persistence during a tick.** The GDD requires that nothing duplicates or is lost, but does not say when in-memory state reaches Postgres. Write anything that moves items or currency inside a transaction before acknowledging it to the client. Transient state (position) can be flushed in batches. Add idempotency keys so a retry after a crash cannot apply a move twice.
2. **Scheduled work.** House decay, housekeeper, insurance expiry, listing expiry and the Saturday auction close (with the 5-minute anti-snipe extension) need one durable scheduler. Store due times in UTC in the database. Take a row or advisory lock when a job runs. Catch up jobs missed during an outage. Escrow and bid extensions must be race-safe under concurrent bids.
3. **Single process.** One Node process runs the tick, WebSockets and jobs. Fine for alpha. Keep zone state behind an interface so a zone can move to its own process later.
4. **WebSocket hardening.** Require wss, check Origin, send the auth token in the first message (not the URL), cap message size, rate limit per connection and per account, send heartbeats (proxies drop idle sockets), and cap queued bytes per slow client.
5. **Backups.** Nightly dumps can lose 24 hours of trades. Use WAL archiving (pgBackRest or WAL-G) to off-site object storage, and run a restore test before the alpha opens.
6. **Audit and moderation.** Make item-move audit logs append-only. Define retention for chat and report logs, because they hold personal data.
7. **Doc drift.** The GDD says pnpm 9. The repo uses pnpm 10.

## 3. Security issues in the current config

Fine for local dev, dangerous if copied to a server:

- **Postgres is published on host port 5432 with a default password.** Docker published ports bypass host firewalls such as ufw. In production, publish no Postgres port.
- **The server listens on `0.0.0.0`.** Fine inside a container. Publish it only to `127.0.0.1`, a tunnel or a load balancer.
- **Bind-mounted source and a root container.** Production needs a multi-stage build, a non-root user, a read-only filesystem, no bind mounts, and base images pinned by digest.
- **Secrets.** Use a secrets manager or Docker secrets in production, not `.env` defaults.
- **CI.** Semgrep and OSV are in place. Add secret scanning and a container image scan.

## 4. Hosting options (approximate, monthly, US regions)

| Option | $/mo | Security posture | Fit |
|---|---|---|---|
| Hetzner VPS, EU (CX23) | 7 to 10 | You harden it | Cheapest, if players are in Europe |
| Hetzner VPS, US (CPX21) | 32 to 37 | You harden it | About the same cost as AWS option A (see section 8) |
| DigitalOcean, Vultr, Linode | 24 | Same, plus cloud firewall | Simple tooling |
| AWS Lightsail | 24 | Same, AWS upgrade path | Good if AWS later |
| AWS, single EC2 (section 5, option A) | 35 to 45 | IAM, SSM, security groups, CloudFront + WAF | AWS-only, lean |
| AWS, ECS Fargate + RDS + ALB (option B) | 100 to 170 | Strongest isolation and patching | Overbuilt for alpha |
| Fly.io, Railway | 20 to 40 | Managed platform, less control | Fine, Postgres is yours |

## 5. AWS-only pricing (us-east-1, on-demand, estimates)

Assumptions: one environment, alpha traffic under 100 GB per month outbound, ARM (Graviton) instances, 50 GB database.

### Option A: one EC2 instance, everything in containers

| Item | $/mo |
|---|---|
| EC2 t4g.medium (2 vCPU, 4 GB) | 24.5 |
| EBS gp3 50 GB | 4 |
| Public IPv4 address | 3.7 |
| EBS snapshots and S3 WAL backups | 2 to 5 |
| CloudFront (static client and WebSocket proxy, free tier) | 0 to 2 |
| AWS WAF (1 web ACL, a few rules, low request volume) | 7 to 10 |
| Route 53 hosted zone | 0.5 |
| CloudWatch logs and alarms | 2 to 4 |
| **Total** | **about 45 to 55** (35 without WAF) |

- Security: security group allows inbound only from the CloudFront origin-facing managed prefix list. Use SSM Session Manager instead of SSH. Enforce IMDSv2. Postgres stays on the private Docker network. Use an instance role with least privilege. Store secrets in SSM Parameter Store (free for standard parameters).
- A one-year Compute Savings Plan cuts the instance cost by roughly a third.
- Staging: a second t4g.small adds about $20.
- Weakness: one instance is one failure domain. Recovery means restoring from a snapshot and WAL.

### Option B: ECS Fargate, RDS and ALB

| Item | Single AZ $/mo | Multi-AZ $/mo |
|---|---|---|
| Fargate, 1 task of 1 vCPU / 2 GB ARM (2 tasks for Multi-AZ) | 29 | 58 |
| ALB (including public IPv4 addresses) | 22 to 28 | 22 to 28 |
| RDS PostgreSQL db.t4g.small, 20 GB gp3 | 26 | 50 |
| NAT gateway (or VPC endpoints instead) | 0 to 35 | 35 |
| Secrets Manager, ECR, CloudWatch | 8 to 12 | 10 to 15 |
| WAF | 7 to 10 | 7 to 10 |
| CloudFront, Route 53 | 1 | 1 |
| **Total** | **about 100 to 140** | **about 165 to 200** |

- Security: private subnets, RDS not publicly reachable, automated backups with point-in-time recovery, IAM task roles, managed patching.
- Caveat: game state lives in the server's memory, so a second task adds failover only, not capacity. Capacity needs zone sharding, which the design does not have yet.
- Staging: a scaled-down copy adds about 50 to 60.

### Recommendation within AWS

Start with option A, with CloudFront and WAF in front and PITR-style backups to S3. Move to option B when you need high availability, or when concurrent players pass a few hundred, or when real-money features or compliance rules arrive. Because everything already runs in containers, that move is cheap.

## 6. Open questions that change this advice

- Where are the players? This decides the region. WebSocket latency matters for tick-based play.
- Is a non-AWS host acceptable? In Europe Hetzner costs about a fifth as much. In the US it costs about the same (section 8).
- Is there a compliance requirement (for example children's data rules, given the 13+ age gate)?

## 7. Suggested next steps

1. Write the production Compose or task definition with the fixes in section 3.
2. Add the scheduler and persistence rules (section 2, items 1 and 2) to the GDD technical design. The steering file asks to confirm GDD decision changes first.
3. Add WAL backups and a restore test to roadmap Task 7 (deployment and first playtest).

## 8. Hetzner compared with AWS

Hetzner raised prices twice in 2026 (1 April, which also hit existing servers, and 15 June, for new orders and resizes). Older figures for Hetzner, including the first draft of this review, are out of date. Prices below come from secondary sources dated Oct to Dec 2026 and vary by source (for example IPv4 included or not). Check the Hetzner Console before ordering. Sources: [RichHost review](https://richhost.org/en/hetzner-review.html), [Remarkable Cloud](https://remarkablecloud.com/blog/hetzner-alternatives/), [Hetzner price adjustment table](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/).

### 8.1 Cost

| Item | Hetzner EU (CX23) | Hetzner US (CPX21) | AWS option A |
|---|---|---|---|
| Machine | 2 vCPU, 4 GB, 40 GB NVMe | 3 AMD vCPU, 4 GB, 80 GB | 2 vCPU Graviton, 4 GB, 50 GB EBS |
| Server, with IPv4 | about 6 EUR | about 32 to 37 USD | about 32 USD |
| Included outbound traffic | 20 TB | 2 TB | 100 GB (CloudFront adds 1 TB free) |
| Overage | 1 EUR per TB | 1 EUR per TB | about 90 USD per TB |
| Backups | 20% of server price, or snapshots at 0.0143 EUR per GB | same | snapshots plus S3 WAL, 2 to 5 USD |
| Firewall and DDoS | Cloud Firewall free. Add Cloudflare free tier | same | Security group, CloudFront, Shield Standard free. WAF 7 to 10 USD |
| Secrets, logs, alarms | Self-managed | Self-managed | 2 to 4 USD |
| **Realistic total** | **8 to 15 USD** | **35 to 45 USD** | **35 (no WAF) to 55 USD** |
| Staging copy | about 5 USD | about 15 to 30 USD | about 20 USD |

- In Europe, Hetzner is about a fifth to a quarter of the AWS price.
- In the US, the price gap is mostly gone. The cheap CX and CAX lines are sold only in Germany and Finland.
- Hetzner billing is hourly and capped monthly. A stopped server still bills.
- Existing servers kept their old price after 15 June. New orders and resizes use the new list.

### 8.2 Security and operations

| Topic | Hetzner | AWS |
|---|---|---|
| Identity and access | Project-level API tokens, account 2FA. No fine-grained IAM. | IAM roles, instance profiles, SSO, least privilege per resource |
| Audit trail | Limited. Rely on your own logs. | CloudTrail, VPC flow logs, Config |
| Secrets and keys | Self-managed (for example SOPS or Vault) | SSM Parameter Store, Secrets Manager, KMS |
| Shell access | SSH, key-only | SSM Session Manager, no open port 22 |
| Network isolation | Private networks and Cloud Firewall | VPC, security groups, prefix-list lock to CloudFront |
| DDoS | Basic network protection. Use Cloudflare in front. | Shield Standard free, WAF, CloudFront |
| SLA | Effort-based 99.9% target, no service credits | Published SLAs with credits |
| Support | Email and ticket. Reviews report slow replies and account checks (ID or prepayment) on new accounts. | Paid plans from about 29 USD per month |
| Managed Postgres | None | RDS, point-in-time recovery |
| Growth path | Load balancers, private networks, dedicated servers | Everything in option B and beyond |

### 8.3 Risks specific to Hetzner

- Two price rises in one year. Budget for another.
- New accounts can be asked for ID or a prepayment, and orders can be delayed or refused. Reviews also mention servers terminated without warning. Keep off-site backups you control.
- Email ports 25 and 465 are blocked at first. Use an external SMTP service on port 587 for password-reset mail.
- US capacity is AMD only, with less included traffic, so a traffic spike or DDoS costs more than in Europe.

### 8.4 Decision rule

**Working assumption (2027-01-01):** the player base is unknown. The owner guesses it is mostly in the US. This review therefore recommends AWS option A in us-east-1. Revisit when alpha signups show where players are.

- **Players mostly in Europe:** Hetzner CX23 (Germany or Finland) behind Cloudflare Tunnel, with WAL backups to a separate provider. About 10 to 15 USD per month, which is the best value.
- **Players mostly in the US:** Cost is about equal. Choose AWS option A for IAM, audit logs, Session Manager, published SLAs and a direct path to RDS and Fargate.
- **Either way:** keep everything in containers so the host can change. Put Cloudflare or CloudFront in front, and send backups off the provider that runs the server.
