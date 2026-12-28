# Prisma Decisions

Prisma Decisions is Equinor's decision quality tool. Teams structure and evaluate decisions with influence diagrams, decision trees and strategy tables.

This repository contains:

- [`prisma-ui`](prisma-ui/) — the React user interface
- [`prisma-api`](prisma-api/) — the .NET API with its database migrations, and the Python solver service it calls
- [`prisma-infra`](prisma-infra/) — the Azure infrastructure and operational scripts

## Getting started

You need [mise](https://mise.jdx.dev/). From the repository root:

```console
mise install
mise run setup
mise run dev
```

The application starts at <http://localhost:5004>, the API at <http://localhost:5199> and the solver at <http://localhost:8000>. The API uses a local SQLite database. The setup task installs dependencies and pre-commit hooks, and checks the required API secret.

Useful tasks:

| Task | Purpose |
| --- | --- |
| `mise run dev` | Run the solver, API and UI locally with a SQLite database |
| `mise run dev:ui:remote` | Run only the UI against the remote development API |
| `mise run research` | Run the solver, API and UI in Docker in Research mode (no sign-in); needs Docker |
| `mise run check` | Run the same API and UI checks as CI |
| `mise run test` | Run all API, solver and UI tests |
| `mise run db:migration:add <name>` | Add an EF Core migration for SQLite and SQL Server |
| `mise run infra:check` | Check infrastructure templates and release detection without deploying |

Run `mise tasks` to list all available tasks.

To compare and build base-image candidates without changing a Dockerfile, run
`bash .github/scripts/check-base-image-local.sh node` (also supports `python`,
`dotnet-sdk`, and `dotnet-aspnet`). This requires Python 3.9+, Docker with Buildx,
Trivy, and curl. The scanner ranks image digests by critical, high, medium, then
low vulnerability counts and tries to build up to three improved candidates.
Docker Hub candidates must be older than seven days; .NET candidates are not
age-filtered because the registry does not provide tag update times. An update
is proposed only when a candidate builds successfully.

Automated base-image PRs require a GitHub App installed on this repository with
**Contents: read and write** and **Pull requests: read and write** permissions.
Set the repository Actions variable `APP_ID` to its App ID and the repository
secret `APP_PRIVATE_KEY` to the base64-encoded contents of its unencrypted PEM
private key. The workflow uses the App token to trigger the normal PR checks;
it fails rather than falling back to `GITHUB_TOKEN` if the App is not configured.

## Documentation

- [UI](prisma-ui/README.md)
- [API and solver](prisma-api/README.md)
- [Build and release](prisma-api/docs/build-and-release.md)
- [Infrastructure deployment](prisma-infra/README.md)
- [Contributing](CONTRIBUTING.md)
- [Prisma Decisions Docs](https://github.com/equinor/prisma-decision-docs)
