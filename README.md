<div align="center">

<img src="desktop/branding/urban.svg" alt="" width="80">

# Urban Eats

**From the first table reservation to the last ticket of the night.**

[Tour](#a-shift-at-urban-eats) · [Run locally](#run-locally) · [Desktop guide](desktop/README.md) · [Security](docs/SECURITY.md) · [License](LICENSE)

<img src="docs/media/sunburst.gif" alt="The Sunburst landing page separates a burger into its ingredients as the guest scrolls." width="800">

</div>

Urban Eats connects the people placing orders with the people serving them. Guests can reserve a table or order delivery. Waiters send tickets from the dining room. Owners follow each order, update the menu and see which tables need attention.

The project includes **three Windows apps built with Go and Wails**, a shared Go API, and a **Spring Boot website**. Each service has its own authentication and booking rules. Both use MongoDB.

## A shift at Urban Eats

| Customer · Sunburst | Waiter · Coast |
| :--- | :--- |
| [![Customer homepage with the featured burger and menu categories](docs/media/customer.png)](docs/media/customer.png) | [![Waiter menu with an open ticket for table six](docs/media/waiter.png)](docs/media/waiter.png) |
| Browse the menu, adjust the bag, reserve a table or follow a delivery. | Open a table, add dishes and notes, send a ticket and record cash after service. |
| **Owner · Signal** | **Floor plan · Shift** |
| [![Sales overview with daily revenue and top dishes](docs/media/owner.png)](docs/media/owner.png) | [![Floor plan with reservations and a table detail panel](docs/media/floor.png)](docs/media/floor.png) |
| Check sales, popular dishes and recent orders. Manage menu availability and feedback. | Select a table to see its reservations and open tickets during service. |

<details>
<summary><strong>Follow a dine-in ticket through service</strong></summary>

1. The waiter selects a table, adds dishes and sends the ticket.
2. Staff start preparation and mark the food ready. The waiter sees the updated ticket.
3. The waiter marks it served. After collecting cash, they close the bill.

<img src="docs/media/service.gif" alt="A rotating preview of the owner's dashboard, floor plan and waiter terminal" width="800">

Screenshots use sample data. Select any image in the gallery for the full-size view.

</details>

## How the apps connect

```mermaid
flowchart LR
    C[Customer] --> G[Go API]
    W[Waiter] --> G
    O[Owner] --> G
    B[Connected browser views] --> G
    G --> M[(MongoDB)]
    S[Spring website] --> J[Spring Boot API]
    J --> M
```

The Go API wakes waiting clients after a write. Each client then requests the latest data for its role. A periodic refresh also picks up changes made outside the Go service.

| Experience | What to use it for |
| --- | --- |
| **Go apps and connected browser views** | Live staff updates, cash-on-delivery orders, 90-minute table reservations and dine-in service |
| **Spring website** | Account registration and recovery, profile editing, loyalty coins, coupons, hall bookings, kitchen board and administration |

> [!IMPORTANT]
> Use one booking service at a time for the same restaurant. Go reserves time slots with a unique index. Spring uses a separate availability check. Online payment controls are configured for testing.

## Run locally

Start MongoDB Community Server on `127.0.0.1:27017`. Both services default to the `foodies` database. Use a development database for local experiments.

```powershell
git clone https://github.com/SohamTawde/URBAN_EATS.git
Set-Location URBAN_EATS
```

### Windows desktop apps

Use Windows x64, Go 1.25 or later, PowerShell 7 and Microsoft Edge WebView2. Run from the repository root.

```powershell
pwsh -File ./desktop/build-apps.ps1
./desktop/build/UrbanEats-API.exe
```

Keep the API running. Open the apps from `desktop/build` or use their browser views.

| Application | Windows executable | Local browser view |
| --- | --- | --- |
| Customer | `UrbanEats-Sunburst.exe` | [Home](http://127.0.0.1:8787/) |
| Owner | `UrbanEats-Owner.exe` | [Dashboard](http://127.0.0.1:8787/owner/) |
| Waiter | `UrbanEats-Waiter.exe` | [Terminal](http://127.0.0.1:8787/waiter/) |

Check [API health](http://127.0.0.1:8787/health) if a client cannot connect. The [desktop guide](desktop/README.md) covers build scripts, reservation rules and automated tests.

### Spring website

On a fresh clone, create the ignored local Spring configuration once. Skip this step if the file already exists. Supply credentials through the environment only.

```powershell
$file = 'src/main/resources/application.properties'
if (!(Test-Path -LiteralPath $file)) {
@'
spring.application.name=javadine
spring.data.mongodb.uri=${MONGODB_URI:mongodb://127.0.0.1:27017/foodies}
jwt.secret=${JWT_SECRET}
jwt.expiration-ms=28800000
server.port=${PORT:8080}
server.forward-headers-strategy=none
server.address=${URBAN_BIND:127.0.0.1}
server.error.include-message=never
server.error.include-stacktrace=never
server.tomcat.connection-timeout=10s
spring.servlet.multipart.max-file-size=5MB
spring.servlet.multipart.max-request-size=6MB
resend.api.key=${RESEND_API_KEY:}
resend.from.email=${RESEND_FROM_EMAIL:onboarding@resend.dev}
spring.web.resources.static-locations=classpath:/static/
spring.devtools.restart.enabled=false
logging.level.org.springframework.web=INFO
'@ | Set-Content -LiteralPath $file -Encoding ascii
}
```

Use JDK 21 and the included Maven wrapper. These PowerShell 7 commands create a session-only signing key and select port 8082.

```powershell
$env:JWT_SECRET = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$env:PORT = "8082"
./mvnw.cmd spring-boot:run
```

Open [the landing page](http://127.0.0.1:8082/), [owner dashboard](http://127.0.0.1:8082/owner.html), [waiter terminal](http://127.0.0.1:8082/waiter.html) or [kitchen board](http://127.0.0.1:8082/kitchen.html). Changing the signing key invalidates existing sessions.

**First run.** Spring seeds a sample menu when the foods collection is empty. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` before starting Spring for verification and recovery emails. Create and verify a customer through the website. A database administrator must assign `OWNER` or `WAITER` to dedicated verified staff accounts. No default staff passwords are provided.

## Repository map

| Path | Contents |
| --- | --- |
| [desktop](desktop/) | Go API, service logic, Windows build scripts and tests |
| [desktop/cmd/guest](desktop/cmd/guest/) | Customer executable and generated UI staging area |
| [desktop/ui](desktop/ui/) · [desktop/waiter](desktop/waiter/) | Owner and waiter interfaces |
| [desktop/internal/bridge](desktop/internal/bridge/) | Native window controls and HTTP client |
| [src/main/java/com/Javadine](src/main/java/com/Javadine/) | Spring controllers, services, security and MongoDB repositories |
| [src/main/resources/static](src/main/resources/static/) | Website pages and the shared customer interface |
| [docs](docs/) | Security notes and preview media |

## Rights and credits

Created by [Soham Tawde](https://github.com/SohamTawde). © 2026 Soham Tawde. **All rights reserved** for original work. See the [rights notice](LICENSE). Third-party components and fonts retain their own licenses.
