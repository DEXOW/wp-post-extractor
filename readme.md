# WP Blog Extractor

Small Node script that pulls WordPress posts and categories, scrapes each post page for Article schema and meta keywords, and streams everything to a CSV file for downstream analysis.

## Prerequisites
- Node.js 18+ (built-in `fetch` is used)
- npm
- Network access to the target WordPress site

## Setup
1) Install dependencies:
```
npm install
```
2) Create a `.env` in the project root:
```
SITE_URL="https://example.com"
POSTS_API="/wp-json/wp/v2/posts"
CATEGORIES_API="/wp-json/wp/v2/categories"
PER_PAGE=100
CSV_FILE="blogs.csv"
```
3) Optional: clear or remove the target CSV if you want a fresh export; the script appends if the file exists.

## Run
```
node extract-blogs.js
```
The script will log progress and write rows as it goes. If it is interrupted, re-running will append more rows.

## What the script does
- Fetches all categories and posts via the WordPress REST APIs (paginated using `PER_PAGE`).
- Visits each post URL, looks for Article/BlogPosting JSON-LD, and falls back to the post link for `url` if missing.
- Extracts `<meta name="keywords">` content when present.
- Streams each row immediately to the CSV to avoid buffering large datasets.

## CSV columns
The file defined by `CSV_FILE` is written with this header:
```
publication_date,modified_date,url,blog_name,category,keywords
```
Values are quoted and escaped for CSV safety. `category` is a comma-separated list of category names. `keywords` comes from the page’s meta keywords tag (may be empty).

## Notes and limitations
- The target site must expose JSON-LD Article/BlogPosting schema; posts without it are skipped with a warning.
- Large sites: increase `PER_PAGE` cautiously to avoid rate limiting; the script stops when the API returns no data.
- The script appends to the CSV; deduplicate externally if you re-run often.
- If `fetch` calls fail (network/API), the script logs the error and continues with remaining posts.

## Files
- [extract-blogs.js](extract-blogs.js): main script.
- [.env](.env): local configuration (not checked in by default).
- [package.json](package.json): dependencies and metadata.

## License
ISC
