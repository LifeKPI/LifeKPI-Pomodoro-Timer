# LifeKPI Pomodoro visual system

## Product surface

LifeKPI Pomodoro uses a light, calm product surface with an Onest typeface, deep navy text, blue primary actions, and restrained green and coral accents from the brand timer. A soft coral wash in the upper-left and mint wash in the upper-right sit over a cool off-white page, while portrait product visuals use a pale-blue backing, gently rounded corners, and a diffuse navy shadow. The reading pages are narrow, text-led SEO landings: a clear promise and action first, then useful explanation, product proof, FAQ, and a quiet footer. When the surrounding site enables dark mode, the same composition switches to a near-black slate ground with muted blue-gray copy and a lighter blue action color; it does not introduce a separate visual language.

## Scenario-page pattern

Pages such as `timer-dlya-raboty-i-ucheby/` and `en/timer-for-work-and-study/` keep the same reading rhythm. The desktop hero places copy and the primary action on the left, with a real product screenshot on the right; related product sections repeat that copy-plus-smaller-screen pattern. The reading column is capped at 760px, with the hero screen capped at 17.75rem and supporting screens at 14.5rem. Headings use normal weight and no decorative underline. The screenshots are genuine interface proof, not decorative stock imagery, and can open in a centered dialog with keyboard focus restored on close.

At 900px and below, the reading column narrows, prose spacing becomes more compact, and extra bottom space keeps the fixed cookie notice from covering the final content. At 600px and below, the two-column hero and supporting rows become one column in source order: explanatory copy first, then the image. Portrait screens are centered and capped at 20rem; mobile body copy is 0.9375rem, and the footer links form a centered two-column grid. A final unpaired item spans both columns.

## Interaction and accessibility

Links and controls retain a visible blue keyboard-focus outline. On touch devices, breadcrumbs, FAQ summaries, and footer links use at least a 44px minimum target. The hero screenshot receives high loading priority; the lower statistics and tasks screenshots are lazy-loaded. The lightbox uses a dimmed, lightly blurred backdrop, honors reduced-motion settings by removing its hover and close-control transitions, has an explicit 44px close control, and returns focus to the trigger. It does not load the full-size image until the visitor opens it.

## Scenario raster provenance

The following user-provided LifeKPI product visuals were copied from `C:\Users\chepr\Downloads\LifeKPI Pomodoro Timer\Новая папка\` into `public/seo/` for the Russian and English work-and-study pages. Each is a 1080 × 1920 PNG, and each route references only its matching locale variant:

- `lifekpi-pomodoro-focus-timer-25-minutes-ru.png`
- `lifekpi-pomodoro-focus-timer-25-minutes-en.png`
- `lifekpi-pomodoro-activity-statistics-ru.png`
- `lifekpi-pomodoro-activity-statistics-en.png`
- `lifekpi-pomodoro-tasks-and-subtasks-ru.png`
- `lifekpi-pomodoro-tasks-and-subtasks-en.png`

They depict implemented LifeKPI Pomodoro functionality and are not AI-generated. Each source PNG has responsive WebP derivatives at 540, 720, and 1080px wide. Modern browsers select the smallest suitable WebP, while the original PNG remains only as a fallback for browsers without WebP support. Do not replace them with stock or generated imagery without updating this record.
