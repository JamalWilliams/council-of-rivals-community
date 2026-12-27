# The historical board

[Overview](../README.md) · [Local setup](setup.md) · [Library SQL](../seeds/classics.sql)

Try the three profiles with `npm run demo:classics` after `npm ci`. The in-memory demo asks whether a shop should offer Saturday pickup. It prints nine original readings and questions with source references. It uses no network or model and saves nothing.

Each profile interprets one work. The first part of each entry summarizes a passage. The closing question is our modern application. These are editorial interpretations, not quotations or claims about how a historical figure would vote. Project Gutenberg lists each linked text as public domain in the United States. Check local rules before redistributing source texts elsewhere. The library includes no source excerpts, translator notes or scans.

## A worked example

Imagine the shop has ten requests for weekend pickup and just one employee available on Saturdays.

- **Marcus Aurelius** brings the employee into the calculation. Ask whether the schedule would shift an unreasonable burden onto one person.
- **Sun Tzu** asks how many completed pickups would justify the extra shift and when the trial should end.
- **Niccolò Machiavelli** asks whether that employee could report a failed trial without disappointing the manager who proposed it.

A possible decision is to offer one reservation-only Saturday if staffing is voluntary and prepaid orders cover the shift. Ask the employee to review the result privately before repeating it. This example is fictional.

## Reading guide

### Marcus Aurelius

[Meditations, translated by Meric Casaubon](https://www.gutenberg.org/files/2680/2680-h/2680-h.htm) · [Edition record 2680](https://www.gutenberg.org/ebooks/2680)

Use the book and section numerals printed in this edition. Other translations divide the entries differently.

| Entry | Passage | Focus |
| --- | --- | --- |
| Look past applause | VI.XV | Public approval and the purpose of human activity |
| Count the shared cost | VI.XLIX | The bee and its dependence on the hive |
| Check the promise and the act | XII.XIII | Conduct and truthful speech |

### Sun Tzu

[The Art of War, translated by Lionel Giles (1910)](https://www.gutenberg.org/files/132/132-h/132-h.htm) · [Edition record 132](https://www.gutenberg.org/ebooks/132)

The locators refer to the numbered text attributed to Sun Tzu. The business questions are analogies drawn from military strategy.

| Entry | Passage | Focus |
| --- | --- | --- |
| Compare before committing | I.26 | Calculations before a campaign |
| Price the delay | II.6 | The cumulative burden of a long war |
| Choose when to engage | III.17(1) | The first of five conditions for victory |

### Niccolò Machiavelli

[The Prince, translated by W. K. Marriott](https://www.gutenberg.org/files/1232/1232-h/1232-h.htm) · [Edition record 1232](https://www.gutenberg.org/ebooks/1232)

These chapters concern political rule. The questions adapt observations about incentives to a workplace. In particular, the candor exercise broadens the chapter's restricted circle of advisers.

| Entry | Chapter | Focus |
| --- | --- | --- |
| Map the resistance | VI | Opponents and uncertain allies of reform |
| Make candor worthwhile | XXIII | Choosing advisers and eliciting honest counsel |
| Prepare in calm conditions | XXV | Flood defenses as an analogy for preparation |

## Add the profiles to a local library

Complete the [local setup](setup.md) and confirm that the database address is your disposable local instance. Run from the repository root.

```sh
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f seeds/classics.sql
npm run board -- marcus-aurelius sun-tzu niccolo-machiavelli --brief
```

The SQL adds text-only principles in one statement. It skips an existing slug in full, preserving edits and any existing board settings. It does not repair incomplete profiles or update previous imports. Inspect collisions before changing any existing records. The separate `npm run seed` command is unnecessary and can incur embedding charges.

For a single MCP review, call `board_packet` with:

```json
{
  "slugs": ["marcus-aurelius", "sun-tzu", "niccolo-machiavelli"],
  "include_text": true
}
```

To reuse this order, set `COR_BOARD=marcus-aurelius,sun-tzu,niccolo-machiavelli` in your private .env and restart the server. In a separately enabled debate the second seat delivers the cross-critique. Ordinary packet reviews leave synthesis to your assistant.
