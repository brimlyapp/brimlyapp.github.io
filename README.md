BRIMLY
Food, hydration and lifting, all in one calm place.
Brimly 2.0 · current build: 2026.12.24-96   |   food-search function: 2026.12.22-34   |   setup version: 21

==============================================================================
CONTENTS
  1. What Brimly is
  2. How it is built (and why)
  3. Files in this repository
  4. Supabase setup (database, function, secrets)
  5. Feature by feature: what was built and why it works that way
  6. Security rules
  7. How to update the live app
  8. Troubleshooting
  9. Ideas not built yet
==============================================================================


1. WHAT BRIMLY IS
------------------------------------------------------------------------------
A personal tracker for food, calories, macros, vitamins and minerals, water,
body weight and weight training. It works on iPhone (added to the Home
Screen), on any computer browser, and syncs between devices. Family and
friends can be invited, each with their own private account.

Address: https://brimlyapp.github.io (older address: nemr35.github.io/macro-tracker)


2. HOW IT IS BUILT (AND WHY)
------------------------------------------------------------------------------
Web app (PWA), not an App Store app
  Why: works on iPhone and PC from one codebase, needs no Apple developer
  account, no app review, and updates the moment a file is uploaded.
  "Add to Home Screen" in Safari makes it open full screen like an app.

One file, no build step (index.html)
  Why: you can update the app by uploading a single file to GitHub. No
  tools to install, nothing to compile, nothing that can break between
  your PC and the live site.

GitHub Pages for hosting
  Why: free, reliable, HTTPS included, and publishing is just uploading.

Supabase for sign-in, database and server code
  Why: free tier is generous, it gives real accounts with passwords, a
  Postgres database, and "row level security" so each person can only
  ever read their own rows. That rule lives in the database itself, so a
  bug in the app can't leak one person's data to another.

One server function: food-search (Supabase Edge Function)
  Why: the USDA, Anthropic (AI) and FatSecret keys must never be in the
  web page, where anyone could copy them. The function holds the keys and
  the app asks the function. It also does the heavy lifting: searching
  several databases, ranking, tidying names, AI estimates, invites.

A second, small function: reminders (Supabase Edge Function)
  Sends supplement reminders to phones. The database calls it every five
  minutes. It can see which meal was logged and when, and what's checked off,
  never what you ate or how much.

Food data sources
  - USDA FoodData Central: plain foods (tomato, chicken breast) with
    household portions and vitamins/minerals. Free.
  - Open Food Facts: store brands and barcodes (Good & Gather, Nurri,
    Sola). Free, community-run. Asked only when USDA's branded results
    are thin, to keep search fast.
  - FatSecret (waiting on API approval): restaurants and brands. Free plan
    requires showing "Powered by fatsecret", which the app does.
  - Anthropic AI (model claude-haiku-5-5): estimates restaurant or
    homemade meals and splits spoken sentences into foods. Haiku was
    chosen because it is fast and costs fractions of a cent per estimate.

Offline first
  Why: gyms and stores often have no signal. Every change is saved on the
  device first, queued, and sent when the connection comes back. The app
  also keeps a copy of your data so it opens with no signal at all.


3. FILES IN THIS REPOSITORY
------------------------------------------------------------------------------
index.html            The whole app: layout, styles and code.
config.js             Your Supabase address and public (anon) key.
                      Safe to publish (row level security protects data),
                      but NEVER replace it with the placeholder version.
sw.js                 Service worker: lets the app open offline and fetch
                      updates first when online.
manifest.webmanifest  Name, icon and colors for "Add to Home Screen".
icon.svg, icon-*.png, favicon-32.png   App icons.
README.txt            This file.
VERSION-HISTORY.txt   What changed in every revision.

Kept in the project zip, NOT on GitHub Pages (they run in Supabase):
food-search.ts        Code for the main Supabase Edge Function.
reminders.ts          Code for the reminders function.
supp-barcode.ts       Code for supplement barcode lookups.
setup.sql ... setup8.sql   Database setup scripts, run once each, in order.


4. SUPABASE SETUP
------------------------------------------------------------------------------
Database scripts (SQL Editor > paste > Run). All are safe to run twice and
never delete anything.
  setup.sql    entries (food log), weights, profiles (targets), foods,
               recipes, with row level security.
  setup2.sql   extra columns used by search, portions and favorites.
  setup3.sql   six meals (AM Snack, Breakfast, Lunch, PM Snack, Dinner,
               Late Night Snack) and which ones you show.
  setup4.sql   favorites.
  setup5.sql   vitamins and minerals on foods and entries, plus the
               male/female Daily Value choice.
  setup6.sql   days (water and note per day), saved meals, water goal.
  setup7.sql   lifting: plan, workouts (sessions) and every set.
  setup8.sql   invites: members (owner/member, AI limit), invite codes,
               AI usage per day. Also grants the server access and
               reloads the API schema.
  setup9.sql   recipes remember their serving size and the recipe text
               used for the AI calculation.
  setup10.sql  your food library: a table of USDA plain foods (per 100 g,
               with every vitamin and mineral), a fast name search, and
               import progress. Then Menu > Check connections > Build
               food library fills it (a few minutes, resumable).

