/**
 * Non-destructive blog update for an EXISTING database.
 * Upserts Zeel Journal blog articles 1–5 (slugs "1"…"5") and leaves every other
 * table and any other blog posts untouched.
 *
 * Usage:  npm run db:blogs
 */
import { BlogStatus, PrismaClient } from "@prisma/client";
import { BLOG_POSTS } from "./blog-data";

const prisma = new PrismaClient();

async function main() {
  for (const post of BLOG_POSTS) {
    const data = {
      ...post,
      status: BlogStatus.PUBLISHED,
      isPublished: true,
    };
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: data,
      create: data,
    });
    console.log(`Upserted /blogs/${post.slug}  —  ${post.title}`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error("Blog upsert error:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
