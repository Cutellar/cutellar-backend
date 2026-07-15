# Contributing to Cutellar Backend

Thank you for your interest in contributing to Cutellar Backend.

## Getting Started

1. Fork the repository
2. Clone your fork
3. Create a feature branch (`git checkout -b feature/my-feature`)
4. Install dependencies (`npm install`)
5. Start local services (`docker compose up -d`)
6. Run migrations (`npx prisma migrate dev`)
7. Start the dev server (`npm run dev`)

## Development Workflow

### Code Style

- TypeScript strict mode
- Prettier for formatting (100 char line width, double quotes, trailing commas)
- ESLint for linting
- No unused imports or variables

### Testing

- Write tests for new features using Vitest
- Run `npm test` before pushing
- Aim for meaningful coverage, not just line coverage

### Commits

- Use conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`
- Keep commits focused and atomic
- Reference issues where applicable

### Pull Requests

1. Update documentation if your change affects the API
2. Add tests for new functionality
3. Ensure all CI checks pass
4. Request a review from maintainers

## Architecture

```
src/
  config.ts        → Environment validation
  app.ts           → Express middleware setup
  index.ts         → Server startup
  routes/          → HTTP handlers
  services/        → Business logic
  middleware/       → Request processing
  utils/           → Shared utilities
```

## Adding a New Endpoint

1. Create a route file in `src/routes/`
2. Add business logic in `src/services/` if needed
3. Register the route in `src/routes/index.ts`
4. Add tests in `tests/routes/`
5. Update the API documentation in README

## Adding a New Service

1. Create the service in `src/services/`
2. Add configuration to `src/config.ts` if needed
3. Add tests in `tests/services/`
4. Document environment variables in `.env.example`

## Database Changes

1. Update `prisma/schema.prisma`
2. Run `npx prisma migrate dev --name description`
3. Test the migration against a clean database
4. Commit both the schema and migration files

## Reporting Issues

Use GitHub Issues with the provided templates:
- Bug reports: Include reproduction steps, expected behavior, actual behavior
- Feature requests: Describe the use case, proposed solution, alternatives considered

## License

By contributing, you agree that your contributions will be licensed under the GPL-3.0 License.
