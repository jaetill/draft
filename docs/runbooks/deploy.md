# Deploy

Draft is a static SPA hosted at `draft.jaetill.com` on S3 + CloudFront. Auto-deploys via `.github/workflows/deploy.yml` on push to `master`.

## What happens on a merge (workspace ADR-0056)

`deploy.yml` calls `ship.yml`, which:

1. **build**: builds, checks that the Lambda starts, uploads source maps to Sentry and syncs `dist/` to `s3://jaetill-draft/preview/`.
2. **publish**: syncs `dist/` to the root of the bucket, invalidates CloudFront, publishes a Lambda version and points the `production` alias at it. Then it checks the live site: the new version is served, its files are there, and the app starts.

Nobody approves it. If anything fails, `deploy.yml` runs `ship.yml` again for the last commit that passed, and opens an issue.

### The `production` environment must accept only `master`

The AWS deploy role trusts any workflow run in this environment. Without the branch rule, a workflow on any branch could deploy. `scripts/configure-deploy-protection.ps1` in the workspace repo sets it. Check it under Settings → Environments → production → Deployment branches.

## Manual deploy

```sh
npm install
npm run build

aws s3 sync dist/ s3://jaetill-draft/ --delete
aws cloudfront create-invalidation --distribution-id E29VATR5EV095C --paths "/index.html"
```

## Rollback

A broken deploy goes back by itself. To go back later, for something the check didn't notice:

```sh
git revert <bad-sha>
git push origin master
```

CloudFront caches invalidate within ~30 seconds. SPA fallback (403/404 → /index.html) handles route changes.
