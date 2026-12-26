import type { CollectionItem } from "@/types/collection";
import { toAsciiSlug } from "@/lib/utils/slug-utils";

// Re-export CRUD functions for a single import point
export { fetchCollections, fetchCollectionDetail } from "./collectionQueries";
export {
  createCollection,
  updateCollection,
  deleteCollection,
  addItem,
  removeItem,
  updateItemNote,
  reorderItems,
} from "./collectionMutations";

export function generateSlug(name: string): string {
  return toAsciiSlug(name, "collection");
}

/** Next 0-based position, which appends the item at the end. */
export function calculateNextPosition(items: CollectionItem[]): number {
  return items.length;
}
