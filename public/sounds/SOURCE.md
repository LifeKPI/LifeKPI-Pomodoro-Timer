# Source of the ambient sound files in this folder

These audio files were downloaded from the open-source project **Moodist**:

- Repository: https://github.com/remvze/moodist
- Live site: https://moodist.mvze.net
- Code license: MIT (see Moodist's own `LICENSE` file in that repo)
- Audio license: each track is either **CC0** (Creative Commons Zero — public
  domain) or licensed under the **Pixabay Content License**
  (https://pixabay.com/service/license-summary/), per Moodist's own README
  ("Third-Party Assets" section).

Files were fetched directly from Moodist's `public/sounds/` directory at
commit `main` (raw.githubusercontent.com) and copied here unmodified, keeping
their original relative path (`<category>/<file>.mp3|wav`) so the mapping
back to the source is unambiguous.

## Mapping: this app's ambient track id → source file

| Track id (this app) | Label (RU)             | Source path in Moodist              |
|----------------------|-------------------------|--------------------------------------|
| `waves`              | Шум волн                | `public/sounds/nature/waves.mp3`     |
| `rain`                | Дождь по окнам          | `public/sounds/rain/rain-on-window.mp3` |
| `white-noise`         | Белый шум               | `public/sounds/noise/white-noise.wav` |
| `library`             | Тихая библиотека        | `public/sounds/places/library.mp3`   |
| `forest-wind`         | Лесной ветер            | `public/sounds/nature/wind-in-trees.mp3` |
| `mountain-river`      | Горная река             | `public/sounds/nature/river.mp3`     |
| `evening-thunder`     | Вечерняя гроза          | `public/sounds/rain/thunder.mp3`     |
| `coffeehouse`         | Кофейня                 | `public/sounds/places/cafe.mp3`      |
| `train-ride`          | Поезд в пути            | `public/sounds/transport/inside-a-train.mp3` |
| `pink-noise`          | Розовый шум             | `public/sounds/noise/pink-noise.wav` |
| `wind-chimes`         | Колокольчики ветра      | `public/sounds/things/wind-chimes.mp3` |
| `campfire`            | Ночной костёр           | `public/sounds/nature/campfire.mp3`  |
| `waterfall`           | Горный водопад          | `public/sounds/nature/waterfall.mp3` |
| `underwater`          | Подводный мир           | `public/sounds/places/underwater.mp3` |
| `temple`              | Храмовое спокойствие    | `public/sounds/places/temple.mp3`    |
| `night-village`       | Деревня ночью           | `public/sounds/places/night-village.mp3` |
| `jungle`              | Тропический лес         | `public/sounds/nature/jungle.mp3`    |

All credit for these recordings goes to the Moodist project and its
third-party audio sources (Pixabay contributors / CC0 authors). This app
does not claim authorship of the audio itself — only of the code that plays
it back (`src/lib/ambientAudio.ts`, `src/types.ts`).
