/**
 * Base service class providing common functionality for entity services.
 * Centralizes shared logic for fetching, existence checks, and metadata generation.
 *
 * @template TDetails - The detailed entity type (e.g., GameDetails, PlayerDetails)
 * @template TSummary - The summary entity type (e.g., GameSummary, PlayerSummary)
 */

import { logger } from "@/lib/logger";
import { callInternalApi } from "@/lib/internal-api/callInternalApi";
export interface FetchOptions {
  search?: string;
  page?: number;
  limit?: number;
  locale?: string;
  [key: string]: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface EntityMetadata {
  title: string;
  description?: string;
  openGraph?: {
    title: string;
    description?: string;
    images?: string[];
  };
}

export abstract class BaseService<TDetails, TSummary> {
  /**
   * The name of the entity type (e.g., "game", "player", "character")
   */
  protected abstract readonly entityName: string;

  /**
   * The API path for this entity (e.g., "/api/games", "/api/players")
   */
  protected abstract readonly apiPath: string;

  /**
   * Extracts the entity from the detail route's JSON. Override when the
   * route wraps it (e.g. `{ player }`).
   */
  protected unwrapDetails(body: unknown): TDetails | null {
    return (body as TDetails | null) ?? null;
  }

  /**
   * Fetches the details of a single entity by its identifier.
   *
   * @param identifier - The unique identifier (slug or ID) of the entity
   * @param locale - The locale for translations (default: "fr")
   * @returns The entity details or null if not found
   */
  async fetchDetails(identifier: string, locale: string = "fr"): Promise<TDetails | null> {
    try {
      const path = `${this.apiPath}/${identifier}?locale=${locale}`;
      const { ok, status, body } = await callInternalApi<unknown>(path);

      if (!ok) {
        if (status === 404) {
          return null;
        }
        logger.error(`${this.entityName} fetch failed`, { identifier, status, body });
        throw new Error(`Failed to fetch ${this.entityName} details: ${status}`);
      }

      return this.unwrapDetails(body);
    } catch (error) {
      logger.error(`Error fetching ${this.entityName} details`, { identifier, error });
      throw error;
    }
  }

  /**
   * Fetches a paginated list of entities with optional filters.
   *
   * @param options - Fetch options including search, pagination, and filters
   * @returns Paginated response with items and pagination metadata
   */
  async fetchList(options: FetchOptions = {}): Promise<PaginatedResponse<TSummary>> {
    try {
      const searchParams = new URLSearchParams();

      // Add all options to search params
      for (const [key, value] of Object.entries(options)) {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            searchParams.set(key, value.join(","));
          } else {
            searchParams.set(key, String(value));
          }
        }
      }

      const { ok, status, body } = await callInternalApi<PaginatedResponse<TSummary>>(
        `${this.apiPath}?${searchParams.toString()}`
      );

      if (!ok || body === null) {
        throw new Error(`Failed to fetch ${this.entityName} list: ${status}`);
      }

      return body;
    } catch (error) {
      logger.error(`Error fetching ${this.entityName} list`, { error });
      throw error;
    }
  }

  /**
   * Checks if an entity exists by its identifier.
   *
   * @param identifier - The unique identifier (slug or ID) of the entity
   * @param locale - The locale for translations (default: "fr")
   * @returns true if the entity exists, false otherwise
   */
  async exists(identifier: string, locale: string = "fr"): Promise<boolean> {
    try {
      const entity = await this.fetchDetails(identifier, locale);
      return entity !== null;
    } catch {
      return false;
    }
  }

  /**
   * Generates SEO metadata for an entity.
   * Subclasses should override this method to provide entity-specific metadata.
   *
   * @param identifier - The unique identifier (slug or ID) of the entity
   * @param locale - The locale for translations (default: "fr")
   * @returns Metadata object for SEO
   */
  async generateMetadata(identifier: string, locale: string = "fr"): Promise<EntityMetadata> {
    try {
      const entity = await this.fetchDetails(identifier, locale);

      if (!entity) {
        return {
          title: locale === "fr" ? `${this.entityName} non trouvé` : `${this.entityName} not found`,
        };
      }

      // Default implementation - subclasses should override for specific behavior
      return this.buildMetadata(entity, locale);
    } catch (error) {
      logger.error(`Error generating ${this.entityName} metadata`, { identifier, error });
      return {
        title: locale === "fr" ? "Erreur" : "Error",
      };
    }
  }

  /**
   * Builds metadata from an entity. Subclasses should override this method
   * to provide entity-specific metadata formatting.
   *
   * @param entity - The entity to build metadata from
   * @param locale - The locale for translations
   * @returns Metadata object for SEO
   */
  protected abstract buildMetadata(entity: TDetails, locale: string): EntityMetadata;
}
