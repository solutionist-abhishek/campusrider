#!/usr/bin/env sh

set -u

BASE_URL="${BASE_URL:-http://localhost:5000}"
FAILURES=0

pass() {
  printf 'PASS: %s\n' "$1"
}

fail() {
  printf 'FAIL: %s\n' "$1"
  FAILURES=$((FAILURES + 1))
}

health_status=$(curl -s -o /tmp/campusrider-health.json -w '%{http_code}' "$BASE_URL/health")
if [ "$health_status" = "200" ] &&
  grep -q '"status":"ok"' /tmp/campusrider-health.json 2>/dev/null; then
  pass "GET /health"
else
  fail "GET /health (HTTP $health_status)"
fi

locations_status=$(curl -s -o /tmp/campusrider-locations.json -w '%{http_code}' "$BASE_URL/api/locations")
required_locations="gate canteen nescafe cafeteria chenab-canteen arshad-shop ayaan-shop tawi jhelum jhelum-ext chenab indus mansar manasbal girls-hostel"
if [ "$locations_status" = "200" ]; then
  missing=""
  for location in $required_locations; do
    if ! grep -q "\"id\":\"$location\"" /tmp/campusrider-locations.json; then
      missing="$missing $location"
    fi
  done
  if [ -z "$missing" ]; then
    pass "GET /api/locations (required locations present)"
  else
    fail "GET /api/locations (missing:$missing)"
  fi
else
  fail "GET /api/locations (HTTP $locations_status)"
fi

valid_status=$(curl -s -o /tmp/campusrider-valid.json -w '%{http_code}' \
  -X POST "$BASE_URL/api/quote" \
  -H "Content-Type: application/json" \
  -d '{"orderType":"PARCEL","pickupId":"gate","dropId":"jhelum","itemsCount":2}')
if [ "$valid_status" = "200" ] &&
  grep -q '"totalFareInr"' /tmp/campusrider-valid.json; then
  pass "POST /api/quote valid request"
else
  fail "POST /api/quote valid request (HTTP $valid_status)"
fi

invalid_status=$(curl -s -o /tmp/campusrider-invalid.json -w '%{http_code}' \
  -X POST "$BASE_URL/api/quote" \
  -H "Content-Type: application/json" \
  -d '{"orderType":"HOSTEL_TO_HOSTEL","pickupId":"jhelum","dropId":"tawi","itemsCount":1}')
if [ "$invalid_status" = "400" ]; then
  pass "POST /api/quote invalid request"
else
  fail "POST /api/quote invalid request (HTTP $invalid_status)"
fi

admin_status=$(curl -s -o /tmp/campusrider-admin.json -w '%{http_code}' \
  "$BASE_URL/api/admin/pricing-config")
if [ "$admin_status" = "401" ] || [ "$admin_status" = "403" ]; then
  pass "Unauthenticated admin pricing-config is protected"
else
  fail "Unauthenticated admin pricing-config (HTTP $admin_status)"
fi

rm -f /tmp/campusrider-health.json /tmp/campusrider-locations.json \
  /tmp/campusrider-valid.json /tmp/campusrider-invalid.json \
  /tmp/campusrider-admin.json

if [ "$FAILURES" -ne 0 ]; then
  printf 'FAIL: %d smoke check(s) failed\n' "$FAILURES"
  exit 1
fi

printf 'PASS: all smoke checks passed\n'
