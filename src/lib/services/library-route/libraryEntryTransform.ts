import "server-only";

// Type definitions for Supabase query results
interface GameTranslation {
  title: string;
  description: string | null;
  language_code: string;
}

interface GenreTranslation {
  name: string;
  language_code: string;
}

interface Genre {
  id: string;
  slug: string;
  genre_translations: GenreTranslation[] | null;
}

interface GameGenre {
  genres: Genre | null;
}

interface Company {
  name: string;
}

interface GameCompany {
  role: string;
  is_primary: boolean;
  companies: Company | null;
}

interface GamePrice {
  price: number;
  currency: string;
  is_available: boolean;
}

interface Rating {
  display_name: string;
  minimum_age: number;
}

interface GameRating {
  is_primary: boolean;
  ratings: Rating | null;
}

interface GameArtwork {
  url: string;
  artwork_type: string;
  is_featured: boolean;
}

interface LibraryGame {
  id: string;
  slug: string;
  release_date: string | null;
  metascore: number | null;
  cover_image_url: string | null;
  background_color: string | null;
  game_translations: GameTranslation[] | null;
  game_genres: GameGenre[] | null;
  game_companies: GameCompany[] | null;
  game_prices: GamePrice[] | null;
  game_ratings: GameRating[] | null;
  game_artwork: GameArtwork[] | null;
}

interface LibraryEntry {
  id: string;
  game_id: string;
  status: string;
  added_at: string;
  play_time_hours: number | null;
  rating: number | null;
  notes: string | null;
  games: LibraryGame | null;
}

function mapLibraryEntry(item: LibraryEntry, locale: string) {
  const game = item.games;
  if (!game) return null;

  // Requested locale first, fallback to any translation
  const translation =
    game.game_translations?.find((t) => t.language_code === locale) ||
    game.game_translations?.[0];

  // Transform genres
  const genres =
    game.game_genres?.map((gg) => {
      const genre = gg.genres;
      const genreTranslation =
        genre?.genre_translations?.find((gt) => gt.language_code === locale) ||
        genre?.genre_translations?.[0];

      return {
        id: genre?.id,
        name: genreTranslation?.name || "Unknown Genre",
      };
    }) || [];

  // Get background image from artwork
  const gameArtwork = game.game_artwork || [];
  const backgroundArtwork =
    gameArtwork.find((a) => a.is_featured) ||
    gameArtwork.find((a) => a.artwork_type === "wallpaper") ||
    gameArtwork[0];

  // Extract developer and publisher from game_companies
  const gameCompanies = game.game_companies || [];
  const developerCompany =
    gameCompanies.find((gc) => gc.role === "developer" && gc.is_primary) ||
    gameCompanies.find((gc) => gc.role === "developer");
  const publisherCompany =
    gameCompanies.find((gc) => gc.role === "publisher" && gc.is_primary) ||
    gameCompanies.find((gc) => gc.role === "publisher");

  // Extract price from game_prices (get first available price)
  const gamePrices = game.game_prices || [];
  const availablePrice = gamePrices.find((gp) => gp.is_available) || gamePrices[0];

  // Extract rating from game_ratings (get primary rating)
  const gameRatings = game.game_ratings || [];
  const primaryRating = gameRatings.find((gr) => gr.is_primary) || gameRatings[0];

  return {
    id: game.id,
    slug: game.slug,
    title: translation?.title || "Untitled Game",
    description: translation?.description,
    coverImage: game.cover_image_url,
    backgroundImage: backgroundArtwork?.url,
    backgroundColor: game.background_color,
    releaseDate: game.release_date,
    releaseYear: game.release_date ? new Date(game.release_date).getFullYear() : undefined,
    genres,
    developer: developerCompany?.companies?.name || "Unknown Developer",
    publisher: publisherCompany?.companies?.name || "Unknown Publisher",
    metascore: game.metascore,
    currentPrice: availablePrice?.price,
    currency: availablePrice?.currency,
    pegiRating: primaryRating?.ratings?.minimum_age,
    ratingDisplayName: primaryRating?.ratings?.display_name,
    // Library-specific data
    libraryStatus: item.status,
    addedAt: item.added_at,
    playTimeHours: item.play_time_hours,
    userRating: item.rating,
    notes: item.notes,
  };
}

/** Transform the data to match our frontend expectations. */
export function mapLibraryEntries(libraryGames: unknown, locale: string) {
  return (libraryGames as unknown as LibraryEntry[])
    ?.map((item) => mapLibraryEntry(item, locale))
    .filter(Boolean);
}
