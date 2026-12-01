#!/bin/bash
# Run inside OCI Cloud Shell. Retries the A1.Flex launch on a slow cadence
# (the trial tenant currently answers TooManyRequests to launch attempts),
# then attaches a reserved public IPv4 and logs the result.
# Log: ~/nexora-launch.log  (persists in the Cloud Shell home directory)
LOG="$HOME/nexora-launch.log"
U=$(oci iam user list --all --query 'data[0].id' --raw-output 2>/dev/null | tr -d '\r')
T=$(oci iam user get --user-id "$U" --query 'data."compartment-id"' --raw-output 2>/dev/null | tr -d '\r')
AD=$(oci iam availability-domain list --query 'data[0].name' --raw-output | tr -d '\r')
V=$(oci network vcn list --compartment-id "$T" --display-name nexora-vcn --query 'data[0].id' --raw-output | tr -d '\r')
S=$(oci network subnet list --compartment-id "$T" --vcn-id "$V" --display-name nexora-public-subnet --query 'data[0].id' --raw-output | tr -d '\r')
IMG=$(oci compute image list --compartment-id "$T" --operating-system "Canonical Ubuntu" --shape VM.Standard.A1.Flex --all --output json | jq -r '.data[] | select(."display-name"|test("Canonical-Ubuntu-24.04-aarch64")) | .id' | head -1)
cat > /tmp/nexora-key.pub <<'EOF'
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGQ0aBDKP6lA2n9DQWjfUKMr5j86phvjX/z+lmQP5Tj4 nexora-oracle
EOF
echo "loop start $(date -u +%FT%TZ) AD=$AD IMG=$IMG" >> "$LOG"
for i in $(seq 1 "${TRIES:-18}"); do
  O=$(timeout 150 oci compute instance launch \
    --compartment-id "$T" --availability-domain "$AD" \
    --display-name nexora-books-1 --shape VM.Standard.A1.Flex \
    --shape-config '{"ocpus":1,"memoryInGBs":6}' --image-id "$IMG" \
    --subnet-id "$S" --assign-public-ip false \
    --ssh-authorized-keys-file /tmp/nexora-key.pub \
    --no-retry --output json --wait-for-state RUNNING \
    --wait-interval-seconds 10 2>&1)
  INST=$(printf '%s' "$O" | jq -r '.data.id // empty' 2>/dev/null)
  if [ -n "$INST" ]; then
    echo "$(date -u +%FT%TZ) LAUNCHED $INST" >> "$LOG"
    sleep 20
    VNI=$(oci compute instance list-vnics --instance-id "$INST" --query 'data[0].id' --raw-output | tr -d '\r')
    PRIVID=$(oci network private-ip list --vnic-id "$VNI" --query 'data[0].id' --raw-output | tr -d '\r')
    PUB=$(oci network public-ip create --compartment-id "$T" --lifetime RESERVED \
      --display-name nexora-books-ip --private-ip-id "$PRIVID" \
      --query 'data."ip-address"' --raw-output 2>&1 | tail -1 | tr -d '\r')
    echo "$(date -u +%FT%TZ) PUBLIC_IP $PUB" >> "$LOG"
    echo "RESULT=SUCCESS" >> "$LOG"
    exit 0
  fi
  CODE=$(printf '%s' "$O" | grep -o '"code": *"[^"]*"' | head -1 | tr -d '\r')
  MSG=$(printf '%s' "$O" | grep -o '"message": *"[^"]*"' | head -1 | tr -d '\r')
  echo "$(date -u +%FT%TZ) try $i ${CODE:-unknown} ${MSG:-}" >> "$LOG"
  sleep "${PAUSE:-600}"
done
echo "$(date -u +%FT%TZ) RESULT=GIVE_UP" >> "$LOG"
