# Urban Eats local hardening

## Operating the local builds

The original Spring site and the desktop Go service have separate authentication and request handling. They share MongoDB. Run one instance of each on loopback. This check used Spring on 8082 and Go on 8787. Always sign out before leaving a shared device. Owner and waiter use verified accounts. Owners may also cover waiter and kitchen service. Spring no longer provisions an owner or accepts a browser-only staff record. Changing the password invalidates existing API sessions on the next protected request. Sign in again after this update.

Keep credentials, logs and local configuration outside source control. Use a dedicated MongoDB account for the application database. The Go booking service expects a unique sparse index on urbanSlots. Arrange that with the database administrator before restricting permissions. Disable sample data on a new production installation and keep URBAN_BACKFILL_FOODS unset. The local initializer still seeds menu items in an empty foods collection.

## Checks performed

* Go tests covered locked state, service workflow, connected API, owner, desktop navigation, local database reads and browser flows. Module verification and vet completed. Windows builds were generated for the customer, owner, waiter and API.
* Isolated Spring tests covered login, staff permissions, password rotation, single-use reset, customer order totals and rewards, table tickets through cash closure, reservations, occupancy, confirmation and feedback. Test databases were removed. Browser runs covered 1280 and 390 pixel widths. Some populated history and floor-plan views used fixtures. External scripts were stubbed or served locally.
* Local runtime checks covered page responses and staff sign-in. No production payment, outbound mail, live customer transaction or native installer test was performed.

## Limits of the local checks

Razorpay uses test keys. The checks do not establish settlement, webhook verification or replay protection. Order writes and loyalty updates are separate database operations. The local counters reset on restart. Email delivery, provider sign-in, signed installers and backup restoration still need independent testing.

Report security concerns privately to the maintainer. Omit passwords, tokens, database dumps and identifying customer details.