Edge Function: food-search
  Paste food-search.ts in Supabase > Edge Functions > food-search > Code,
  then Deploy.

Secrets (Edge Functions > Secrets). Names must match exactly:
  USDA_API_KEY        USDA FoodData Central key
  ANTHROPIC_API_KEY   AI estimates and meal sentences
  FATSECRET_KEY       FatSecret OAuth 1.0 Consumer Key   (when approved)
  FATSECRET_SECRET    FatSecret OAuth 1.0 Consumer Secret (when approved)
  The project's own admin key is provided to the function automatically
  by Supabase; you never copy it anywhere.

Authentication settings
  Sign-ups are OFF. New people join only through an invite link.
  Custom email (SMTP, for example Resend) is not set up yet; until it is,
  reset forgotten passwords in Authentication > Users.

Check it all: Menu > Check connections shows the app version, the
function version, and a yes/no for every key and for invites.


5. FEATURE BY FEATURE: WHAT WAS BUILT AND WHY
------------------------------------------------------------------------------
Sign-in page
  Email and password. On desktop it becomes a two-column page (welcome on
  the left, form on the right) instead of stretching the phone layout.
  The version number shows at the bottom so you always know which build
  loaded.

Food search
  - Starts after a few letters, shows 5 results plus "Show N more" to keep
    the list tidy.
  - Results show per-serving numbers ("1 medium", "1 bagel"), not per gram,
    because people log items, not grams.
  - Ranking rewards results containing every word you typed, so "Sola
    bread" finds Sola before generic breads. ALL-CAPS store names are
    tidied; glued words ("SlicedGood & Gather") are split, but names like
    "McDonald's" are left alone.
  - Plain foods offer real portions (small/medium/large, cup, slice) from
    USDA, so "2 medium tomatoes" just works.
  - If USDA rejects a search (error 400), the function retries with plain
    words and still returns other sources instead of failing.
  - End of every result list: "Estimate with AI", "Add from label", and
    the FatSecret credit when its results are shown.
  - Typing "Estimate:", "Est:" or "e:" before a dish skips the databases
    and asks the AI straight away (fast path for restaurant meals).
  - A sentence like "2 eggs and a Sola bagel for breakfast" offers "Log
    each food", which the AI splits into items for you to review.

Barcode scanning
  Camera scanner with a manual number box and a photo fallback. Messages
  appear right next to the camera, and the camera light turns off when
  scanning stops. Unknown barcodes can be saved as your own food.

Voice
  Microphone button turns red and pulses while listening, so you know
  it's hearing you.

Today screen
  - Six meals, each can be shown or hidden with chips. Meal cards collapse
    so the log stays neat. Each item has a quick red delete.
  - Copy from yesterday is a small icon, not a big button.
  - Summary: calories, macro bars, and on desktop a calorie ring.
  - Water card with +8/+16/+24 oz and a goal you can change right there.
  - Vitamins and minerals card (14 nutrients and 4 "keep under" limits),
    counted only from foods that actually have that data, so missing data
    never shows as 0%.
  - Note for the day.
  - Food shortcuts and workouts live on their own pages: your usuals (the 5
    you log or star most) in My Foods, workouts in Activity.

Desktop layout
  Turns on automatically at 1024 px wide or wider, or can be forced in
  Appearance. Sidebar navigation; Today in two columns (search and meals
  on the left, summary staying in place on the right). Keyboard: / to
  search, arrow keys to change day, N for quick add.
  On phones, zooming is locked and inputs use 16 px text so iOS doesn't
  zoom in when you tap a field.

Insights (renamed from Progress)
  Week in review, on-track days (green/yellow/red), calorie and macro
  history, vitamins and minerals over time, smart calorie target (compares
  what you ate with how your weight actually moved), Training (filled in
  automatically from finished workouts: sets, pounds moved, change since
  last time, and strength trend per exercise), body weight trend, streak.

