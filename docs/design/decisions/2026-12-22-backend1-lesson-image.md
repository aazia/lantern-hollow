# The objective card's picture (backend1)

- `LessonView.image` (optional): a key from `LESSON_IMAGES` in shared/lessons.ts; a key not in that list cannot be sent. The pair lesson sends `lesson-lacepipe` (from `content/cast/onboarding/objectives.json`). Other steps send none.
- Keys, not paths: visuals paints the picture and the client resolves the key. To add a picture, add its key to `LESSON_IMAGES` and name it in the objective.
- No migration, no change to stored state (the view is made on the fly).
