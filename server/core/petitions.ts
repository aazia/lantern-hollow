// Shared wishing-well writes (§14.12): used by the admin API and the Well-keeper's confirmed actions.
import type { Clock } from '../../src/sim/clock.ts';
import type { PetitionStatus } from '../../src/sim/petitions.ts';
import type { Sql } from '../sql.ts';

/** Set a petition's status (and issue link). Writes the audit log. Call inside a transaction. */
export function setPetitionStatus(
  sql: Sql,
  clock: Clock,
  actor: string,
  id: string,
  status: PetitionStatus,
  issueUrl?: string,
): boolean {
  if (!sql.one('SELECT 1 AS x FROM petitions WHERE id = ?', id)) return false;
  sql.run(
    'UPDATE petitions SET status = ?, issue_url = COALESCE(?, issue_url), updated_at = ? WHERE id = ?',
    status,
    issueUrl ?? null,
    clock.now(),
    id,
  );
  sql.run(
    'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
    clock.now(),
    actor,
    'petition_status',
    `${id} ${status}`,
  );
  return true;
}
