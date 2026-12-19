# Urban Eats · Connected edition

## Start on Windows

1. Start MongoDB Community Server. Compass is optional. The default database is foodies on 127.0.0.1 port 27017.
2. Run UrbanEats-API.exe once on the restaurant PC. Keep its console open during service. Ctrl+C stops it.
3. Open UrbanEats-Sunburst.exe, UrbanEats-Owner.exe or UrbanEats-Waiter.exe. Microsoft Edge WebView2 must be installed. Each app uses a separate profile under Local AppData in UrbanEats.
4. The same service hosts the [customer website](http://127.0.0.1:8787/), [home](http://127.0.0.1:8787/home.html), [owner workspace](http://127.0.0.1:8787/owner/) and [waiter terminal](http://127.0.0.1:8787/waiter/). Check [health](http://127.0.0.1:8787/health) if disconnected.

Use an existing verified email and password. Customer accepts USER or CUSTOMER, Owner accepts OWNER and Waiter accepts WAITER or OWNER, including ROLE_ prefixes. No shared accounts are created. Sessions expire after eight hours or an API restart. The staff UI asks for credentials at launch. The desktop HTTP session ends with the app. The browser uses HTTP-only cookies. Sign out when leaving a shared device.

Windows apps include a draggable title bar with minimize, maximize, restore and close. Double-click the bar to change size. Only Waiter and its Kitchen view show the connection indicator. Select it for details. Closing asks for confirmation. An unsent ticket or bag stays local to that window.

## Workflows

- Customer uses separate animated landing and home pages. Select a dish to add it. Review quantities, sign in, enter an address and explicitly place a cash-on-delivery order. The server rechecks dish prices and availability, then applies two 2.5% taxes and ₹40 delivery below ₹500. My orders shows progress. The assistant answers local menu, latest-order, reservation and delivery questions using fixed rules. It sends no conversation to an external model.
- Customers can reserve and cancel future tables. Choose 1–12 guests, a date within 90 days, and a half-hour start from 11 am through 9:30 pm IST. A table is reserved for 90 minutes with no advance payment. A unique sparse multikey index on seat_bookings.urbanSlots protects overlapping Go reservations. Cancellation releases the keys. Older active and confirmed reservations are checked before insertion.
- Owner handles tickets, menu changes, reviews and reservations. Signal reports sales. Shift shows today's reservations and unpaid dine-in tickets. A future reservation alone does not mark a table occupied.
- Waiter sees today's reservations and open dine-in tickets. Select a table, add dishes and send to the kitchen. The owner starts preparation and marks the ticket ready. Mark served and confirm cash only after receiving it. Payment confirmation updates served tickets. Multiple tickets are updated together without a multi-document transaction.

## Service boundary

Go owns the connected website and all three native clients. The native bridge uses a scoped HTTP client. Only the server connects to MongoDB. API writes wake revision-based HTTP long polls. Clients fetch fresh, role-specific data and retry after disconnections. Staff editing dialogs defer background updates. A fallback refresh picks up edits made outside the API. One API instance is required. Sessions and revision signals are in memory.

The [Spring website](../src/main/resources/static/) has its own controllers and authentication. Both services default to the same local MongoDB database. Choose one service for live bookings. Spring and Go handle seat conflicts differently, so avoid accepting reservations in both at once. Registration, password resets, party halls, loyalty and coupons are Spring features.

## Build and check

From the repository root, run `pwsh -File desktop/build-apps.ps1` using Go 1.25+ and PowerShell 7. Binaries go in desktop/build. Edit the shared customer source in src/main/resources/static and assets/sunburst. Edit the staff apps in desktop/ui and desktop/waiter. The scripts stage the shared api.js, desktop/frame files and guest assets at build time.

From desktop, run these commands with local MongoDB and Python Playwright with Chromium installed.

```powershell
go vet ./...
$env:URBAN_TEST_LOCAL='1'
$env:URBAN_BROWSER_TEST='1'
go test -count=1 -v ./...
python check_frame.py
python check_screens.py
```

The integration tests read foodies counts and use disposable databases for writes. The browser suite uses the Go API and fixtures. The frame checks simulate the Wails runtime. No production login is needed.


## Visual assets

The Windows x64 build renders the burger from `branding/urban.svg` with WPF. The build embeds a separate icon for each app and saves the ICO files in `build/icons`. Yellow identifies Customer, mint identifies Waiter and lavender identifies Owner. The title bars use matching SVGs. Hidden scrollbars leave touch, keyboard and mouse wheel scrolling enabled.

## Original Spring website

Leave `URBAN_WEB_ORIGIN` unset to use the original Spring pages. The landing and home share the Sunburst design. `assets/sunburst/site.js` and `customer.css` provide navigation and styling for the rest of the customer flow. `assets/studio/` styles Waiter, Kitchen and Owner. These extra HTML pages use Spring endpoints. The Go server on port 8787 continues to serve its own connected app views.

## Back and Forward

On the served website and in the desktop customer app, the landing and home URLs share a live header, basket and assistant. Going back reverses the Sunburst wipe and returns to the previous scroll position. The wordmark on Home returns to the landing page. The other Spring pages use browser history and native document transitions where supported. Reduced motion skips the animations. Opening HTML files directly from disk uses ordinary page navigation.
