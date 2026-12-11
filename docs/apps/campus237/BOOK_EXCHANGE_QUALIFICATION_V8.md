# CAMPUS237 BOOK EXCHANGE — V8 hosted qualification and recovery
Date: 11 December 2026. No production mutation or cost commitment.
## Hosting gate
Supabase FAMILLE-NAXA (idupfjbkwjcavyisxteo), PostgreSQL 17.12, application campus237 planned, candidate schema absent; development branch list empty. Creation attempt for campus237-books-qualification returned explicit cost confirmation requirement, quoted USD 0.01344/hour (USD 9.6768/30 days continuous compute; other usage may apply). No branch created. Do not confirm cost until owner explicitly agrees. Do not substitute either existing production project for qualification.
## Controlled hosted sequence
- After cost consent and branch creation, verify branch project_ref differs from main, no production data copied, inspect family schema, branch API settings and privileges. Do not merge branch.
- Apply qualified candidate schema and role catalogue exclusively to branch. Verify tables, force RLS, restricted roles, no API-role grants; run security advisors and inspect inherited role grants and exposed schemas. Keep main untouched.
- Approved school source owners supply public keys, signed snapshots and verified enrolment/guardian grants. Provision only synthetic test identities in isolated branch via approved Auth mechanisms; no real guardian status inferred. Confirm signed-source expiry/revocation and role isolation.
- Configure HTTPS host using branch issuer and server-only secrets; run real cookie and bearer/native tests, then notification inbox with consent and cron disabled until explicit authorization. Distinguish database insertion from human receipt, push and email.
- Keep operational readiness check fail-closed, no automatic go-live, preserve independent field acceptance and security review.
## Recovery qualification
tests/campus-books-restore.sh restricted to ephemeral GitHub Actions postgres service. Logical pg_dump custom format then pg_restore into distinct books_restore DB in same cluster; compare SHA-256 canonical row manifests for all eight candidate tables and family inbox, check HD bytes, revoked guardians, 50001 historic events, force RLS and default-deny scope, API and source privileges. No backup of hosted production or actual user data. This does not test recreation of cluster-global roles, isolated-host disaster recovery, encryption of offsite backups, actual RPO/RTO or PITR. Temporary backup removed by trap, no upload.
## Release gate
Do not claim hosted readiness or go-live until branch migration, real Auth/API and Android, sources, notification transport and recovery in independent target are evidenced. Android simulated 72h retention test is not physical 72h endurance. A production activation or migration requires separate explicit authorization.
