#!/bin/bash
# Create the nexora-books VM in Oracle Cloud (run inside OCI Cloud Shell).
# Idempotent: reuses nexora-vcn / nexora-public-subnet / nexora-books-1 if present.
# Retries the A1.Flex launch TRIES times with a pause between tries
# (A1 capacity in ap-hyderabad-1 is scarce; keep the pace gentle to avoid
# the tenant-level "Too many requests" rate limit).
set -u
TRIES="${TRIES:-8}"
PAUSE="${PAUSE:-60}"

# --- tenancy / AD (no reliance on the cloud shell 'tenancy' env var) ---------
U=$(oci iam user list --all --query 'data[0].id' --raw-output 2>/dev/null | tr -d '\r')
T=$(oci iam user get --user-id "$U" --query 'data."compartment-id"' --raw-output 2>/dev/null | tr -d '\r')
if [ -z "$T" ] || [ "$T" = "null" ]; then
  echo "RESULT=NO_TENANCY"; exit 2
fi
AD=$(oci iam availability-domain list --query 'data[0].name' --raw-output | tr -d '\r')
echo "TENANCY=$T"
echo "AD=$AD"

# --- network ----------------------------------------------------------------
VCN=$(oci network vcn list --compartment-id "$T" --display-name nexora-vcn --query 'data[0].id' --raw-output 2>/dev/null | tr -d '\r')
if [ -z "$VCN" ] || [ "$VCN" = "null" ]; then
  echo "creating VCN"
  VCN=$(oci network vcn create --compartment-id "$T" --cidr-block 10.0.0.0/24 --display-name nexora-vcn --dns-label nexoravcn --wait-for-state AVAILABLE --query 'data.id' --raw-output | tr -d '\r')
  IGW=$(oci network internet-gateway create --compartment-id "$T" --vcn-id "$VCN" --is-enabled true --display-name nexora-igw --wait-for-state AVAILABLE --query 'data.id' --raw-output | tr -d '\r')
  RT=$(oci network vcn get --vcn-id "$VCN" --query 'data."default-route-table-id"' --raw-output | tr -d '\r')
  oci network route-table update --rt-id "$RT" --route-rules "[{\"destination\":\"0.0.0.0/0\",\"networkEntityId\":\"$IGW\"}]" --force >/dev/null 2>&1
  echo "network ready"
else
  echo "VCN exists"
fi

# Always make sure SSH/HTTP/HTTPS are open on the VCN's default security list
SL=$(oci network vcn get --vcn-id "$VCN" --query 'data."default-security-list-id"' --raw-output | tr -d '\r')
CUR=$(oci network security-list get --security-list-id "$SL" --query 'data."ingress-security-rules"' --output json 2>/dev/null)
NEW=$(printf '%s' "$CUR" | jq -c '. + [
  {"protocol":"6","source":"0.0.0.0/0","tcpOptions":{"destinationPortRange":{"min":22,"max":22}}},
  {"protocol":"6","source":"0.0.0.0/0","tcpOptions":{"destinationPortRange":{"min":80,"max":80}}},
  {"protocol":"6","source":"0.0.0.0/0","tcpOptions":{"destinationPortRange":{"min":443,"max":443}}}
] | unique_by(tojson)' 2>/dev/null)
if [ -n "$NEW" ]; then
  oci network security-list update --security-list-id "$SL" --ingress-security-rules "$NEW" --force >/dev/null 2>&1 && echo "security list ok"
fi

SUB=$(oci network subnet list --compartment-id "$T" --vcn-id "$VCN" --display-name nexora-public-subnet --query 'data[0].id' --raw-output 2>/dev/null | tr -d '\r')
if [ -z "$SUB" ] || [ "$SUB" = "null" ]; then
  SUB=$(oci network subnet create --compartment-id "$T" --vcn-id "$VCN" --cidr-block 10.0.0.0/24 --display-name nexora-public-subnet --dns-label nexorapub --wait-for-state AVAILABLE --query 'data.id' --raw-output | tr -d '\r')
  echo "subnet created"
else
  echo "subnet exists"
fi

# --- ssh key ----------------------------------------------------------------
cat > /tmp/nexora-key.pub <<'EOF'
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGQ0aBDKP6lA2n9DQWjfUKMr5j86phvjX/z+lmQP5Tj4 nexora-oracle
EOF

# --- image ------------------------------------------------------------------
IMG=$(oci compute image list --compartment-id "$T" --operating-system "Canonical Ubuntu" --shape VM.Standard.A1.Flex --all --output json | jq -r '.data[] | select(."display-name"|test("Canonical-Ubuntu-24.04-aarch64")) | .id' | head -1)
echo "IMG=$IMG"
if [ -z "$IMG" ]; then echo "RESULT=NO_IMAGE"; exit 2; fi

# --- instance ---------------------------------------------------------------
INST=$(oci compute instance list --compartment-id "$T" --display-name nexora-books-1 --lifecycle-state RUNNING --query 'data[0].id' --raw-output 2>/dev/null | tr -d '\r')
if [ -n "$INST" ] && [ "$INST" != "null" ]; then
  echo "instance exists"
  INST_OK=1
else
  INST=""
  for i in $(seq 1 "$TRIES"); do
    OUT=$(timeout 150 oci compute instance launch \
      --compartment-id "$T" --availability-domain "$AD" \
      --display-name nexora-books-1 --shape VM.Standard.A1.Flex \
      --shape-config '{"ocpus":1,"memoryInGBs":6}' --image-id "$IMG" \
      --subnet-id "$SUB" --assign-public-ip false \
      --ssh-authorized-keys-file /tmp/nexora-key.pub \
      --no-retry --output json --wait-for-state RUNNING \
      --wait-interval-seconds 10 2>&1 | tr -d '\r')
    INST=$(printf '%s' "$OUT" | jq -r '.data.id // empty' 2>/dev/null)
    if [ -n "$INST" ]; then echo "launched $(date +%H:%M:%S)"; break; fi
    ERR=$(printf '%s' "$OUT" | jq -r '(.code // "ERR") + " :: " + (.message // .)' 2>/dev/null | head -1)
    [ -z "$ERR" ] && ERR=$(printf '%s' "$OUT" | tail -3 | tr '\n' ' ')
    echo "try $i $(date +%H:%M:%S): $ERR"
    sleep "$PAUSE"
  done
fi

if [ -z "$INST" ]; then echo "RESULT=FAIL"; exit 1; fi

# --- public IP --------------------------------------------------------------
VNIJSON=$(oci compute instance list-vnics --instance-id "$INST" --output json 2>/dev/null)
VNI=$(printf '%s' "$VNIJSON" | jq -r '.data[0].id')
PUB=$(printf '%s' "$VNIJSON" | jq -r '.data[0]."public-ip" // empty')
if [ -z "$PUB" ]; then
  PRIVID=$(oci network private-ip list --vnic-id "$VNI" --query 'data[0].id' --raw-output | tr -d '\r')
  PUB=$(oci network public-ip create --compartment-id "$T" --lifetime RESERVED --display-name nexora-books-ip --private-ip-id "$PRIVID" --query 'data."ip-address"' --raw-output | tr -d '\r')
fi
PRIVIP=$(printf '%s' "$VNIJSON" | jq -r '.data[0]."private-ip"')
echo "INSTANCE=$INST"
echo "PRIVATE_IP=$PRIVIP"
echo "PUBLIC_IP=$PUB"
echo "RESULT=SUCCESS"
