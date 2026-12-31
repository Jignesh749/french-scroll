# Croissanté 🥐

*Flaky French, one swipe at a time.*

A TikTok-style, swipe-up feed of French flashcards built from our A1 class notes.
Every card is one line of the notes: vocabulary, phrases, verb conjugations, grammar rules,
table rows and exercises.

**Open it:** see the GitHub Pages link in this repo's *About* box.

## How to use it
- **Swipe up** (or press ↓ / j) for the next card. **Tap** a card to reveal the English.
- **🔀 Shuffle all**: an endless random mix of every card from every class.
- **🆕 Latest class**: only the most recent class.
- **📚 Topic menu**: pick any topic from any class to revise it in order.
- **⭐ Practice packs** (top of the topic menu): 14 hand-written packs of quizzes, fill-in-the-blanks
  and example sentences on the grammar we've covered. Edit them in `data/practice.json`.
- **EN→FR**: show the English first and try to say the French before you tap.
- **Double-tap** a card to save it with a ❤️. Every card gets a picture, and every 20 cards
  you get a little celebration. 🔥 counts your daily streak.
- **🔊** reads the card aloud in French. **♡** saves it to *❤️ Saved* (on this device only).
  **↗** shares a link to that topic.

## How it updates
A GitHub Action (`.github/workflows/update.yml`) runs every night at 10 PM EST. It downloads
the class notes, rebuilds `data/feed.json` with `scripts/build_feed.py`, and redeploys the site.
You can also run it by hand from the **Actions** tab → *Nightly update* → *Run workflow*.

- The notes doc's ID is kept in the `NOTES_DOC_ID` repository secret, and the doc must stay
  shared as "Anyone with the link can view".

## Privacy
Only lesson content is published: vocabulary, conjugations, grammar rules, tables and textbook
example sentences. The parts of each class where students talk about their own lives contribute
short vocabulary pairs only. Any real names left in lesson examples are swapped for French names,
and lines with personal details are left out. Both lists live in repository secrets
(`NAME_MAP`, `DROP_PATTERNS`), never in the code.
