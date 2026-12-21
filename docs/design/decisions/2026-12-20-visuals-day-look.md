# The look follows New York time (visuals, 2026-12-20)

Azia: the look is daytime, warm golden late morning, and it follows the real New York hour; dusk and night in the evenings.
- **Data:** content/world/look.json holds three whole-look palettes (night = the old look, exactly; dusk; day) and keyframes by
  hour: night until 5, dusk 6.5, day 8.5 to 17, dusk 19, night from 20.5. Between keys every value blends smoothly.
- **Core:** src/sim/daylight.ts (`lookAt(hour)`, `etHour(date)`), pure, with unit tests. Adapter: src/render/daylight.ts paints sky,
  moon/sun light, hemisphere, haze, river, exposure, bloom, god rays and the glow-prop point lights (`lamps`: a small accent by day).
- **Shaders:** sky, haze and water read shared uniforms instead of baked numbers; night is pixel-identical (riverbank baseline unchanged).
- **Tuning panel:** its look values scale the palette about where they started.
- **Tests and shots:** ?shot holds hour 23 (night), so every picture and baseline stays; `?hour=11` (or `__h.lookHour(11)`) shows the day.
- **Client clock:** the browser's own time, converted to New York; nothing needed from the server.
- Self-lit flora and emissive props are not yet dimmed by day (only their point lights are): a later pass.
