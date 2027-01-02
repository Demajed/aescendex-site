# Aescendex Discord leveling bot

Members earn XP in Discord, and it's the same XP and level as the aescendexco.com dashboard.

## How members earn XP

| Activity | XP | Limit |
|---|---|---|
| Chatting (messages of 4+ characters, one every 10 seconds counts) | 5 for every 200 messages | none |
| Voice chat with at least one other person (not deafened) | 1 per 10 minutes | 6 a day |
| `/daily` check-in | 2, plus 1 per streak day (up to +3) | once a day |
| Posting a win with a screenshot in #share-wins | 10 | once a day |
| `/award` from an admin | 1 to 500 | none |

On the website: check-in 3 XP, daily tasks 2 to 6 XP each. An active student earns about 20 XP a day, so Setter (500) takes about 3 to 4 weeks.

Website check-ins and Discord `/daily` both count toward the same streak.
Levels: 🌱 Beginner (0), ⚡ Initiate (100), 📞 Dialer (250), 🎯 Setter (500), 🗣️ Conversationalist (900), 💰 Closer (1400), ♟️ Strategist (2000), 🛡️ Mentor (2800), 💎 Expert (3800), 👑 Prestige (5000), 🔱 Aescend (7500).
On level-up the bot posts in the level-up channel and gives the member a role with the level's name. It creates those roles if they don't exist.

## Commands

`/rank`, `/leaderboard`, `/daily`, `/link CODE` (code comes from the dashboard's Connect Discord button), `/award` (admins only).

## Setup

Already done: the **Aescendex** app (ID 1582682141286989876) is created with your logo, both intents are on, and it's in the Aescendex Co. server.


1. **Discord app.** At discord.com/developers/applications: New Application → "Aescendex". In **Bot**, turn on **Server Members Intent** and **Message Content Intent**, then **Reset Token** and copy it (keep it secret).
2. **Invite it.** In **OAuth2 → URL Generator**, tick `bot` and `applications.commands`, then permissions: View Channels, Send Messages, Embed Links, Read Message History, Manage Roles. Open the link and pick the Aescendex server. In Server Settings → Roles, drag the bot's role above the level roles.
3. **IDs.** In Discord, Settings → Advanced → Developer Mode on. Right-click the server → Copy Server ID. Right-click the level-up channel and the wins channel → Copy Channel ID.
4. **Supabase key.** Supabase → Project Settings → API Keys → copy the **secret** key. Only ever paste it into the host below.
5. **Host it** (it has to run all the time). Railway: New Project → Deploy from GitHub → `aescendex-site` → Settings → Root Directory `discord-bot`. Add these Variables:

```
DISCORD_TOKEN=...
GUILD_ID=1476095624024690721
SUPABASE_URL=https://ifzntpcbubwajolloord.supabase.co
SUPABASE_SERVICE_KEY=...
LEVELUP_CHANNEL_ID=1571740508995325952   (#system-data, the default)
WINS_CHANNEL_ID=1546227370615251066   (#🍾・share-wins, the default)
GEMINI_API_KEY=...   (optional: turns on Call Reviews and reading revenue from win screenshots; use a key from a billed project)
GEMINI_MODEL=gemini-3.8-flash   (optional, the default)
```

The logs should say "Aescendex bot online" and "Slash commands ready".

## Files

- `index.js`: connects to Discord, commands, level-ups
- `xp.js`: XP rules (tested by `node test.js`)
- `call-reviews.js`: reviews calls students send in (tested by `node test-call-reviews.js`). Run `call-reviews.sql` once in Supabase first. Without `GEMINI_API_KEY` the page says it isn't open yet.
- `revenue.js`: reads the revenue in win screenshots for the owner dashboard (tested by `node test-revenue.js`). Run `revenue.sql` once in Supabase first, after `call-reviews.sql`. Clear cases are added by themselves; anything doubtful waits for the owner.
- `db.js`: Supabase calls
- `schema.sql`: database tables and functions (already applied)
