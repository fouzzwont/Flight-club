# Flight Club

**Calm help when your flight is delayed or canceled.**

Flight Club helps travelers understand what to do next when a flight is late, canceled, or landing at a different airport. It explains your passenger rights in plain everyday words, shows other flights you can take, suggests nearby places to stay, plans safe things to do nearby during long waits, tracks your expenses and receipts, and writes a clear letter to ask the airline for money owed.

---

## Architecture & Folder Structure

- `server.ts` — Express + Vite dev/production server hosting live flight proxy routes (`/api/flight-data/config`, `/api/flight-status`, `/api/alternate-flights`, `/api/airport-info`, `/api/hotels/nearby`), Gemini API endpoints (`/api/game-plan`, `/api/claim-letter`, `/api/gerald-chat`, `/api/killing-time`, `/api/simplify`), and Google Maps Platform proxy endpoints (`/api/places/search`, `/api/places/details/:placeId`, `/api/places/photo`, `/api/routes/matrix`) so API keys stay strictly on the server.
- `server/flightData/` — `FlightDataProvider` server layer (`AeroDataBoxProvider` supporting RapidAPI and API.Market, `MockFlightDataProvider` for demo/sample trips, a `TODO` `FlightAwareProvider` stub, 5-minute TTL cache, last-known store, and daily/monthly quota guards).
- `src/lib/flightNormalization.ts` — Pure normalization of flight numbers (`"6E 204"` === `"6E204"`), AeroDataBox timestamps/timezones, arrival-vs-departure delay math, missed-connection checks, and alternate flight ranking (`earliest`, `fewest_stops`, `same_airline`).
- `src/lib/firebase.ts`, `src/contexts/AuthContext.tsx`, `src/services/firestoreStorageService.ts` — Firebase Authentication (`Continue with Google`, `Email & Password`, `Forgot password?`, and `Try as a guest`) and private per-user Firestore persistence (`users/{uid}` and `trips`, `claims`, `expenses`, `messages` subcollections).
- `src/config/compensationRules.ts` — Editable passenger-rights rules configuration (EU261, UK261, India DGCA, US DOT, Canada APPR, Montreal Convention). Statutory figures are marked `TODO-verify`.
- `src/lib/rulesEngine.ts` — Pure, deterministic calculator prioritizing arrival delay (`arrivalDelayMinutes`) over departure delay (`departureDelayMinutes`) and outputting `{ eligible, amount, currency, regulation, reasoning, steps, deadline, confidence, disclaimer, delayBasis, delayMinutesUsed }`.
- `src/lib/killingTimeCalculator.ts` — Pure usable-time calculator, opening-hours validator, and 2–5 stop outing builder (`Short outing (under 3 hours)`, `Half-day outing`, `Full-day outing`).
- `src/lib/rebookRanking.ts` — Pure sorting helper for other flights (`earliest`, `fewest_stops`, `same_airline`).
- `src/lib/dateFormat.ts`, `src/lib/speech.ts`, `src/lib/authErrors.ts` — Plain date/time formatters (with local airport time notes), browser read-aloud helpers, and plain-English auth error messages.
- `src/lib/copy.ts` & `src/copy/index.ts` — Centralized plain-language text and safety disclaimers.
- `src/services/storageService.ts` & `src/services/placesCache.ts` — Device-only guest `localStorage` persistence and 24-hour per-airport Places cache.
- `src/services/providers/` — `FlightDataProvider` and `PlacesProvider` (`GooglePlacesProvider` + offline `MockPlacesProvider` fallback).
- `src/pages/` & `src/components/` — Accessible, elder-friendly 5-theme UI (with adjustable text size: Normal 18px, Large 20px, Extra large 22px).

---

