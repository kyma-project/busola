# Testing Strategy

Each pull request (PR) to the repository triggers CI/CD jobs that verify the Busola configuration, build and run integration tests.

- `Busola Web Build / Build Web Image` - Checks the ESLint code quality and builds the web Docker image.
- `Busola Build / Build Image` - Checks the ESLint code quality and builds the web and backend Docker image.
- `Busola Backend Build / Build Backend Image` - Builds the backend Docker image. The job runs only when changes affect the backend.
- `Busola Dev Toolbox Build / Build Image` - Builds the dev toolbox Docker image. The job runs only when changes affect `Dockerfile.dev-toolbox`.
- `PR image / busola`, `PR image / busola-web`, `PR image / busola-backend`, `PR image / busola-dev-toolbox` - Show that the image built in the PR is published to `ghcr.io/kyma-project/busola/<image>:PR-<number>`. Images are published only for PRs from authors with write access to the repository, and are deleted after 7 days.
- `PR Integration Cluster Tests / run-cluster-test` - Performs integration testing for Busola related to cluster-level functionalities using a k3d cluster.
- `PR Integration Namespace Tests / run-namespace-test` - Performs integration testing for Busola related to namespace-level functionalities using a k3d cluster.
- `PR Kyma Dashboard Integration Tests Dev / run-integration-test` - Performs integration testing for Busola with DEV environement and configuration related to the Kyma functionalities using a k3d cluster with installed Kyma.
- `PR Kyma Dashboard Smoke Tests Stage / run-smoke-test-stage` - Performs smoke testing for Busola with STAGE environement and configuration related to the Kyma functionalities using a k3d cluster with installed Kyma.
- `PR Kyma Dashboard Smoke Tests Prod / run-smoke-test-prod` - Performs smoke testing for Busola with PROD environement and configuration related to the Kyma functionalities using a k3d cluster with installed Kyma.
- `PR Lighthouse Test / run-lighthouse-test` - Performs performance testing for Busola - threshold for accessibility: 80, best-practices: 100.
- `PR Lint Check / run-lint-check` - Performing ESlint and Prettier code quality.
- `PR Unit and Component Tests / run-unit-and-component-test` - Performs unit and component tests of Busola.
- `Lint Markdown Links PR / markdown-link-check` - Checks links in documentation.
- `CodeQL / Analyze (javascript)` - Code quality static code check.
- `PR Title Check / check-pr-type` - Checks the PR title prefix.
- `Check linked issues / check-linked-issue` - Checks if PR is linked to the issue.
- `Definition of done Check / check-unchecked-tasks` - Checks if all definitions of done boxes are checked.
- `Description Check / check-description` - Checks if the description is not empty.

After the pull request is merged, the following CI/CD jobs are executed:

- `Busola Web Build / Publish Web Image / Build image` - Builds the web Docker image and pushes it to the registry.
- `Busola Build / Publish Image / Build image` - Builds the web and backend Docker image and pushes it to the registry.
- `Busola Build / Publish Fips Image / Build image` - Builds the FIPS variant of the web and backend Docker image and pushes it to the restricted registry.
- `Busola Backend Build / Publish Backend Image / Build image` - Builds the backend Docker image and pushes it to the registry.
- `Busola Dev Toolbox Build / Publish Image / Build image` - Builds the dev toolbox Docker image and pushes it to the registry.
- `CodeQL / Analyze (javascript)` - Code quality static code check.

Following CI/CD jobs are executed once a week:

- `Accessibility Tests - run-accessibility-tests` - Performs accessibility tests of the Busola using k3d cluster with Kyma installed.
