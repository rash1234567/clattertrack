# ClatterTrack

ClatterTrack is a typing game for Reddit. The train starts on the left. Each message you type moves it toward the right, and the balloons are obstacles in the way. Type a balloon before it reaches the train. It is built for players who want a short, repeatable game in the feed, and for the moderators of r/TrackPuzzleDaily who host it.

A signed-in player can play a free run or the daily challenge, save a score, keep a daily streak, and appear on the leaderboard under their Reddit username. Someone who is not signed in can still play, but that score is not saved.

The railway always runs left to right. The feed shows a small first screen. Play starts the game in that same post.

## How the game works

Each balloon is an obstacle carrying one message, and it falls toward the train the whole time it is in the air. Type that message exactly. Letters you have already typed turn bold, and the rest of the word stays in place. When the whole word is typed, the balloon pops and the train rolls one step to the right. Typing is what moves the train.

If you do not finish a balloon, it sinks toward the track and lands in front of the train. That costs one life and 40 points, and it breaks your combo. The train stays where your typing has driven it. After five missed balloons the run ends and the train stops.

Up to three balloons can be in the air at once. On level 1, the next one appears about two seconds after the one before it, even if you are still typing. If the sky is empty, the next balloon appears right away. Later levels send them a little sooner. The gap never drops below 1.1 seconds.

You can switch balloons in three ways:

- Tap a balloon, or tap its chip under the typing box.
- Press 1, 2, or 3.
- Press Tab or the arrow keys.

Escape pauses the game. The typing box is the place to enter letters. A level does not end on a timer. It ends after you successfully type that level’s messages. The card then lists what you typed and what you missed, and it waits until you choose to continue. Words from earlier levels stay on that list. Starting the next level sends the train back to the beginning of the track, and it rolls forward again as you clear words.

Allowed characters are letters, spaces, apostrophes, and hyphens.

## Free Run

Start run begins a free run. It keeps going through levels until you lose all five lives. A free run can set your best free score and your all-time leaderboard score when the new score is higher. It does not change your daily streak.

Only a finished free run is saved. Leaving in the middle of a level does not record a score.

## Daily Challenge

Daily challenge is the same game with one shared goal. Every player gets the same words for that UTC date. The goal is 18 cleared messages. The challenge changes at 00:00 UTC. Reopening the post earlier does not roll a new set of words.

Clearing all 18 messages wins the daily and can raise your daily leaderboard score. Finishing a run, won or lost, raises your streak once on that UTC date. Playing again the same UTC date does not raise the streak a second time. If you lose before 18 messages, the run can still save a higher score, and it does not count as a finished daily.

## Levels, lives, scoring, and difficulty

You start with five lives, shown as hearts.

Level 1 ends after 8 typed messages. Every later level asks for 2 more messages than the one before it. Level 2 needs 10, level 3 needs 12, and so on. There is no final level and no maximum. The train still has to cross the same track, so those extra messages make each step shorter. After a cleared message, level 1 glides for 0.42 seconds. Each later level adds 0.07 seconds, up to 1.05 seconds. After the required words, you see what you typed, how many you missed, and a button to continue. Confetti plays on that screen. The next level does not start until you press continue. The train begins that level on the left again.

A cleared word scores its letters, plus extra points for clearing it while it is still far from the train, clearing it quickly, keeping a combo, and playing on a higher level. Finishing a level adds 100 points plus 40 points times the level number. A miss removes 40 points and resets the combo. The score cannot go below zero.

The game also shows accuracy and words per minute. Words per minute counts correct characters, with five characters treated as one word.

Level 1 keeps a single balloon on screen. From level 2, a second balloon can be up at the same time, and from level 3 there can be three. Early levels use short words. From level 4, some balloons can carry a short phrase. Balloons fall faster and appear more often as the level number rises. A wrong letter does not erase the letters already typed.

## Streaks and leaderboards