## Local Development & AeroDataBox Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables on the server (see `.env.example`):
   ```bash
   # Flight data mode: "live" (uses AeroDataBox for real trips) or "demo" (always uses sample data)
   DATA_MODE=live
   # Choose "rapidapi" or "apimarket" matching where your AeroDataBox key was issued
   AERODATABOX_PROVIDER=rapidapi
   AERODATABOX_API_KEY=your_aerodatabox_key
   AERODATABOX_DAILY_LIMIT=200
   AERODATABOX_MONTHLY_LIMIT=5000

   GEMINI_API_KEY=your_gemini_api_key
   GOOGLE_MAPS_API_KEY=your_google_maps_api_key
   # Optional for interactive client-side @vis.gl/react-google-maps Map View:
   VITE_GOOGLE_MAPS_API_KEY=your_restricted_browser_maps_key
   ```
   **AeroDataBox & Security Notes:**
   - Never put `AERODATABOX_API_KEY`, `GEMINI_API_KEY`, or server `GOOGLE_MAPS_API_KEY` in `VITE_*` variables or client code.
   - Sample trips (`isSample: true`) and `DATA_MODE=demo` always use `MockFlightDataProvider` and never consume live API quota.
   - Live calls use a 5-minute server cache, a 60-second manual **Check again** cooldown, active-tab-only refresh polling for flights within `-12h..+24h` of departure, and daily/monthly caps that fall back gracefully to last known cached data.
   - **What is live vs. not live:** Flight status, updated times, terminal/gate, nearby city airport schedules, and nearby hotels/places come from live APIs. Live ticket prices, open seat counts, and hotel room rates are not fetched from AeroDataBox — each card provides a direct external link to check current prices and seats with the airline or hotel.

   **Google Maps API Key Restrictions (Required for Production):**
   - Never hardcode API keys in source code.
   - Restrict any browser key (`VITE_GOOGLE_MAPS_API_KEY`) by **HTTP referrer** (`https://yourdomain.com/*`) and limit its enabled APIs strictly to **Maps JavaScript API**.
   - Restrict any server key (`GOOGLE_MAPS_API_KEY`) by **server IP address** and limit its enabled APIs strictly to **Places API (New)** and **Routes API**.
