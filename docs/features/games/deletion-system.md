# Game Deletion System

## Overview

Removing a game from the admin deletes the `games` row; the database cleans
its related data. This covers **Requirement 6.3**: "WHEN deleting a game, THE
Game_Library SHALL remove it from all search results."

## Features

### 1. Cascade deletion

The database schema uses `ON DELETE CASCADE` constraints to automatically remove
all related data when a game is deleted:

- `game_translations` - All translations for the game
- `game_genres` - Genre associations
- `game_companies` - Developer/publisher relationships
- `game_screenshots` - Screenshot media
- `game_artwork` - Artwork media
- `game_videos` - Video media
- `game_prices` - Pricing information across stores

The delete routes no longer run a consistency check after each deletion: the
cascade already guarantees it, and the old per-game check cost 8 sequential
queries per game.

### 2. On-demand verification

`POST /api/admin/games/verify-deletion` checks that deleted games left no row
behind. `verifyGameDeletionConsistency(gameIds)` (`src/lib/realtime-updates.ts`)
runs one query per table for the whole id list, in parallel (8 queries,
whatever the number of games, max 100).

### 3. Cache invalidation

After a deletion, the ISR pages `/{locale}/games/{slug}` of the deleted games
are revalidated with `revalidateGamePages(slugs)`. Bulk updates read the slugs
back from the `update ... select("slug")` call.

## API Endpoints

### Single Game Deletion

```
DELETE /api/admin/games/[id]
```

**Response:**

```json
{
  "message": "Game deleted successfully with complete cleanup",
  "gameId": "uuid",
  "slug": "game-slug",
  "deletionSummary": {
    "relatedDataCounts": {
      "translations": 2,
      "genres": 3,
      "companies": 2,
      "screenshots": 5,
      "artwork": 3,
      "videos": 2,
      "prices": 4
    },
    "timestamp": "2024-01-09T10:30:00.000Z"
  }
}
```

### Bulk Game Deletion

```
PATCH /api/admin/games
```

**Request Body** (`game_ids`: 1 to 100 ids):

```json
{
  "operation": "delete",
  "game_ids": ["uuid1", "uuid2", "uuid3"]
}
```

**Response:**

```json
{
  "message": "Successfully deleted 3 games with complete cleanup",
  "deletedIds": ["uuid1", "uuid2", "uuid3"],
  "deletionSummary": [
    {
      "id": "uuid1",
      "slug": "game-1",
      "relatedDataCounts": { ... }
    }
  ],
  "timestamp": "2024-01-09T10:30:00.000Z"
}
```

### Deletion Verification

```
POST /api/admin/games/verify-deletion
```

**Request Body** (1 to 100 ids):

```json
{
  "game_ids": ["uuid1", "uuid2"]
}
```

**Response:**

```json
{
  "message": "Deletion consistency verification completed",
  "gameIds": ["uuid1", "uuid2"],
  "result": {
    "isConsistent": true,
    "inconsistencies": []
  },
  "timestamp": "2024-01-09T10:30:00.000Z"
}
```

## Error Handling

1. **Game not found**: 404 with a clear message
2. **Database errors**: logged, 500
3. **Permission errors**: 401 signed out, 403 non-admin

## Auditing

Every deletion logs the game id, slug and the related data counts read before
the deletion.
