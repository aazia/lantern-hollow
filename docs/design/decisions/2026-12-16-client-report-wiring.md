---
date: 2026-12-16
session: client
topic: Reports reach the well; notices; a banned settler's connection
files: [src/player/online.ts, src/net/client.ts]
---
- **Reports go to the server** (backend1's #226): the report box sends `report` through NetClient, which resends it
  with the same msgId after a reconnect. `reportDone` shows "Your note is in the well. Only Azia reads it.";
  `report_refused` shows the server's reason ("The well won't take it: you haven't been near them lately.").
- **`notice`** (Azia's word to a settler, sent once on arrival, from "The Upper Years") shows as a quiet note, as
  text.
- **A banned settler** (the server closes the socket with code 4003, on every connection after too): the client stops
  reconnecting and the status chip says "This settler has left the hollow." (src/net/client.ts, backend's file,
  reviewed by backend1).
