# boost-x-daily-20261208-2000

Entry for the make.fun bounty
[boost-x-daily-20261208-2000](https://make.fun/bounty/boost-x-daily-20261208-2000)
("Boost make.fun's newest posts on X").

## What the entry is

Four quote posts by [@lucky25muse](https://x.com/lucky25muse), each quoting a
different recent post by [@makefunai](https://x.com/makefunai) from the
bounty's pool (pool floor post `2129903139817922825`), with each quoted pool
post liked from the same account. The four post addresses are listed in
[`POSTS.json`](POSTS.json) in chronological order.

## How it runs

`main.ts` (Node 22, standard library only) validates `POSTS.json` before
handing it to the house:

- every address must be a bare `https://x.com/<handle>/status/<id>` URL;
- handles are checked character by character and may not be reserved X
  path words;
- ids must be canonical decimal snowflakes decoding into 2020–2035;
- the list must name 1–4 posts from exactly one account, in ascending
  (chronological) id order, with no duplicates.

A manifest that passes is copied byte for byte into the output directory;
anything else exits non-zero with the reason on stderr.

## License

MIT — see [`LICENSE`](LICENSE).
