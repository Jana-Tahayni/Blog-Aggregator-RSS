import { db } from "../index.js";
import { posts, feeds, feedFollows } from "../schema.js";
import { eq, desc, inArray } from "drizzle-orm";

export async function createPost(
  title: string,
  url: string,
  feedId: string,
  description?: string,
  publishedAt?: Date
) {
  try {
    const [result] = await db
      .insert(posts)
      .values({
        title,
        url,
        feedId,
        description: description ?? null,
        publishedAt: publishedAt ?? null,
      })
      .returning();
    return result;
  } catch (err: any) {
    if (err.cause?.code === "23505") return null;
    throw err;
  }
}


export async function getPostsForUser(userId: string, limit: number = 2) {
  const followedFeeds = await db
    .select({ feedId: feedFollows.feedId })
    .from(feedFollows)
    .where(eq(feedFollows.userId, userId));

  const feedIds = followedFeeds.map((f) => f.feedId);
  if (feedIds.length === 0) return [];

  return await db
    .select()
    .from(posts)
    .where(inArray(posts.feedId, feedIds))
    .orderBy(desc(posts.publishedAt))
    .limit(limit);
}