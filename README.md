# Booking Quality Engineering

[![Booking CI](https://github.com/vahidjazbani/booking-quality-engineering/actions/workflows/booking-ci.yml/badge.svg?branch=main)](https://github.com/vahidjazbani/booking-quality-engineering/actions/workflows/booking-ci.yml?query=branch%3Amain)

A Playwright test suite for [Restful Booker Platform](https://github.com/mwinteringham/restful-booker-platform). The first scenario checks that a guest can book a room in the browser and that the booking service returns the reservation with the correct room and dates.

## Booking scenario

The test fills out the reservation form, checks that the submit request returns `201`, and waits for **Booking Confirmed**. It then queries the booking service directly using an authenticated API request. The API must return exactly one matching reservation with the expected check-in and checkout dates.

The confirmation screen is what the guest sees. The API check catches a different failure: the UI can show success even when the saved reservation has the wrong dates or is missing altogether.

## Test data and cleanup

The fixture picks an available room and generates a unique synthetic guest for each test attempt. It uses the guest name and room ID to identify records created by that attempt.

During teardown, the fixture deletes the matching records, queries the service again, and checks that the test reservation is gone and the room's pre-existing reservations are still there.

Run the suite against a disposable local instance. Restful Booker uses an in-memory H2 database, so stopping the instance also clears its state if a run is interrupted before cleanup finishes.

## Run locally

You need JDK 26, Maven 3.9.14, Node.js 24, and Bash. From this repository, install the test dependencies:

```bash
npm ci
npx playwright install chromium
npm run typecheck
```

Clone and build the pinned version of Restful Booker in a separate directory:

```bash
git clone https://github.com/mwinteringham/restful-booker-platform.git ../restful-booker-platform
git -C ../restful-booker-platform checkout --detach 2069ba1c622c7327395d329eccdbe4e8ea90349f

(cd ../restful-booker-platform && mvn -DskipTests -pl auth,booking,room,report,branding,message -am package)
(cd ../restful-booker-platform/assets && npm ci)
```

Start the local services and run the test:

```bash
bash scripts/test-local.sh ../restful-booker-platform
```

The runner needs ports `3000–3006` free. It prints the location of the application logs and stops the services when the run ends. If you already have a disposable local instance running on those ports, use `npm test`.

To run two attempts against the same instance and check that cleanup works between them:

```bash
bash scripts/test-local.sh ../restful-booker-platform --repeat-each=2
```

## Troubleshooting

Open the Playwright report with `npx playwright show-report`. Failed tests retain a trace so you can inspect the form submission and the browser response. If the application fails to start or the API verification fails, check the service logs printed by the runner.

## Current scope

One booking scenario on Chromium, running with one worker and no retries. CI and parallel execution are outside the current scope.