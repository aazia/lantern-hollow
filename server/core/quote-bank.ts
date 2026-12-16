// The NPC quote banks, loaded once from the generated server/quote-banks.ts (tools/docs-bundle/gen.ts) and checked
// against shared/quotes.ts. Lines that fail the check are left out (tests/unit/quotes.test.ts keeps the banks clean).
import { checkBanks, type BankLine } from '../../shared/quotes.ts';
import { QUOTE_BANKS } from '../quote-banks.ts';

const checked = checkBanks([...QUOTE_BANKS]);
export const BANK_LINES: readonly BankLine[] = checked.lines;
export const BANK_ERRORS: readonly string[] = checked.errors;
