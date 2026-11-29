# ============================================================================
# Nexora Books — the only file you edit. Source it, don't run it.
#   ship.sh --bootstrap   once, on a fresh box
#   ship.sh               every deploy
# ============================================================================

# Public hostname. Must already point (A record) at the Lightsail static IP.
DOMAIN="books.example.com"

# ubuntu@<your Lightsail static IP>  — use the static IP, not the provisional one.
SSH_TARGET="ubuntu@YOUR_LIGHTSAIL_STATIC_IP"

# The .pem Lightsail gave you when the instance was created.
SSH_KEY="$HOME/.ssh/Nexora.pem"

# Where the app lives on the server. Never change this after the first deploy:
# releases/, data/ and backups/ all hang off it.
APP_ROOT="/home/ubuntu/nexora"

# How many releases to keep for instant rollback.
KEEP_RELEASES=3

# Optional: s3:// bucket for nightly off-box copies. Empty = local backups only.
S3_BUCKET=""

# Lightsail / AWS region. Mumbai keeps client books in India.
REGION="ap-south-1"
