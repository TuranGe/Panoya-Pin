# Panoya Pin

An open source party game that turns your friend group's own memories, inside jokes and shared knowledge into the game itself. The players write the content, so no two groups ever play the same game.

[How it works](https://turange.vercel.app/projects/panoya-pin) · [Details](docs/details.md)

![A finished round and its votes](docs/round.webp)

## How to play

1. Someone creates a room, and everyone joins from their own device with its four-letter code.
2. Everyone writes something for the mode the host picks.
   - **Who Would?** shows a scenario, and the group votes on who would most likely do it.
   - **Who's Lying?** has everyone invent a convincing fake answer, then hunt for the real one.
   - **Mixed** plays both.
3. Each round resolves after 25 seconds, so nobody holds up the game. Latecomers watch, and play in the next one.
4. It ends with awards such as Best Liar, and a result card to share.

| The lobby | The landing page |
|---|---|
| ![The lobby with four players](docs/lobby.webp) | ![The landing page](docs/landing.webp) |

## Run it

```bash
git clone https://github.com/TuranGe/Panoya-Pin.git
cd Panoya-Pin
npm install
npm run dev -- --open
```

Or with Docker:

```bash
docker build -t panoya-pin .
docker run -p 3000:3000 panoya-pin
```

Create a room and send your friends the invite link. To try it from a phone on your own network, use `npm run dev -- --host`.

## How it is built

- [SvelteKit](https://svelte.dev) and Svelte 5 in plain JavaScript.
- A plain WebSocket server keeps every screen in sync, without any outside service.
- Rooms live in memory. A refresh picks up where you left off, and the host keeps the role for 15 seconds before it passes on.
- The result card is drawn on a canvas in the browser, and the sounds are made on the spot.

Game modes, scoring, tests, design and what is left out on purpose are in [the details](docs/details.md).

## License

[MIT](LICENSE)
