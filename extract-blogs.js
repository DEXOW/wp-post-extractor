import fs from "fs";
import dotenv from "dotenv";

// CONFIG
dotenv.config();

const SITE_URL = process.env.SITE_URL;
const POSTS_API = `${SITE_URL}${process.env.POSTS_API}`;
const CATEGORIES_API = `${SITE_URL}${process.env.CATEGORIES_API}`;
const PER_PAGE = parseInt(process.env.PER_PAGE, 10);
const CSV_FILE = process.env.CSV_FILE;

// ---------- HELPERS ----------

// Escape CSV values safely
function csvValue(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

// Fetch paginated WP data
async function fetchAll(url) {
  let page = 1;
  let results = [];

  while (true) {
    const res = await fetch(`${url}?per_page=${PER_PAGE}&page=${page}`);
    if (!res.ok) break;

    const data = await res.json();
    if (!data.length) break;

    results.push(...data);
    page++;
  }

  return results;
}

// Extract meta keywords
function extractMetaKeywords(html) {
  const match = html.match(
    /<meta\s+name=["']keywords["']\s+content=["']([^"']*)["']/i
  );
  return match ? match[1] : "";
}

// Extract Article schema
function extractArticleSchema(html) {
  const scripts = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi
  );

  if (!scripts) return null;

  for (const script of scripts) {
    try {
      const json = JSON.parse(
        script.replace(/<script[^>]*>|<\/script>/gi, "")
      );

      const schemas = Array.isArray(json) ? json : [json];

      for (const schema of schemas) {
        if (
          schema["@type"] === "Article" ||
          schema["@type"] === "BlogPosting"
        ) {
          return schema;
        }
      }
    } catch {
      continue;
    }
  }

  return null;
}

// ---------- MAIN ----------

(async () => {
  console.log("Preparing CSV stream...");

  const csvExists = fs.existsSync(CSV_FILE);
  const csvStream = fs.createWriteStream(CSV_FILE, { flags: "a" });

  // Write header only once
  if (!csvExists) {
    csvStream.write(
      "publication_date,modified_date,url,blog_name,category,keywords\n"
    );
  }

  console.log("Fetching categories...");
  const categories = await fetchAll(CATEGORIES_API);

  const categoryMap = {};
  categories.forEach(cat => {
    categoryMap[cat.id] = cat.name;
  });

  console.log("Fetching posts...");
  const posts = await fetchAll(POSTS_API);

  for (const post of posts) {
    try {
      console.log(`Processing: ${post.link}`);

      const res = await fetch(post.link);
      const html = await res.text();

      const schema = extractArticleSchema(html);
      if (!schema) {
        console.warn(`⚠️ No Article schema found: ${post.link}`);
        continue;
      }

      const keywords = extractMetaKeywords(html);

      const categoryNames = (post.categories || [])
        .map(id => categoryMap[id])
        .filter(Boolean)
        .join(", ");

      const row = [
        csvValue(schema.datePublished || ""),
        csvValue(schema.dateModified || ""),
        csvValue(schema.url || post.link),
        csvValue(schema.headline || post.title.rendered),
        csvValue(categoryNames),
        csvValue(keywords)
      ].join(",") + "\n";

      // WRITE IMMEDIATELY (critical part)
      csvStream.write(row);

    } catch (err) {
      console.error(`❌ Error processing ${post.link}`, err.message);
      // continue safely
    }
  }

  csvStream.end();
  console.log("✅ CSV streaming complete");

})();