The streak counts UTC days on which you finish a run, including Start run and the daily challenge. Finishing today and yesterday keeps the streak going. Finishing again on the same UTC day does not add another day. If you skip a UTC day, the next run you finish starts the streak at 1. Your best streak is kept. You have to be signed in. A run that ends without being saved does not count.

The leaderboard has two lists, and each shows the top 10 scores:

- Today, for the current UTC daily challenge.
- All time, across saved runs.

A new score replaces yours only when it is higher than the score already stored. A score of zero is not listed. Names on the board are Reddit usernames from signed-in players. Empty boards stay empty until someone finishes a saved run.

## Sound and accessibility

Sound plays for typing, a cleared word, a missed balloon, a new level, a daily win, and a lost run. Sound off remembers your choice on that device only. It is not sent to Reddit.

The first screen and the game name the actions for a screen reader. Balloon buttons and the message chips say which message is active. Lives are announced as a count. Pause, resume, and mute have labels. Level clear, pause, and the end of a run use dialogs. A short live message announces a cleared level, a daily win, or a loss. The layout stays horizontal.

## Playing on Reddit

1. Open a ClatterTrack post, normally in r/TrackPuzzleDaily.
2. The post shows the train, the name of the game, a short description, and Play.
3. Press Play to start the game in the post.
4. Choose Start run, Daily challenge, or Leaderboard.
5. Type the balloons. Finish the run to save a score.

You need to be signed in to Reddit for a score, username, or streak to be stored. If you are not signed in, you can still play, and the game will say that the score was not saved.

## Moderators of r/TrackPuzzleDaily

ClatterTrack is configured for r/TrackPuzzleDaily. A moderator of that community installs the app, then players use the posts it creates.

- When the app is installed, it creates a ClatterTrack post in the community where it was installed.
- Moderators also have a subreddit menu action named Create ClatterTrack post. That adds another interactive post.
- The post title is ClatterTrack. If the custom view cannot load, readers see the same short description as plain text.

Installing a published version is done from the Devvit app page onto a community you moderate. A private upload, before review, can be installed only by the app owner and only on a test community with fewer than 200 subscribers. r/TrackPuzzleDaily is the community named in this app’s playtest configuration.

This repository does not publish or install the app by itself. A moderator still has to install an approved version, or the owner has to upload a private test version, before a live post exists.

## Scores, usernames, and privacy

ClatterTrack does not ask for a password, email address, or location. It uses the Reddit account that is already signed in.

When a signed-in player finishes a run, the app stores these details in Reddit Redis for this app:

- The player’s Reddit user id and username.
- The score, if it is higher than the score already saved.
- The current streak, best streak, and the UTC date of the last finished daily.
- The best free-run score and the best daily score.

Redis holds three kinds of records: one profile per player, one all-time leaderboard, and one leaderboard for each UTC date. A separate daily claim records that the streak for that UTC date was already counted, so the same day cannot count twice.

The server does not trust a score typed in by the browser. It replays the run and saves the result only when the replay ends in a loss or a daily win. The username shown on a leaderboard is the username from that player’s Reddit session.

Other players who open the leaderboard can see usernames and scores for the top 10 on today’s board and the all-time board. They do not see user ids in the game. The mute setting stays in the browser’s local storage under the key `clattertrack-muted` and is not uploaded.

## Developer setup

These steps are for the person maintaining the app. Players and moderators do not need them to play a post that is already installed.

The app name is `clattertrack-game`. It needs Node.js 24 or newer. From this project folder:

- `npm run login` signs the Devvit CLI in through Reddit.
- `npm run test:unit`, `npm run test:types`, `npm run lint`, and `npm run build` check and build the app.
- `npm run dev` starts a playtest on r/TrackPuzzleDaily.
- `npx devvit publish` uploads the app and submits it for Reddit review as an unlisted app. That is the right submission for a game hosted by one community.
- `npx devvit publish --public` asks for a listing in the public App Directory, where other communities could install it. This game is aimed at r/TrackPuzzleDaily, so the unlisted publish is the normal one.

`npm run launch` runs the checks, uploads a private version, and then publishes. Do not run it until you mean to submit.
