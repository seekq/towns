# Deploy to AWS (S3 + CloudFront)

An alternative or addition to GitHub Pages. The static site goes into a **private** S3 bucket and is served over HTTPS by **CloudFront**, with compression and security headers. Only CloudFront can read the bucket. No server, Lambda or database is involved, and the app never calls the CSO at run time.

| File | Purpose |
| --- | --- |
| `template.yaml` | CloudFormation: bucket, Origin Access Control, distribution, bucket policy |
| `deploy.sh` | Creates or updates the stack, uploads `web/dist`, refreshes the cache |
| `github-deploy-role.yaml` | Optional: upload-only IAM role for GitHub Actions (OIDC, no stored keys) |
| `../../.github/workflows/aws.yml` | Optional: deploys automatically after each successful Pages build |

## 1. First deploy (from your Mac)

```sh
brew install awscli
aws configure                 # or: aws sso login
git clone https://github.com/seekq/towns.git && cd towns
npm run build                 # builds web/dist
deploy/aws/deploy.sh
```

The first run takes about 5 minutes and prints the site URL (`https://dxxxxxxxx.cloudfront.net/`). Re-run `deploy/aws/deploy.sh` to publish changes.

- The default region is `eu-west-1` (Ireland). To change it: `AWS_REGION=us-west-2 deploy/aws/deploy.sh`.
- `STACK_NAME` changes the stack name (default `irish-towns`).
- Use an IAM user or SSO role that can manage CloudFormation, S3 and CloudFront, not the account's root user.

iPhone: open the URL in Safari → Share → **Add to Home Screen**.

## 2. Optional: automatic deploys from GitHub

After step 1, create the upload-only role once:

```sh
aws cloudformation deploy --region eu-west-1 \
  --stack-name irish-towns-github \
  --template-file deploy/aws/github-deploy-role.yaml \
  --capabilities CAPABILITY_IAM
aws cloudformation describe-stacks --region eu-west-1 --stack-name irish-towns-github \
  --query "Stacks[0].Outputs[0].OutputValue" --output text
```

If the account already has the GitHub identity provider, add `--parameter-overrides CreateOIDCProvider=false`.

Then, in GitHub → **Settings → Secrets and variables → Actions → Variables**, add:

| Variable | Value |
| --- | --- |
| `AWS_ROLE_ARN` | the role ARN printed above |
| `AWS_REGION` | only if not `eu-west-1` |
| `AWS_STACK_NAME` | only if not `irish-towns` |

From then on, whenever **Test and deploy Census Explorer** succeeds on `main`, **Deploy to AWS (optional)** uploads that exact tested build, including any refreshed CSO data. You can also run it by hand from the Actions tab; a manual run rebuilds from the committed data. Without `AWS_ROLE_ARN`, the workflow is skipped.

The role works only for the `main` branch of `seekq/towns`. It can only upload to this bucket and refresh this distribution; it cannot change infrastructure. Changes to `template.yaml` are applied by running `deploy.sh` from your Mac.

## Cost

For personal use, expect pennies a month or nothing: a few MB in S3, and CloudFront traffic within its free allowance. Check current AWS pricing if traffic grows.

## Remove everything

```sh
aws cloudformation delete-stack --stack-name irish-towns-github   # if created
BUCKET=$(aws cloudformation describe-stacks --stack-name irish-towns \
  --query "Stacks[0].Outputs[?OutputKey=='BucketName'].OutputValue" --output text)
aws s3 rm "s3://$BUCKET" --recursive
aws cloudformation delete-stack --stack-name irish-towns
```

Add `--region` to each command if you didn't deploy to your default region. Delete the GitHub role stack first: it imports the site stack's outputs.

## Notes

- Deep links such as `?year=2016&town=…` work unchanged.
- `deploy.sh` points the `og:image` link-preview tag at the CloudFront URL.
- Custom domain: add an ACM certificate (in us-east-1) and `Aliases` to the distribution. Not included.
- No-CLI alternative: AWS Amplify Hosting → **Deploy without Git**, then drag in a zip of the *contents* of `web/dist`.
