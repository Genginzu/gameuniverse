import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { FriendServerService } from "@/lib/services/friendServerService";
import { friendRequested } from "@/lib/services/notifications";
import { profileExists } from "@/lib/services/playerLookupService";
import { parsePaginationParams } from "@/lib/api-utils";
import { conflict, defineRoute, notFound, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/friends — List accepted friends with pagination.
 * Public for accepted friends. If the requester is the profile owner,
 * pending received requests are included in the response.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, user, params }) => {
  const { id: playerId } = params;
  const { page, limit } = parsePaginationParams(request.nextUrl.searchParams);

  const friendsResponse = await FriendServerService.getFriends(playerId, page, limit);

  if (user?.id === playerId) {
    friendsResponse.pendingRequests = await FriendServerService.getPendingRequests(playerId);
  }

  return NextResponse.json(friendsResponse);
});

/**
 * POST /api/players/[id]/friends — Send a friend request.
 * The authenticated user is the sender; [id] is the receiver.
 * Validates: auth, self-request, target exists, no duplicate relationship.
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "friendRequest" },
  async ({ user, params }) => {
    const { id: playerId } = params;

    if (user.id === playerId) {
      throw validationError(undefined, "Cannot send friend request to yourself");
    }

    const supabase = await createRouteHandlerClient();
    if (!(await profileExists(supabase, playerId))) throw notFound("Player not found");

    const relationship = await FriendServerService.getRelationshipStatus(user.id, playerId);
    if (relationship.status !== "none") throw conflict("Friendship already exists");

    const friendship = await FriendServerService.sendRequest(user.id, playerId);

    await friendRequested({
      friendshipId: friendship.id,
      requesterId: user.id,
      receiverId: playerId,
    });

    return NextResponse.json(friendship, { status: 201 });
  }
);