Activity (gym and outdoors)
  - Setup, one question per screen: how you like to move, goal, split, pick
    exercises for each workout, then sets, rest and weight. 132 exercises,
    searchable by name, muscle or equipment, with an "At Planet Fitness"
    filter (compiled from published lists; clubs differ). Your own can be
    added. Any exercise can show kg instead of lb.
  - "How many days a week?" lays out the schedule. It begins the day of the
    first workout, so nobody starts out behind. Workouts take turns.
  - Any day can be postponed (later days shift until a rest day), skipped or
    changed, with undo. Any workout, or a free workout, can start unplanned.
  - Brimlet offers to adjust the schedule after a missed or different workout,
    a week away, or two weeks at another pace.
  - Gym mode: tap ✓ to log a set, rest timer with a chime (it can play with
    the silent switch on), screen stays awake. A workout can be started over
    or discarded; one left open overnight asks what to do with it.
  - Cardio and outdoor activities: calories estimated from activity, effort
    and your last weigh-in.

My foods and recipes
  - Foods: everything you scan and log is saved here, and your edited version
    is used next time. A scan started from My Foods saves without logging.
    You can also add by hand or from a photo of the label.
  - Meals: group things you eat together and log them in one tap.
  - Ideas: a read-only recipe library (table recipe_ideas). Nutrition is added
    up from the USDA food library. To add a recipe, edit section 18 of
    brimly-setup.sql and run it again; no app update is needed.
  - Recipes: search ingredients, add them by hand, or "Calculate with AI":
    paste the recipe as you'd write it and AI fills in every ingredient's
    nutrition, the number of servings and the serving size. Why AI here:
    looking up 8 ingredients one by one is the slowest part of tracking
    home cooking; AI gets it close in seconds and you can still adjust.
    Logging a recipe logs one serving.

Menu
  Targets and goals, Weight check, Appearance, Check connections, Backup and export (JSON and
  CSV, plus restore), Clear logged data (1, 3, 7, 14, 30, 365 days or all
  time, counted first, two taps plus a confirmation), Invite family and
  friends, Sign out (warns if offline changes haven't synced).

Invite family and friends (owner only)
  - Create a one-time link, share it by text. It works once and expires in
    7 days. The person picks an email and password and gets their own
    private account. Chosen over email invites because it needs no email
    service; email can be added later without changing any accounts.
  - People list: daily AI limit per person (AI uses your Anthropic
    credits), Remove access (blocks sign-in, keeps their data) and Restore.
  - The function checks every request: only the owner can create links or
    manage people; a link is "claimed" before the account is made, so it
    can never be used twice.
  - Honest note on the page: the Supabase project owner can see all data in
    the dashboard.

Database setup (one file)
  All database changes live in brimly-setup.sql, in numbered sections. Paste
  the whole file into Supabase > SQL Editor (saved there as "Brimly setup")
  and Run. It only adds what's missing, never deletes data, and never changes
  who the owner is after the first run. New features add a section at the end;
  re-run the whole file. The old setupN.sql files are kept in old-setup-files.

Onboarding (why it works this way)
  New accounts (no targets and nothing logged) answer one question per screen.
  The first question ("new to this" or "tracked before") decides whether each
  screen explains itself. Answers feed the same calculator used in Targets, set
  vitamin targets by sex and show the chosen meals. It's 9 screens, or 10 with
  supplements (bedtime is asked there). Activity has its own setup, the first
  time it's opened. Brimly is for adults, 18 and over; age isn't verified. A weight typed here is only used for the estimate; the
  weight log holds real weigh-ins only. Nothing in it is Pro-only. A 20-second
  tour follows, and Menu > Show me around replays it.

Supplements
  Each supplement has a form (pill, gummy, powder, liquid), an amount per pill
  or scoop, and how many at each time: Morning, Noon, Dinner, Before Bed. Those
  times belong to meals (Breakfast or AM Snack, Lunch, Dinner, Late Night
  Snack). Reminders go out about 15 minutes after that meal's last item is
  logged, or at a set latest time if it isn't logged; bedtime covers anything
  still unchecked. "Later" brings a reminder back in an hour, or at bedtime if
  that comes first. An Evening item counts from 5 PM. A powder in water adds to fluids when checked; in milk or
  juice it logs the drink too; both are undone when unchecked. Barcodes are
  looked up in the NIH Dietary Supplement Label Database (public domain, no
  key), with a typed name or a label photo as the fallback.

Daily review
  Offered, never required, once a day is 90% logged (80% for past days). Fixed
  rules score it, so the same day always gets the same result: Excellent, Good,
  Fair, Getting there or Tough day. The tone is encouragement, not judgement:
  protein, fiber and hydration count as on target from 90%, and calories from
  90% to 105%. (While logging, goals are celebrated at 100%.)
  With a weight-loss goal, calories count from 85% (not below 1,500 for men, 1,200 otherwise).
  Excellent and Good days get a short celebration.

Food library (why it exists)
  USDA's live search matches exact words, is limited to 1,000 calls an
  hour, and sometimes returns foods with missing nutrients, so totals
  like potassium came out wrong or stayed at zero. Brimly now keeps its
  own copy of USDA's plain foods (Foundation, SR Legacy and Survey, about
  13,000) in your Supabase. Search reads it first (instant, singular and
  plural both match, every nutrient present); household sizes such as
  "1 medium" are looked up once and saved back. Filling missing nutrients
  for logged items also reads the library first, and AI is only the
  fallback for mixed dishes. Brands still come live from USDA Branded,
  Open Food Facts and FatSecret. Size: roughly 15 to 25 MB of the 500 MB
  free database.

