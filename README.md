# ROB RUN • NA and EU Server Tracker

A GitHub Pages site for finding recently opened ROB RUN states in North America (US-0) and Europe (EU-0). The newest states appear first. An orange age filter limits the list to openings in the past 1, 6 or 24 hours. A green NEW badge means a server opened within six hours.

## Update an existing tracker

Replace the old files with the extracted contents, including the workflow, tools, tests and dist. Commit to main, then wait for the Pages deployment to finish. Keep your current repository name and URL. Check that the All regions, NA and EU buttons appear at the top. If you still see the previous design, hard-refresh the page. Existing stars for US servers remain valid until the corresponding wipe.

## Publish on GitHub

1. Extract the ZIP. Create a new **public** repository on GitHub with **main** as its default branch. A repository named `robrun-na` works well.
2. Commit the extracted contents to the repository root. Include **.github/workflows/pages.yml**, **dist**, **tools**, and **tests**. Uploading only the ZIP or the contents of dist will leave the automatic updater out. The GitHub website may omit hidden folders. If that happens, use **Add file → Create new file**, enter `.github/workflows/pages.yml` as the filename, paste the supplied workflow and commit. GitHub Desktop or Git will include the folder automatically.
3. In **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**. Make sure Actions are enabled. No API key or custom secrets are needed.
4. Open **Actions → Refresh ROB RUN servers and deploy → Run workflow**. Choose **main**. The first push can fail if Pages was still disabled. A successful run publishes your site and shows its URL in the deployment step. The usual address is `https://YOUR-USERNAME.github.io/robrun-na/`.
5. Check the update time above the list. To force a new data collection, use **Run workflow** again. Allow about ten minutes between runs to respect the data provider's refresh interval.

For an empty repository, you can use Git from the extracted directory instead of uploading files through the browser. Replace YOUR-USERNAME before running the commands.

```sh
git init -b main
git add .
git commit -m "Add ROB RUN NA and EU server tracker"
git remote add origin https://github.com/YOUR-USERNAME/robrun-na.git
git push -u origin main
```

## Find a fresh server

- Choose **All regions** (default), **NA** (East US) or **EU** (Europe) at the top. Each count includes all active servers in that region. The three statistics below the title update when you change regions.
- Type a number such as **2422**, a full game ID such as **EU-0 2422**, an alias such as **NA 6550** or a state name. A numeric search covers both regions in All regions. An exact ID hidden by a filter offers a one-click option to open the correct result. Numbers can be reassigned after a wipe.

- Select **1h** for the newest openings. If the list is empty, try **6h**, **24h** or **All ages**.
- Choose First-timers or Veterans to match the pool you can join.
- Select any state name to see opening and estimated wipe times in your time zone. The in-game timer is authoritative.
- Copy the server ID, then find its number in the game's State Selection screen for the correct region. Choose East US for US-0 and Europe for EU-0. Launch game opens Steam. It cannot select a particular state for you.
- Use the star to save a state in this browser. Saved entries match the ID and opening time, so the same number after a wipe will represent a new state.
- Press / to search. Click a column header to change the sort order. On mobile, use the sort menu.

## How current is the list?

The workflow checks the [MetaForge API](https://metaforge.app/api-access/rob-run) every ten minutes. It reads **every page** for First-timers and Veterans in both regions, checks totals, excludes future openings and servers at or beyond seven days, and publishes one static list with the site. A run uses no repository write token beyond GitHub's built-in Pages deployment permissions. There is no server to maintain.

**Auto-refresh** checks the published list every minute while the tab is visible. **Refresh** checks that list immediately. Both keep your search, filters and open server details. Neither triggers a separate request to MetaForge from your browser.

Select the API time above the list to see the update details.

- **API data as of** uses the oldest report time across the four lists. Each server shows its own report time when available.
- **List collected** tells you when the background updater finished fetching the data. **Last successful check** is when this browser last read the published list.
- The change counts compare the latest reading with the previous reading seen in this browser for the selected region. The panel also shows the next scheduled openings when available. They can change.
- Select a server name to keep its live age and estimated wipe countdown on screen. The panel shows new population levels and warns if that session disappears. A reused number with a different opening time is treated as a new session.

A community feed may lag behind the game. Population is a reported tier. Exact player counts are unavailable. Seven-day wipe times are estimates. Extra openings, maintenance, and early closures can affect availability. Use in-game State Selection to confirm.

If the primary source fails or a page is missing, the updater checks the [ROB RUN Wiki server dataset](https://robrunwiki.net/servers/). This backup updates about every half hour and may lack type or population details. The tracker keeps Wiki entries from NA and EU, removes expired entries, and calculates server ages and estimated wipes. When neither source is usable the job stops before deployment. The previous site remains online and displays a warning as its data ages.

GitHub can delay or skip scheduled runs, especially during high demand. Public repository schedules can be disabled after 60 days without repository activity. Re-enable the workflow in the Actions tab if necessary. Private repositories may require a paid plan or consume billable minutes.

## Run locally with API updates

Extract the ZIP and run the following from the project folder using Python 3.10 or newer. No packages or API key are required.

```sh
python Start-Tracker.py
```

On macOS or Linux, use `python3 Start-Tracker.py`. A browser opens on this computer only. If it does not open, use the address printed in the terminal. Keep the terminal open while using the tracker. Press Ctrl+C to stop.

The launcher requests a new list every ten minutes. If the included copy is ten minutes old or older, collection starts immediately. The first collection can take a few minutes. The page continues to show the last good data while the request runs. If you previously turned off Auto-refresh, switch it back on to see new readings automatically.

Opening `RobRun-Preview.html` or double-clicking `dist/index.html` displays a frozen offline snapshot. Use the launcher or the deployed GitHub Pages URL for updates.

## Test the tracker

Run the tests with Python and Node.js 20 or later. They use fixtures and do not hit the data providers.

```sh
python3 -m unittest discover -s tests
node --test tests/*.test.cjs
node --check dist/app.js
```

## Credits and references

- Primary data and population tiers from [MetaForge](https://metaforge.app/rob-run/servers). Keep its visible [footer credit](https://metaforge.app/api-access).
- Backup state names, IDs and openings from [ROB RUN Wiki](https://robrunwiki.net/servers/). See its [update schedule and reuse notes](https://robrunwiki.net/about/).
- [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [schedule limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
- [ROB RUN on Steam](https://store.steampowered.com/app/4262460/ROB_RUN/) and [Kefir server eligibility](https://kefirgames.helpshift.com/hc/en/14-rob-run/faq/1396-which-server-should-you-choose-and-how-to-get-access/).
- Inter and Barlow Condensed are bundled with their SIL Open Font Licenses under dist/assets.

This unofficial fan project is independent of Kefir and Valve. The banner is original AI-generated artwork.
