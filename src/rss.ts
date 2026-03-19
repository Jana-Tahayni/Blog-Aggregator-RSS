import { XMLParser } from "fast-xml-parser";

type RSSItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
};

type RSSFeed = {
  channel: {
    title: string;
    link: string;
    description: string;
    item: RSSItem[];
  };
};

export async function fetchFeed(feedURL: string): Promise<RSSFeed> {
  const response = await fetch(feedURL, {
    headers: { "User-Agent": "gator" },
  });
  const xmlText = await response.text();


  const parser = new XMLParser();
  const parsed = parser.parse(xmlText);


  const channel = parsed?.rss?.channel;
  if (!channel) {
    throw new Error("Invalid RSS feed: missing channel");
  }


  const { title, link, description } = channel;
  if (!title || !link || !description) {
    throw new Error("Invalid RSS feed: missing required fields");
  }


  let items: RSSItem[] = [];
  if (channel.item) {
    const raw = Array.isArray(channel.item) ? channel.item : [channel.item];
    items = raw
      .filter((item: any) => item.title && item.link && item.description && item.pubDate)
      .map((item: any) => ({
        title: item.title,
        link: item.link,
        description: item.description,
        pubDate: item.pubDate,
      }));
  }


  return {
    channel: { title, link, description, item: items },
  };
}