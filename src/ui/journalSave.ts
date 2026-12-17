// When a journal draft is saved (src/ui/journal.ts): after a pause in typing (PAUSE_MS), on Save, or on closing;
// never more than one save in flight (the server's own limit is 10 at once, then 1 every 2 s). A change made while a
// save is out is saved again when it comes back. Pure: the caller passes the time and does the sending.
export const PAUSE_MS = 5000;

export class Saver {
  private editedAt: number | null = null;
  private out: string | null = null;
  private again = false;

  /** The draft changed. */
  edit(now: number): void {
    this.editedAt = now;
    if (this.out) this.again = true;
  }
  /** Is a save due now (a pause in typing, nothing out)? */
  due(now: number): boolean {
    return this.editedAt !== null && !this.out && now - this.editedAt >= PAUSE_MS;
  }
  /** Is there anything unsaved? */
  dirty(): boolean {
    return this.editedAt !== null || this.again;
  }
  /** A save went out (msgId). */
  sent(id: string): void {
    this.out = id;
    this.editedAt = null;
    this.again = false;
  }
  /** Is a save out? (Save and close wait for it, then send what changed since.) */
  busy(): boolean {
    return this.out !== null;
  }
  /** The server took save `id`; true if what changed meanwhile now needs saving too. */
  acked(id: string, now: number): boolean {
    if (id !== this.out) return false;
    this.out = null;
    if (this.again) {
      this.again = false;
      this.editedAt = now - PAUSE_MS; // due at once
      return true;
    }
    return false;
  }
  /** The save failed or the connection dropped: keep the draft as unsaved. */
  failed(now: number): void {
    if (!this.out) return;
    this.out = null;
    this.editedAt = now;
  }
  /** A new draft (another entry opened). */
  reset(): void {
    this.editedAt = this.out = null;
    this.again = false;
  }
}
