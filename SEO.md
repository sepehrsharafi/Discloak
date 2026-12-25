# Getting found: the game plan

What makes Discloak show up in Google, in AI answers, and as a good-looking link in a chat.

## Built in

**Reading the site**
- [x] Every public page arrives as finished HTML, so nothing depends on JavaScript to be read
- [x] `/sitemap.xml` leads to one sitemap per city, with the day each project last changed
- [x] `/robots.txt` lets every crawler in, also those of ChatGPT, Claude, Perplexity and Gemini
- [x] The start screen links to `/cities`, which links to every city, neighborhood and project
- [x] The map asks not to be indexed, because it has endless addresses. Links to it still show a preview
- [x] Pages that do not exist answer 404

**Every page says what it is**
- [x] Its own title and description, with the address and the city in it
- [x] One canonical address
- [x] Structured data: the organization, the website, breadcrumbs, places with coordinates, lists, a dataset per city, and the questions on `/about`

**Sharing**
- [x] Its own share image for every city, neighborhood, project and map link
- [x] Icons for browser tabs, Google results, iPhone and Android

**AI search**
- [x] `/llms.txt` sums up the site for language models
- [x] `/about` answers the usual questions in plain sentences, which is what gets quoted
- [x] Every page starts with a question and its answer, and names its source and date
- [x] IndexNow tells Bing about changed pages after each sync. ChatGPT and Copilot search use Bing too

## Only you can do this

1. **Set the web address.** `NEXT_PUBLIC_SITE_URL=https://your-domain` where the site is hosted, then build again. Without it, every link in the sitemap and every share image points to `localhost`.
2. **Google Search Console** (https://search.google.com/search-console): add the domain. Put the code into `GOOGLE_SITE_VERIFICATION`, or use the DNS record. Then submit `/sitemap.xml`.
3. **Bing Webmaster Tools** (https://www.bing.com/webmasters): import from Search Console, or use `BING_SITE_VERIFICATION`.
4. **Turn on IndexNow.** On GitHub, under Settings, Secrets and variables, Actions, Variables: add `SITE_URL` with the same address.
5. **Send `www` and the bare domain to one of the two**, with a permanent redirect at the host.
6. **Add a way to contact you** to `/legal` and `/privacy`, which `/about` links to. An email address is enough to start. Many countries require it, and Google and AI search trust a site more when they can see who runs it.

## After the launch

- **Week 1:** ask for indexing of `/`, `/cities`, `/about` and the 5 biggest cities in Search Console. Share a link in WhatsApp, LinkedIn and X once, to see the previews.
- **Weeks 2 to 6:** look at "Crawled, currently not indexed". There are about 80,000 pages, and a new domain earns trust slowly. If small buildings pile up there, keep those with 1 or 2 homes out of the sitemap.
- **Links from others matter most now.** Local news, neighborhood groups, city subreddits, and the open data portals themselves, which often list what was built with their data.
- **Every month:** see which questions bring people in, and answer those better.