Micronutrients, fiber and macro breakdowns
  Micronutrients (renamed from Vitamins and minerals) show how many items
  each total comes from, and tapping a row lists the sources. Missing
  values fill in automatically (no button); if that can't happen, the card
  says why instead of "Filling in…" forever. A Fiber card splits soluble,
  insoluble and resistant starch. Tapping Protein, Carbs or Fat opens a
  breakdown (complete vs incomplete protein, simple vs complex carbs and
  glycemic load, fat types) with tips for the day.

Daily tip
  One tip a day from 180, simple first, then medium, then complex, in a
  random order per person with no topic twice in a row. Can be hidden for
  the day or turned off in Menu.

Themes
  Light: Snowy or Beach. Dark: Midnight. Sun/moon button next to "Today"
  switches modes; Appearance also offers "Match my phone". Each theme has
  a quiet animated scene (snow and a sled, waves and a sun, aurora and
  stars) that can be turned off, and turns off by itself if your phone is
  set to reduce motion. Glass cards, crisp type, gradient bars, gentle
  motion. Seasonal rotation, Sea Glass, Christmas and Halloween were tried
  and removed at your request (too playful or not your style).

Updates
  The app checks for a newer version and shows "A newer version of Brimly
  is ready. Tap to update." The page and config always load fresh when
  online; libraries and icons come from the saved copy.


6. SECURITY RULES
------------------------------------------------------------------------------
- Keys for USDA, Anthropic and FatSecret live only in Supabase secrets.
  Never paste them into index.html, GitHub, chat or screenshots.
- Never share the Supabase service_role / secret key. The app never needs
  it; the function gets it from Supabase automatically.
- config.js holds only the public anon key; row level security makes that
  safe.
- If a key is ever exposed, delete it at the provider and make a new one.
- Turn on custom email (SMTP) before inviting many people, so password
  resets work.
- Free Supabase projects pause after 7 days with no activity.


7. HOW TO UPDATE THE LIVE APP
------------------------------------------------------------------------------
1. Upload the new index.html to the repository root (Add file > Upload
   files > Commit). Uploading a file with the same name replaces it.
2. Do NOT upload or change config.js.
3. Wait a minute or two for GitHub Pages to publish (Actions tab shows
   progress).
4. Open the app, tap the update bar if it appears, and check the version
   number at the bottom of Today or Menu.
5. If the release notes say so: run brimly-setup.sql again, and/or deploy
   the function they name.


8. TROUBLESHOOTING
------------------------------------------------------------------------------
Old version still showing   Check the version label; confirm index.html in
                            the repo contains the new version string; check
                            the Actions tab; reload or tap the update bar.
"Couldn't reach" / search   Menu > Check connections tells you which part
fails                       is missing (function, key, or setup script).
"Database needs an update"  Run the setup SQL files you haven't run yet.
Invites say one-time setup  Run setup8.sql again, redeploy food-search; the
                            screen shows the exact database message.
AI says daily limit         Members have a per-day AI limit set by the
                            owner; resets at midnight Central time.
"Couldn't fill nutrients"   The card names the reason. Usually the
                            deployed food-search is older than the app:
                            paste the latest food-search.ts and deploy.
Food library says setup     Run setup10.sql, deploy the latest function,
                            then Build food library again (it continues
                            where it stopped). "Hourly limit" means USDA's
                            1,000 calls an hour; wait and tap Continue.


9. IDEAS NOT BUILT YET
------------------------------------------------------------------------------
- Sharing between members: family kitchen (shared foods, recipes, saved
  meals), copying a lifting plan, workout buddy streaks.
- Lifting stage 2: progression suggestions (when to add weight), sets per
  muscle per week, training-day food targets.
- Meal timing, copy a whole day, search memory, protein per meal, weekly
  backup reminder, Home Screen shortcuts.
- Custom email (SMTP) for password resets and email invites.
- FatSecret keys once approved.
