#!/usr/bin/env bash
# Deploy the Irish Towns static site to AWS (S3 + CloudFront).
# Safe to re-run: creates the stack the first time and updates it after.
#
# Usage (from anywhere):  deploy/aws/deploy.sh
# Environment variables:
#   STACK_NAME   default: irish-towns
#   AWS_REGION   default: eu-west-1 (Ireland). Any region works.
#   SITE_DIR     default: web/dist (built with `npm run build` if missing)
#   SKIP_STACK=1 upload only; do not create or change the stack
#                (used by the GitHub workflow, whose role cannot change infrastructure)
set -euo pipefail

STACK_NAME="${STACK_NAME:-irish-towns}"
REGION="${AWS_REGION:-eu-west-1}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
SITE="${SITE_DIR:-$ROOT/web/dist}"

command -v aws >/dev/null || { echo "Install the AWS CLI v2 first: https://aws.amazon.com/cli/"; exit 1; }
if [ ! -f "$SITE/index.html" ]; then
  echo "No built site at $SITE; building it..."
  (cd "$ROOT" && node web/build.mjs)
fi
aws sts get-caller-identity --query Account --output text >/dev/null \
  || { echo "AWS credentials not set up. Run: aws configure  (or aws sso login)"; exit 1; }

if [ "${SKIP_STACK:-}" = "1" ]; then
  echo "1/4 Using existing stack '$STACK_NAME' in $REGION"
else
  echo "1/4 Creating or updating stack '$STACK_NAME' in $REGION (first run takes ~5 min)..."
  aws cloudformation deploy \
    --region "$REGION" \
    --stack-name "$STACK_NAME" \
    --template-file "$HERE/template.yaml" \
    --no-fail-on-empty-changeset
fi

output() {
  aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
BUCKET="$(output BucketName)"
DIST_ID="$(output DistributionId)"
URL="$(output SiteURL)"

echo "2/4 Preparing files for $URL ..."
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -R "$SITE/." "$STAGE/"
# Point the link-preview image at this site instead of GitHub Pages.
sed -i.bak "s#https://seekq.github.io/towns/og-image.png#${URL}og-image.png#" "$STAGE/index.html"
rm -f "$STAGE/index.html.bak"

echo "3/4 Uploading to s3://$BUCKET ..."
# Page and data: browsers recheck after 5 minutes, so updates show quickly.
aws s3 sync "$STAGE" "s3://$BUCKET" --region "$REGION" --delete \
  --exclude "*" --include "*.html" --include "*.json" \
  --cache-control "public, max-age=300"
# Script, styles, image: cached for a day.
aws s3 sync "$STAGE" "s3://$BUCKET" --region "$REGION" --delete \
  --exclude "*.html" --exclude "*.json" \
  --cache-control "public, max-age=86400"

echo "4/4 Refreshing CloudFront cache..."
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" \
  --query Invalidation.Id --output text >/dev/null

echo
echo "Done. Site: $URL"
echo "(On the very first deploy, allow a few minutes before it answers.)"
