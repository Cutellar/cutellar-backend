# Cutellar Backend

[![CI](https://github.com/Cutellar/cutellar-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/Cutellar/cutellar-backend/actions/workflows/ci.yml)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)

REST API for the Cutellar creator asset marketplace on Stellar/Soroban.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│   Clients   │────▶│  Express API │────▶│  PostgreSQL  │
└─────────────┘     │              │     └──────────────┘
                    │  ┌────────┐  │     ┌──────────────┐
                    │  │ Redis  │──│────▶│    Redis     │
                    │  └────────┘  │     └──────────────┘
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐     ┌──────────────┐
                    │  Stellar     │────▶│  Soroban     │
                    │  Sync Job    │     │  Contract    │
                    └──────────────┘     └──────────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         ┌─────────┐ ┌─────────┐ ┌─────────┐
         │ Pinata  │ │ Cloudflare│ │ Stripe │
         │ (IPFS)  │ │   R2     │ │ Connect│
         └─────────┘ └─────────┘ └─────────┘
```

## Tech Stack

| Component        | Technology                     |
|------------------|--------------------------------|
| Runtime          | Node.js 20                     |
| Framework        | Express 5                      |
| Language         | TypeScript (strict)            |
| Database         | PostgreSQL 16 (Prisma ORM)    |
| Cache            | Redis 7                        |
| Blockchain       | Stellar/Soroban SDK            |
| Storage          | Pinata IPFS + Cloudflare R2    |
| Payments         | Stripe Connect                 |
| Testing          | Vitest                         |
| Linting          | ESLint + Prettier              |
| Containerization | Docker (multi-stage)           |

## Getting Started

### Prerequisites

- Node.js 20+
- Docker and Docker Compose
- A Stellar testnet account (for sync testing)

### Quick Start

```bash
# Clone and setup
git clone https://github.com/Cutellar/cutellar-backend.git
cd cutellar-backend
bash scripts/setup.sh

# Copy environment file
cp .env.example .env

# Edit .env with your keys
vim .env

# Start the dev server
npm run dev
```

### Manual Setup

```bash
npm install
npx prisma generate
docker compose up -d
npx prisma migrate dev --name init
npm run dev
```

## API Endpoints

### Health & Metrics

| Method | Endpoint       | Description                 |
|--------|----------------|-----------------------------|
| GET    | /api/v1/health | Service health check        |
| GET    | /api/v1/metrics| System metrics and stats    |

### Assets

| Method | Endpoint              | Description                    |
|--------|-----------------------|--------------------------------|
| GET    | /api/v1/assets        | List assets with pagination    |
| GET    | /api/v1/assets/:id    | Get asset details              |
| POST   | /api/v1/assets        | Register a new asset           |

**Query parameters for listing:**
- `page` (default: 1)
- `limit` (default: 20, max: 100)
- `category` - filter by category
- `author` - filter by author address
- `search` - full-text search on title/description

### Sales

| Method | Endpoint       | Description               |
|--------|----------------|---------------------------|
| GET    | /api/v1/sales  | List sales with pagination|

**Query parameters:**
- `page`, `limit`
- `asset_id` - filter by asset
- `buyer` - filter by buyer address

### Licenses

| Method | Endpoint                                  | Description              |
|--------|-------------------------------------------|--------------------------|
| GET    | /api/v1/licenses                          | List licenses            |
| GET    | /api/v1/licenses/verify/:asset_id/:buyer  | Verify a license         |

### Offers

| Method | Endpoint              | Description               |
|--------|-----------------------|---------------------------|
| GET    | /api/v1/offers        | List offers               |
| POST   | /api/v1/offers        | Create a new offer        |
| POST   | /api/v1/offers/:id/accept | Accept an offer       |
| POST   | /api/v1/offers/:id/reject | Reject an offer       |
| POST   | /api/v1/offers/:id/counter | Counter an offer      |

### Authors

| Method | Endpoint                  | Description            |
|--------|---------------------------|------------------------|
| GET    | /api/v1/authors/:address  | Get author profile     |

### Upload

| Method | Endpoint       | Description                      |
|--------|----------------|----------------------------------|
| POST   | /api/v1/upload | Upload a file (raw body)         |

Files < 100MB go to IPFS (Pinata). Files >= 100MB go to Cloudflare R2.

### DMCA

| Method | Endpoint                     | Description               |
|--------|------------------------------|---------------------------|
| POST   | /api/v1/dmca/takedown        | File a DMCA takedown      |
| GET    | /api/v1/dmca/takedowns       | List takedown requests    |
| POST   | /api/v1/dmca/takedowns/:id/resolve | Resolve a takedown |

## Response Format

All responses use JSON. List endpoints return:

```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

Error responses:

```json
{
  "error": "Error message"
}
```

Validation errors:

```json
{
  "error": "Validation failed",
  "errors": {
    "fieldName": "Field is required"
  }
}
```

## Server-Sent Events

Connect to receive real-time updates:

```
GET /api/v1/sse
```

Events:
- `asset_registered` - New asset registered
- `asset_sold` - Asset purchased
- `offer_created` - New offer on an asset
- `offer_accepted` - Offer accepted
- `offer_rejected` - Offer rejected
- `offer_countered` - Offer countered
- `dmca_takedown` - DMCA takedown filed
- `upload_completed` - File upload finished

## Rate Limiting

Default: 100 requests per minute per IP.

Headers:
- `X-RateLimit-Limit`
- `X-RateLimit-Remaining`
- `X-RateLimit-Reset`

## Environment Variables

See `.env.example` for the full list with descriptions.

## Database

### Schema

- **Author** - Creator profiles with Stellar addresses
- **Asset** - Marketplace listings linked to Soroban contracts
- **Sale** - Purchase records
- **License** - Ownership licenses
- **RoyaltyPayout** - Royalty distributions
- **Offer** - Price negotiations
- **DmcaTakedown** - Copyright takedown requests
- **SyncState** - Stellar ledger sync tracking

### Migrations

```bash
npx prisma migrate dev --name description  # Create migration
npx prisma migrate deploy                 # Apply migrations
npx prisma migrate reset                  # Reset database
npx prisma studio                         # Open Prisma Studio
```

## Docker

### Development

```bash
docker compose up -d           # Start PostgreSQL + Redis
npm run dev                    # Start dev server with hot reload
```

### Production

```bash
docker build -t cutellar-backend .
docker run -p 3000:3000 --env-file .env cutellar-backend
```

## Testing

```bash
npm test               # Run all tests
npm run test:watch     # Watch mode
```

## Code Quality

```bash
npm run lint           # Check for lint errors
npm run lint:fix       # Auto-fix lint errors
npm run format         # Format code with Prettier
npm run format:check   # Check formatting
npm run typecheck      # Type check with TypeScript
```

## Project Structure

```
cutellar-backend/
├── src/
│   ├── index.ts              # Server entry point
│   ├── config.ts             # Environment validation
│   ├── app.ts                # Express middleware setup
│   ├── prisma.ts             # Prisma client
│   ├── routes/               # HTTP route handlers
│   │   ├── index.ts          # Route aggregator
│   │   ├── assets.ts         # Asset CRUD
│   │   ├── sales.ts          # Sale listing
│   │   ├── licenses.ts       # License verification
│   │   ├── offers.ts         # Offer negotiations
│   │   ├── authors.ts        # Author profiles
│   │   ├── upload.ts         # File uploads
│   │   ├── dmca.ts           # DMCA takedowns
│   │   └── health.ts         # Health and metrics
│   ├── services/             # Business logic
│   │   ├── stellar.ts        # Soroban event sync
│   │   ├── cache.ts          # Redis caching
│   │   ├── storage.ts        # IPFS + R2 uploads
│   │   ├── stripe.ts         # Stripe Connect
│   │   └── sse.ts            # Server-Sent Events
│   ├── middleware/            # Request processing
│   │   ├── rateLimit.ts      # Rate limiting
│   │   ├── auth.ts           # Authentication
│   │   └── errorHandler.ts   # Error handling
│   └── utils/                # Shared utilities
│       ├── logger.ts         # Structured logging
│       └── errors.ts         # Custom error classes
├── prisma/
│   └── schema.prisma         # Database schema
├── jobs/
│   └── sync.ts               # Standalone sync job
├── tests/                    # Test suites
├── scripts/                  # Dev scripts
├── docker-compose.yml        # Local services
├── Dockerfile                # Production image
└── .github/                  # CI and templates
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

GPL-3.0 - See [LICENSE](LICENSE) for details.
