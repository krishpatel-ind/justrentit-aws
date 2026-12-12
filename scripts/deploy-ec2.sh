#!/bin/bash
# Deploy/redeploy JustRentIt on the EC2 instance.
# Run ON the instance (SSM Session Manager or SSH):
#   bash /opt/justrentit/app/scripts/deploy-ec2.sh
# Pulls latest code, rebuilds the Docker image, restarts the container.
# Secrets live in /opt/justrentit/.env (created manually, never in git).
set -euo pipefail

APP_DIR=/opt/justrentit/app
ENV_FILE=/opt/justrentit/.env
REGION="${AWS_REGION:-ap-southeast-2}"
LOG_GROUP="${LOG_GROUP:-/justrentit/app}"

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: $ENV_FILE not found. Create it first (see terraform/README.md)." >&2
  exit 1
fi

cd "$APP_DIR"
git pull --ff-only
docker build -t justrentit:latest .

docker rm -f justrentit 2>/dev/null || true
docker run -d \
  --name justrentit \
  --restart unless-stopped \
  --env-file "$ENV_FILE" \
  -p 80:3000 \
  --log-driver awslogs \
  --log-opt awslogs-region="$REGION" \
  --log-opt awslogs-group="$LOG_GROUP" \
  --log-opt awslogs-stream=justrentit \
  justrentit:latest

echo "Waiting for app to answer on http://127.0.0.1/ ..."
for i in $(seq 1 30); do
  if curl -fsS -o /dev/null http://127.0.0.1/; then
    echo "OK: JustRentIt is up."
    exit 0
  fi
  sleep 2
done
echo "WARNING: app did not answer in 60s. Check: docker logs justrentit" >&2
exit 1
