# Team Contribution Guide (10-Member Allocation)

| ID | Member | Module | Feature Branch | Setup Script |
| :--- | :--- | :--- | :--- | :--- |
| 01 | Sahan (Core Leader) | Architecture & Integration | `feature/core` | `scripts/members/01-core.bat` |
| 02 | Pasandhi | Authentication | `feature/auth` | `scripts/members/02-pasandhi-auth.bat` |
| 03 | Ashan | Vehicle Management | `feature/vehicles` | `scripts/members/03-ashan-vehicles.bat` |
| 04 | Dasini | Search & Filtering | `feature/search` | `scripts/members/04-dasini-search.bat` |
| 05 | Dilini | Availability | `feature/availability` | `scripts/members/05-dilini-availability.bat` |
| 06 | Kaumadi | Bookings | `feature/bookings` | `scripts/members/06-kaumadi-bookings.bat` |
| 07 | Maneka | SOAP Pricing | `feature/pricing` | `scripts/members/07-maneka-pricing.bat` |
| 08 | Narmada | Payments | `feature/payments` | `scripts/members/08-narmada-payments.bat` |
| 09 | Naveen | Admin Dashboard | `feature/admin` | `scripts/members/09-naveen-admin.bat` |
| 10 | Yeshika | Customer Dashboard | `feature/customer` | `scripts/members/10-yeshika-customer.bat` |

## Daily Member Workflow
1. Double-click your member BAT file (`scripts/members/XX-*.bat`) to switch safely to your feature branch.
2. Develop only inside your assigned module paths (defined in `config/team.json`).
3. Double-click `COMMIT.bat` — it validates ownership, blocks secret/DB files, runs ESLint + TypeScript checks, asks for a commit message and `[Y/N]` confirmation, merges `develop`, and pushes only your feature branch.
4. Open a Pull Request into `develop` for Team Lead review.
