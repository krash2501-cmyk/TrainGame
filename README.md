# Train Game • Sierra Crossing

Use Node.js 22 or 24 and a trusted home Wi-Fi network. No npm install needed.
Extract the files directly into C:\Train Game. In PowerShell run

    cd 'C:\Train Game'
    node server.js

Keep this window open. Allow Node on your private network if prompted.
On both phones and the TV open the same printed LAN URL, e.g. http://192.168.1.25:3000
Use ipconfig to find the PC's Wi-Fi IPv4 address if needed. Localhost only works on the PC.
Create on phone one, join by room code on phone two, and use Watch on TV with that code on the big screen.
Tap the room code for an invite link. The TV link opens the same board read-only.
Refresh on the same browser and address to resume. Different players need separate browser storage.

## First run

1. Start on the circle under the red locomotive in Sacramento. Drag diagonally down-right through the next dot and on to Stockton, or tap those three points in sequence. Use Fit to see the full board. Drag blank land to pan, pinch to zoom.
2. Confirm $4. Load timber before leaving. In Move mode tap Stockton and confirm two steps.
3. Deliver for $18. The balance should be $64. End turn. Blue can carry mail from San Francisco to Sacramento.
4. Only your own rails are usable. Each seat has one trial order. No win condition yet.

## Development

Run node --test with the server stopped or running. It uses port 3127, a real HTTP server and isolated JS contexts with simulated DOM and pointer events.
Optional Chromium check with the game server running in another terminal

    python -m pip install playwright
    python -m playwright install chromium
    python smoke.py

The browser uses same-origin JSON POST /api in public/app.js, polling every 400 ms.
server.js owns mutations, checks the board version and seat token, and sends only the requesting seat's order.
rules.js sets starting cash, costs, moves, payout, fixed starting cities and freight.
public/map.js uses 1200 × 675 coordinates and eight-way adjacency. public/terrain.png is replaceable.
Rooms live in memory until the process stops. Plain HTTP, no accounts, no public hosting protections. Use on a trusted LAN only.
Three-card dealing, train placement, durable saves and Base44 integration are future work.
For Base44, keep authoritative rules and seat credentials on the backend and replace the transport in send().

## Git

The ZIP contains the source and TrainGame.bundle with Git history. To restore history after extraction in an empty project folder containing only this release, run

    git init -b main
    git fetch ./TrainGame.bundle main
    git reset --mixed FETCH_HEAD
    git status

The bundle is ignored. Add your private GitHub remote before pushing main.
