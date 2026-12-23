# Raga Mahal

**Play it: https://amogh-code.github.io/raga-engine/**

![A palace tower. A singer in one window, her melody drifting off as a ribbon.](shots/concert.jpg)

A palace where every window is a note, and every raga has rules about which one opens next.

- **Listen.** Touch the sun. A two-minute concert is composed on the spot, in the raga of this hour.
- **Learn.** Twelve rooms, from finding your first note to a concert grown from your own phrase.
- **Play.** Open windows only. Break a rule and you are fined, with the source.
- **Build.** Brick up windows, close stairs, crown a king. Hear your raga at once and share its address.

No recordings, no language model, no trained network.

| In the painting | In the raga |
|---|---|
| bricked window | the raga does not have this note |
| open shutters | you may go there next |
| balcony | a phrase may stop here |
| flag | the king note (vadi) |
| small arrow | only on the way up, or only on the way down |
| swaying curtain | the note swings slowly |
| 16 lamps | the 16 beats of teentaal |

## Inside

| Folder | What it does |
|---|---|
| `engine/books.js` | 28 rule books, data only, each rule with its source |
| `engine/automaton.js` | turns a book into a map of legal moves and draws phrases from it |
| `engine/composer.js` | plans the concert: alap, jor, tune, fast runs, triple ending |
| `engine/checker.js` | re-reads the result; shares no code with the automaton |
| `audio/` | the string, the drums, the flute, the room |
| `ui/` | the painting, the rooms, the workshop |

## Run and test

```
python3 -m http.server     # then open localhost:8000
node --test test/*.test.mjs          # rules and concerts; SEEDS=200 for the long version
```

`test/bhatkhande/` compares the checker with 116 compositions from the [SANGEET dataset](https://github.com/cmisra/sangeet), which is not included here.

| | Notes with no remark | Rules broken |
|---|---|---|
| Bhairav | 92.5% | 1.2% |
| Poorvi | 92.2% | 0.6% |
| Todi | 86.4% | 0.7% |

These are for every second composition, leaving out four files whose notes fit a different raga (Khamaj) from the one they are filed under. Two rules were softened after looking at the data, so it is not a fully blind test. Counting all 116 files, it named the right raga out of 28 for 111. Those four are among the five misses.

## What it can't do

It knows the grammar, not the poetry. Teachers and schools disagree, and these books follow the sources they name. Only three ragas were tested against real compositions. No trained musician has reviewed it yet.

---

Built by Amogh Sai Krishnan. [All my cool projects](https://amogh-code.github.io/)

Fonts: Jaini and Anek Latin by Ek Type, SIL Open Font License.

## The start page

`index.html` is the start page: what this is, how to use it, then Start. The project itself is `play.html` beside it. The start page is written by [`start/make.mjs`](https://github.com/amogh-code/amogh-code.github.io/tree/main/start) in the home page repo, so change it there. Links with a `?` or `#` skip straight to `play.html`.
