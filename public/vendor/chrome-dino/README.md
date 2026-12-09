# Chrome Dino vendor source

Upstream: https://github.com/wayou/t-rex-runner/tree/5455bfa408ec6b707c7300ff194b7390733a766d

The runner, sprites and embedded sounds are reused from the Chromium extraction above. The portfolio sets embedded sizing, isolates game inputs, pauses on focus or visibility loss, and saves high scores locally. The game preloads the sprite sheet for the current display density. Idle blinks use timers and respect reduced motion. Active play uses animation frames. The portfolio layout disables the fullscreen intro. See LICENSE and CHROMIUM-LICENSE for notices.