3. Run the development server (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. Run unit tests:
   ```bash
   npm test
   ```
5. Typecheck, lint security rules, and build for production:
   ```bash
   npm run lint
   npx eslint firestore.rules
   npm run build
   npm start
   ```

---

## Firebase Authentication & Firestore Setup

1. **Create a Firebase project and add a Web App**:
   - Open the [Firebase Console](https://console.firebase.google.com/), click **Add project** (or select your existing project), then click the Web (`</>`) icon under **Project Overview** to register a Web App and copy its configuration values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`, and optional `firestoreDatabaseId`).
2. **Enable Sign-in Methods in Authentication**:
   - In the Firebase Console, go to **Build → Authentication → Sign-in method**.
   - Enable **Google** (choose a support email and save).
   - Enable **Email/Password** (turn on the first toggle; keep Email link optional unless desired) and save.
3. **Add Authorized Domains**:
   - Go to **Build → Authentication → Settings → Authorized domains**.
   - Make sure `localhost` and your deployed app domain (e.g. your Cloud Run `.run.app` or custom domain) are listed so Google sign-in popups work cleanly.
4. **Create Firestore Database & Paste Security Rules**:
   - Go to **Build → Firestore Database → Create database** (choose your region and start in production mode).
   - Open the **Rules** tab, paste the complete rules below (matching `firestore.rules` in this repository), and click **Publish**.
   - *Please review and harden these rules before sharing your app broadly.*

   ```firestore
   rules_version = '2';

   service cloud.firestore {
     match /databases/{database}/documents {
       // Global safety net: deny all reads and writes unless explicitly permitted below.
       match /{document=**} {
         allow read, write: if false;
       }

       // Core helper primitives
       function isSignedIn() {
         return request.auth != null;
       }

       function isValidId(id) {
         return id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\-]+$');
       }

       function isOwner(userId) {
         return isSignedIn() && request.auth.uid == userId;
       }

       function incoming() {
         return request.resource.data;
       }

       function existing() {
         return resource.data;
       }

       function isValidSettingsMap(s) {
         return s is map
           && s.keys().hasAll(['homeAirportIata', 'preferredCurrency', 'textSize', 'theme', 'emergencyContactName', 'emergencyContactPhone', 'emergencyContactEmail'])
           && s.keys().hasOnly(['homeAirportIata', 'preferredCurrency', 'textSize', 'theme', 'emergencyContactName', 'emergencyContactPhone', 'emergencyContactEmail'])
           && s.homeAirportIata is string && s.homeAirportIata.size() >= 3 && s.homeAirportIata.size() <= 4
           && s.preferredCurrency is string && s.preferredCurrency in ['USD', 'EUR', 'GBP', 'INR', 'CAD']
           && s.textSize is string && s.textSize in ['normal', 'large', 'xlarge']
           && s.theme is string && s.theme in ['light', 'dark']
           && s.emergencyContactName is string && s.emergencyContactName.size() <= 120
           && s.emergencyContactPhone is string && s.emergencyContactPhone.size() <= 40
           && s.emergencyContactEmail is string && s.emergencyContactEmail.size() <= 200;
       }

       function isValidAirportMap(ap) {
         return ap is map
           && ap.keys().hasAll(['iata', 'name', 'city', 'country', 'region', 'lat', 'lon'])
           && ap.keys().hasOnly(['iata', 'name', 'city', 'country', 'region', 'lat', 'lon'])
           && ap.iata is string && ap.iata.size() >= 3 && ap.iata.size() <= 4
           && ap.name is string && ap.name.size() >= 1 && ap.name.size() <= 160
           && ap.city is string && ap.city.size() >= 1 && ap.city.size() <= 120
           && ap.country is string && ap.country.size() >= 1 && ap.country.size() <= 120
           && ap.region is string && ap.region in ['EU', 'UK', 'US', 'IN', 'CA', 'OTHER']
           && ap.lat is number && ap.lon is number;
       }

       function isValidUserProfile(data, userId) {
         return data.keys().hasAll(['uid', 'displayName', 'email', 'onboardingCompleted', 'settings', 'notifications', 'createdAt', 'updatedAt'])
           && data.keys().hasOnly(['uid', 'displayName', 'email', 'photoURL', 'onboardingCompleted', 'acceptedTermsAt', 'settings', 'notifications', 'createdAt', 'updatedAt'])
           && data.uid == userId
           && data.uid == request.auth.uid
           && data.displayName is string && data.displayName.size() <= 120
           && data.email is string && data.email.size() <= 200
           && (!('photoURL' in data) || (data.photoURL is string && data.photoURL.size() <= 500))
           && (!('acceptedTermsAt' in data) || (data.acceptedTermsAt is string && data.acceptedTermsAt.size() <= 64))
           && data.onboardingCompleted is bool
           && isValidSettingsMap(data.settings)
           && data.notifications is list && data.notifications.size() <= 40
           && (data.notifications.size() == 0 || data.notifications[0] is map)
           && data.createdAt is timestamp
           && data.updatedAt is timestamp;
       }

       function isValidTrip(data, userId, tripId) {
         return data.keys().hasAll(['ownerId', 'id', 'airline', 'airlineCode', 'flightNumber', 'date', 'scheduledDeparture', 'scheduledArrival', 'origin', 'destination', 'bookingReference', 'cabinClass', 'passengers', 'passengerName', 'passengerEmail', 'status', 'delayMinutes', 'reason', 'checklistState', 'createdAt', 'updatedAt'])
           && data.keys().hasOnly(['ownerId', 'id', 'airline', 'airlineCode', 'flightNumber', 'date', 'scheduledDeparture', 'scheduledArrival', 'origin', 'destination', 'bookingReference', 'cabinClass', 'passengers', 'passengerName', 'passengerEmail', 'status', 'delayMinutes', 'reason', 'newDeparture', 'newArrival', 'missedConnection', 'gate', 'checklistState', 'gamePlan', 'killingTimePlan', 'returnAlarm', 'createdAt', 'updatedAt'])
           && data.ownerId == userId
           && data.ownerId == request.auth.uid
           && data.id == tripId
           && data.airline is string && data.airline.size() >= 1 && data.airline.size() <= 120
           && data.airlineCode is string && data.airlineCode.size() >= 2 && data.airlineCode.size() <= 4
           && data.flightNumber is string && data.flightNumber.size() >= 2 && data.flightNumber.size() <= 16
           && data.date is string && data.date.size() == 10
           && data.scheduledDeparture is string && data.scheduledDeparture.size() >= 4 && data.scheduledDeparture.size() <= 10
           && data.scheduledArrival is string && data.scheduledArrival.size() >= 4 && data.scheduledArrival.size() <= 10
           && isValidAirportMap(data.origin)
           && isValidAirportMap(data.destination)
           && data.bookingReference is string && data.bookingReference.size() <= 16
           && data.cabinClass is string && data.cabinClass in ['Economy', 'Premium Economy', 'Business', 'First']
           && data.passengers is int && data.passengers >= 1 && data.passengers <= 9
           && data.passengerName is string && data.passengerName.size() <= 120
           && data.passengerEmail is string && data.passengerEmail.size() <= 200
           && data.status is string && data.status in ['on_time', 'delayed', 'canceled', 'diverted']
           && data.delayMinutes is number && data.delayMinutes >= 0 && data.delayMinutes <= 10080
           && data.reason is string && data.reason in ['weather', 'technical', 'crew', 'atc', 'operational', 'unknown']
           && (!('newDeparture' in data) || (data.newDeparture is string && data.newDeparture.size() <= 10))
           && (!('newArrival' in data) || (data.newArrival is string && data.newArrival.size() <= 10))
           && (!('missedConnection' in data) || data.missedConnection is bool)
           && (!('gate' in data) || (data.gate is string && data.gate.size() <= 40))
           && data.checklistState is map
           && (!('gamePlan' in data) || data.gamePlan == null || data.gamePlan is map)
           && (!('killingTimePlan' in data) || data.killingTimePlan == null || data.killingTimePlan is map)
           && (!('returnAlarm' in data) || data.returnAlarm == null || data.returnAlarm is map)
           && data.createdAt is timestamp
           && data.updatedAt is timestamp;
       }

       function isValidClaim(data, userId) {
         return data.keys().hasAll(['ownerId', 'tripId', 'status', 'letterSubject', 'letterBody', 'submittedDate', 'followUpDeadline', 'notes', 'history', 'createdAt', 'updatedAt'])
           && data.keys().hasOnly(['ownerId', 'tripId', 'status', 'letterSubject', 'letterBody', 'submittedDate', 'followUpDeadline', 'notes', 'history', 'createdAt', 'updatedAt'])
           && data.ownerId == userId
           && data.ownerId == request.auth.uid
           && isValidId(data.tripId)
           && data.status is string && data.status in ['Draft', 'Sent', 'Awaiting response', 'Paid', 'Rejected']
           && data.letterSubject is string && data.letterSubject.size() <= 300
           && data.letterBody is string && data.letterBody.size() <= 20000
           && data.submittedDate is string && data.submittedDate.size() <= 32
           && data.followUpDeadline is string && data.followUpDeadline.size() <= 32
           && data.notes is string && data.notes.size() <= 4000
           && data.history is list && data.history.size() <= 100
           && (data.history.size() == 0 || data.history[0] is map)
           && data.createdAt is timestamp
           && data.updatedAt is timestamp;
       }

       function isValidExpense(data, userId, expenseId) {
         return data.keys().hasAll(['ownerId', 'id', 'tripId', 'category', 'description', 'amount', 'currency', 'date', 'createdAt', 'updatedAt'])
           && data.keys().hasOnly(['ownerId', 'id', 'tripId', 'category', 'description', 'amount', 'currency', 'date', 'photoDataUrl', 'createdAt', 'updatedAt'])
           && data.ownerId == userId
           && data.ownerId == request.auth.uid
           && data.id == expenseId
           && isValidId(data.tripId)
           && data.category is string && data.category in ['Meals', 'Hotel', 'Transport', 'Toiletries', 'Communications', 'Other']
           && data.description is string && data.description.size() >= 1 && data.description.size() <= 300
           && data.amount is number && data.amount > 0 && data.amount <= 1000000
           && data.currency is string && data.currency.size() == 3
           && data.date is string && data.date.size() == 10
           && (!('photoDataUrl' in data) || data.photoDataUrl == null || (data.photoDataUrl is string && data.photoDataUrl.size() <= 350000))
           && data.createdAt is timestamp
           && data.updatedAt is timestamp;
       }

       function isValidMessage(data, userId, messageId) {
         return data.keys().hasAll(['ownerId', 'id', 'tripId', 'role', 'text', 'createdAtIso', 'createdAt', 'updatedAt'])
           && data.keys().hasOnly(['ownerId', 'id', 'tripId', 'role', 'text', 'simpleText', 'createdAtIso', 'createdAt', 'updatedAt'])
           && data.ownerId == userId
           && data.ownerId == request.auth.uid
           && data.id == messageId
           && isValidId(data.tripId)
           && data.role is string && data.role in ['user', 'model']
           && data.text is string && data.text.size() <= 20000
           && (!('simpleText' in data) || data.simpleText == null || (data.simpleText is string && data.simpleText.size() <= 20000))
           && data.createdAtIso is string && data.createdAtIso.size() >= 1 && data.createdAtIso.size() <= 64
           && data.createdAt is timestamp
           && data.updatedAt is timestamp;
       }

       // User profile & preferences (private to owner; listing /users is forbidden)
       match /users/{userId} {
         allow get: if isValidId(userId) && isOwner(userId);
         allow list: if false;
         allow create: if isValidId(userId)
           && isOwner(userId)
           && isValidUserProfile(incoming(), userId)
           && incoming().createdAt == request.time
           && incoming().updatedAt == request.time;
         allow update: if isValidId(userId)
           && isOwner(userId)
           && isValidUserProfile(incoming(), userId)
           && incoming().uid == existing().uid
           && incoming().createdAt == existing().createdAt
           && incoming().updatedAt == request.time
           && incoming().diff(existing()).affectedKeys().hasOnly(['displayName', 'email', 'photoURL', 'onboardingCompleted', 'acceptedTermsAt', 'settings', 'notifications', 'updatedAt']);
         allow delete: if isValidId(userId) && isOwner(userId);

         // User trips
         match /trips/{tripId} {
           allow get: if isValidId(userId) && isValidId(tripId) && isOwner(userId);
           allow list: if isOwner(userId) && resource.data.ownerId == request.auth.uid;
           allow create: if isValidId(userId) && isValidId(tripId) && isOwner(userId)
             && isValidTrip(incoming(), userId, tripId)
             && incoming().createdAt == request.time
             && incoming().updatedAt == request.time;
           allow update: if isValidId(userId) && isValidId(tripId) && isOwner(userId)
             && isValidTrip(incoming(), userId, tripId)
             && incoming().ownerId == existing().ownerId
             && incoming().id == existing().id
             && incoming().createdAt == existing().createdAt
             && incoming().updatedAt == request.time
             && incoming().diff(existing()).affectedKeys().hasOnly(['airline', 'airlineCode', 'flightNumber', 'date', 'scheduledDeparture', 'scheduledArrival', 'origin', 'destination', 'bookingReference', 'cabinClass', 'passengers', 'passengerName', 'passengerEmail', 'status', 'delayMinutes', 'reason', 'newDeparture', 'newArrival', 'missedConnection', 'gate', 'checklistState', 'gamePlan', 'killingTimePlan', 'returnAlarm', 'updatedAt']);
           allow delete: if isValidId(userId) && isValidId(tripId) && isOwner(userId);
         }

         // User claims
         match /claims/{claimId} {
           allow get: if isValidId(userId) && isValidId(claimId) && isOwner(userId);
           allow list: if isOwner(userId) && resource.data.ownerId == request.auth.uid;
           allow create: if isValidId(userId) && isValidId(claimId) && isOwner(userId)
             && isValidClaim(incoming(), userId)
             && incoming().createdAt == request.time
             && incoming().updatedAt == request.time;
           allow update: if isValidId(userId) && isValidId(claimId) && isOwner(userId)
             && isValidClaim(incoming(), userId)
             && incoming().ownerId == existing().ownerId
             && incoming().tripId == existing().tripId
             && incoming().createdAt == existing().createdAt
             && incoming().updatedAt == request.time
             && incoming().diff(existing()).affectedKeys().hasOnly(['status', 'letterSubject', 'letterBody', 'submittedDate', 'followUpDeadline', 'notes', 'history', 'updatedAt']);
           allow delete: if isValidId(userId) && isValidId(claimId) && isOwner(userId);
         }

         // User expenses / receipts
         match /expenses/{expenseId} {
           allow get: if isValidId(userId) && isValidId(expenseId) && isOwner(userId);
           allow list: if isOwner(userId) && resource.data.ownerId == request.auth.uid;
           allow create: if isValidId(userId) && isValidId(expenseId) && isOwner(userId)
             && isValidExpense(incoming(), userId, expenseId)
             && incoming().createdAt == request.time
             && incoming().updatedAt == request.time;
           allow update: if isValidId(userId) && isValidId(expenseId) && isOwner(userId)
             && isValidExpense(incoming(), userId, expenseId)
             && incoming().ownerId == existing().ownerId
             && incoming().id == existing().id
             && incoming().tripId == existing().tripId
             && incoming().createdAt == existing().createdAt
             && incoming().updatedAt == request.time
             && incoming().diff(existing()).affectedKeys().hasOnly(['category', 'description', 'amount', 'currency', 'date', 'photoDataUrl', 'updatedAt']);
           allow delete: if isValidId(userId) && isValidId(expenseId) && isOwner(userId);
         }

         // User help messages
         match /messages/{messageId} {
           allow get: if isValidId(userId) && isValidId(messageId) && isOwner(userId);
           allow list: if isOwner(userId) && resource.data.ownerId == request.auth.uid;
           allow create: if isValidId(userId) && isValidId(messageId) && isOwner(userId)
             && isValidMessage(incoming(), userId, messageId)
             && incoming().createdAt == request.time
             && incoming().updatedAt == request.time;
           allow update: if isValidId(userId) && isValidId(messageId) && isOwner(userId)
             && isValidMessage(incoming(), userId, messageId)
             && incoming().ownerId == existing().ownerId
             && incoming().id == existing().id
             && incoming().tripId == existing().tripId
             && incoming().role == existing().role
             && incoming().createdAtIso == existing().createdAtIso
             && incoming().createdAt == existing().createdAt
             && incoming().updatedAt == request.time
             && incoming().diff(existing()).affectedKeys().hasOnly(['text', 'simpleText', 'updatedAt']);
           allow delete: if isValidId(userId) && isValidId(messageId) && isOwner(userId);
         }
       }
     }
   }
   ```

5. **Add Optional Environment Variables (when connecting a different project)**:
   ```bash
   VITE_FIREBASE_API_KEY=""
   VITE_FIREBASE_AUTH_DOMAIN=""
   VITE_FIREBASE_PROJECT_ID=""
   VITE_FIREBASE_STORAGE_BUCKET=""
   VITE_FIREBASE_MESSAGING_SENDER_ID=""
   VITE_FIREBASE_APP_ID=""
   VITE_FIREBASE_DATABASE_ID=""
   ```
   *(By default, Flight Club reads the provisioned `firebase-applet-config.json` and uses `VITE_FIREBASE_*` if provided.)*

6. **Quick Verification Checklist**:
   - Sign up with Google or Email & Password → complete or skip onboarding → add a trip → refresh the page → confirm your trips remain saved and you stay signed in.
   - Sign in using a second browser or private window with the same account → confirm your trips appear there too.
   - Try `"Try as a guest"` → confirm the guest banner appears and trips stay on device only → create an account and confirm `"Keep your sample trips?"` migrates them cleanly.
   - Test `"Forgot password?"`, `"Sign out"`, and `"Delete my account and data"` inside Settings.

---

## Walkthrough

1. **Welcome & Sign In**: Start on the Welcome page to read the 3-step guide (**How this app works**), then choose **"Continue with Google"**, **"Sign in with email"**, or **"Try as a guest"**.
2. **Show a sample problem**: Inside any trip, use the **"Show a sample problem"** buttons (`2 hours late`, `4 hours late`, `Flight canceled`, `Missed second flight`, `Back to On time`) to test how the flight banner, updates, and money estimates respond.
3. **What to do now**: Open **What to do now** and tap **"See what to do now"** to review money you may be owed, your step-by-step checklist, other flights you can take, and places to stay nearby.
4. **Things to do nearby**: Open **Things to do nearby** for waits of 3 hours or more to check safe return times, view place photos and a map, and set a return reminder. Shorter waits show quiet ideas inside the airport.
5. **Ask for help**: Open **Ask for help** to ask questions in plain words, tap **"Explain in simpler words"** under any reply, or use **"Read this aloud"**.
6. **Your expenses and receipts & Ask the airline for money**: Save meal, hotel, or taxi receipts under **Your expenses and receipts**, then write a clear letter under **Ask the airline for money**, copy it, open it in email, save it as a PDF, and track its status (`Not sent yet` → `Sent` → `Waiting for a reply` → `Paid`).
7. **Settings & Account**: Visit **Settings** to view your profile photo, linked accounts note, home airport, text size (`Normal`, `Large`, `Extra large`), light/dark theme, family contact, **Sign out**, or **Delete my account and data**.
