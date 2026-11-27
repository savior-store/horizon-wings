# Horizon Wings - Flight Game

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/savior-store/flight-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/savior-store/flight-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A complete flight game built with Three.js: fly through a canyon, pass through a target ring, and land on the runway. Features realistic flight physics, HUD with artificial horizon, cockpit and chase views.

## Run it

```sh
# Install dependencies
npm install

# Build and copy to output
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

# Serve locally for testing
node serve.ts
# Then open http://localhost:8080
```

## Controls

- **Click** on game to lock mouse (mouse look)
- **W / S** - Throttle up/down
- **Arrow keys / Mouse** - Pitch and roll
- **A / D** - Yaw left/right
- **Q / E** - Roll left/right
- **F** - Toggle flaps
- **G** - Toggle landing gear
- **V** - Toggle view (chase / cockpit)
- **Esc** - Pause/resume
- **Space / Enter** - Start/restart

## Features

- Realistic flight physics (lift, drag, thrust, gravity)
- Procedural terrain with canyon
- Target ring challenge
- Runway landing with scoring
- Full HUD: altitude, airspeed, heading, throttle, artificial horizon
- Two camera views: chase and cockpit
- Original art, sounds, and game design