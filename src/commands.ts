import { readConfig, setUser } from "./config.js";
import { createUser, getUserByName, deleteAllUsers, getUsers } from "./lib/db/queries/users.js";
import { fetchFeed } from "./rss.js";
import { createFeed, getFeedByUrl, getFeeds, getNextFeedToFetch, markFeedFetched } from "./lib/db/queries/feeds.js";
import { Feed, User } from "./lib/db/schema.js";
import { createFeedFollow, deleteFeedFollow, getFeedFollowsForUser } from "./lib/db/queries/feedFollows.js";
import { createPost, getPostsForUser } from "./lib/db/queries/posts.js";

type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

export function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
  return async (cmdName: string, ...args: string[]) => {
    const config = readConfig();
    if (!config.currentUserName) {
      throw new Error("No user logged in");
    }
    const user = await getUserByName(config.currentUserName);
    if (!user) {
      throw new Error(`User "${config.currentUserName}" not found`);
    }
    await handler(cmdName, user, ...args);
  };
}

export type CommandHandler = (cmdName: string, ...args: string[]) => Promise<void>;

export type CommandsRegistry = Record<string, CommandHandler>;

export function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
): void {
  registry[cmdName] = handler;
}

export async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`Unknown command: ${cmdName}`);
  }
  await handler(cmdName, ...args);
}

export async function handlerLogin(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("login requires a username argument");
  }
  const username = args[0];
  const user = await getUserByName(username);
  if (!user) {
    throw new Error(`User "${username}" does not exist`);
  }
  setUser(username);
  console.log(`Logged in as: ${username}`);
}

export async function handlerRegister(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("register requires a username argument");
  }
  const username = args[0];

  const existing = await getUserByName(username);
  if (existing) {
    throw new Error(`User "${username}" already exists`);
  }

  const user = await createUser(username);
  setUser(username);
  console.log(`User created successfully!`);
  console.log(user);
}

export async function handlerReset (cmdName: string, ...args: string[]) : Promise<void> {
    await deleteAllUsers();
    console.log("Database reset successfully!");
}

export async function handlerUsers(cmdName: string, ...args: string[]): Promise<void> {
  const config = readConfig();
  const allUsers = await getUsers();

  for (const user of allUsers) {
    const isCurrent = user.name === config.currentUserName;
    console.log(`* ${user.name}${isCurrent ? " (current)" : ""}`);
  }
}

export async function handlerAgg(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) throw new Error("agg requires a time_between_reqs argument (e.g. 30s, 1m)");

  const timeBetweenRequests = parseDuration(args[0]);
  console.log(`Collecting feeds every ${args[0]}`);
  await scrapeFeeds();

  const interval = setInterval(() => {
    scrapeFeeds().catch(console.error);
  }, timeBetweenRequests);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

function printFeed(feed: Feed, user: User): void {
  console.log("Feed created successfully!");
  console.log(`  ID:         ${feed.id}`);
  console.log(`  Name:       ${feed.name}`);
  console.log(`  URL:        ${feed.url}`);
  console.log(`  User:       ${user.name}`);
  console.log(`  Created at: ${feed.createdAt}`);
}

export async function handlerAddFeed(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length < 2) throw new Error("addfeed requires a name and a URL");
  const [name, url] = args;
  const feed = await createFeed(name, url, user.id);
  const follow = await createFeedFollow(user.id, feed.id);
  printFeed(feed, user);
  console.log(`${follow.userName} is now following: ${follow.feedName}`);
}

export async function handlerFeeds(cmdName: string, ...args: string[]): Promise<void> {
  const allFeeds = await getFeeds();
  for (const feed of allFeeds) {
    console.log(`* Name: ${feed.name}`);
    console.log(`  URL:  ${feed.url}`);
    console.log(`  User: ${feed.userName}`);
    console.log("");
  }
}

export async function handlerFollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length === 0) throw new Error("follow requires a URL");
  const feed = await getFeedByUrl(args[0]);
  if (!feed) throw new Error(`No feed found with URL: ${args[0]}`);
  const follow = await createFeedFollow(user.id, feed.id);
  console.log(`${follow.userName} is now following: ${follow.feedName}`);
}

export async function handlerFollowing(cmdName: string, user: User, ...args: string[]): Promise<void> {
  const follows = await getFeedFollowsForUser(user.id);
  for (const follow of follows) {
    console.log(`* ${follow.feedName}`);
  }
}

export async function handlerUnfollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length === 0) throw new Error("unfollow requires a URL argument");
  const url = args[0];
  await deleteFeedFollow(user.id, url);
  console.log(`Successfully unfollowed: ${url}`);
}

async function scrapeFeeds() {
  const feed = await getNextFeedToFetch();
  if (!feed) {
    console.log("No feeds to fetch");
    return;
  }

  console.log(`Fetching feed: ${feed.name}`);
  await markFeedFetched(feed.id);

  const rssFeed = await fetchFeed(feed.url);

  for (const item of rssFeed.channel.item) {
    let publishedAt: Date | undefined;
    if (item.pubDate) {
      const parsed = new Date(item.pubDate);
      if (!isNaN(parsed.getTime())) publishedAt = parsed;
    }

    const post = await createPost(
      item.title,
      item.link,
      feed.id,
      item.description,
      publishedAt
    );

    if (post) console.log(`  Saved: ${post.title}`);
    else console.log(`  Skipped (already exists): ${item.title}`);
  }
}

function parseDuration(durationStr: string): number {
  const regex = /^(\d+)(ms|s|m|h)$/;
  const match = durationStr.match(regex);
  if (!match) throw new Error(`Invalid duration: ${durationStr}`);

  const value = parseInt(match[1]);
  const unit = match[2];

  switch (unit) {
    case "ms": return value;
    case "s":  return value * 1000;
    case "m":  return value * 60 * 1000;
    case "h":  return value * 60 * 60 * 1000;
    default:   throw new Error(`Unknown unit: ${unit}`);
  }
}

export async function handlerBrowse(cmdName: string, user: User, ...args: string[]): Promise<void> {
  const limit = args[0] ? parseInt(args[0]) : 2;

  const userPosts = await getPostsForUser(user.id, limit);

  if (userPosts.length === 0) {
    console.log("No posts found. Try running: npm run start agg 30s");
    return;
  }

  for (const post of userPosts) {
    console.log(`\n ${post.title}`);
    console.log(`    ${post.url}`);
    if (post.description) console.log(`${post.description.slice(0, 100)}...`);
    if (post.publishedAt) console.log(`${post.publishedAt.toDateString()}`);
  }
}