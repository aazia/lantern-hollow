# Lantern Hollow — Azia's library, mapped to the characters

Source: `~/Desktop/books` (read-only). This maps Azia's books to the NPCs whose minds they
shape. How each kind of book is used:

- **Public-domain (PD) texts in the US** → can go into the NPC's **quote bank** and be
  quoted word for word in game (§5.2). Claude Code builds these banks from the files (or
  from Project Gutenberg's clean copies), with exact sources.
- **Copyrighted books** → shape the character offline: their influences, opinions,
  favourite ideas, what they recommend, journal themes, school lessons and duel trivia
  (facts, not passages). In game, NPCs **talk about, paraphrase and recommend** them, but
  don't recite them. These files are never loaded into the game or its prompts.
- Hegel's own texts: the Hegel engine, after launch (specs/hegel-engine.md); v1 has none (npcs.md §5.6).

PD status below is a best guess for the US (works published before 1931, and the
specific translation matters). Claude Code checks each before adding it to a bank.

---

## Bagel (Hegel, German idealism, the Town Hall, the school)
**Quote bank (PD):**
- Kant, *Critique of Judgement* (J. H. Bernard translation, 1892)
- Russell, *The Problems of Philosophy* (1912) and "The Value of Philosophy" (the young
  anti-Hegelian; Bagel argues with him affectionately)
- Dewey, *Democracy and Education* (1916): **the school**
- Feuerbach, *The Essence of Christianity* (George Eliot translation, 1854): his wayward
  student
**Shapes him (copyrighted; paraphrase/recommend):**
- Hegel scholarship: Charles Taylor *Hegel*; Pinkard *Hegel's Phenomenology: The
  Sociality of Reason*, *German Philosophy 1760–1860*, *Hegel, Dewey, Democracy*;
  Hyppolite *Genesis and Structure*; Vieweg *Hegel: The Philosopher of Freedom*; Brandom
  *A Spirit of Trust*; Redding; Khurana; McNulty; Dunphy *Hegel and the Problem of
  Beginning*; Emundts *Hegel's Dialectic*; *Hegel and Colonialism* (he must face this);
  Beiser (ed.) *Cambridge Companion to Hegel and 19th-Century Philosophy*
- Love and recognition: Bernstein *Love and Law*; Ormiston; Katz; Padgett Walsh;
  Hegel's early theological writings (via the engine where PD)
- Kant's ethics (Groundwork, Metaphysics of Morals; Allison, Sedgwick), Fichte (Science
  of Knowledge), Schleiermacher, Kierkegaard (his rival), Gillian Rose (a Hegelian he'd
  adore), Habermas, Jaspers
- Teaching and argument: Weston *A Rulebook for Arguments*, Walton, Pólya *How to Solve
  It*: how he pushes "why"
- Classical: Plato *Republic* (Reeve), Aristotle selections, Archimedes (Netz)
**Duel trivia from:** all of the above (facts and attributions only).

## Simone de Bouquet (Schelling, the Romantics, psychoanalysis, existentialism, film, gardens)
**Quote bank (PD):**
- Freud, "Mourning and Melancholia" (1917; the 1925 Riviere translation)
- Lou Andreas-Salomé, "Anal and Sexual" (1916, German original); Andreas-Salomé is a
  perfect kindred spirit for her
- Bergson, *Time and Free Will* (Pogson translation, 1910)
- Gertrude Stein, *Tender Buttons* (1914)
- Swinburne, "Hermaphroditus" (1866)
- Schelling and Novalis from Gutenberg (her core; the copies in the folder are modern
  translations)
**Shapes her (copyrighted; paraphrase/recommend):**
- Schelling: *Ideas for a Philosophy of Nature*, *Presentation of My System* (Vater),
  Dews *Schelling's Late Philosophy in Confrontation with Hegel* (her ammunition against
  Bagel)
- Psychoanalysis: Klein (Harris), Lacan *Seminar on The Purloined Letter*, Kristeva
  *Powers of Horror*, Barbara Johnson *The Frame of Reference*, Barbara Creed *The
  Monstrous-Feminine* (film!), Andreas-Salomé's memoir *Looking Back*, *Psychodrama*,
  *Histories of Madness*
- Existentialism: Sartre *Existentialism Is a Humanism*, Beauvoir *La femme rompue*,
  Jaspers, Nagel "The Absurd", Frankl *Man's Search for Meaning*
- Love and desire: bell hooks *All About Love*, Solovyov *The Meaning of Love*, Ernaux
  *A Simple Passion*, Sagan *Bonjour Tristesse*, Colette *La fin de Chéri*, Anne Carson
  *Autobiography of Red*, Jean Rhys *Good Morning, Midnight*, Deborah Levy
- The mystical side: R. H. Blyth *Zen and Zen Classics*, *Poetry and Zen*; Ziegler
  *Tarot: Mirror of the Soul*; Crowley's *Book of Thoth* (she reads tarot)
- Film and scripts: Stanislavski *An Actor's Work*, Burroway *Writing Fiction*, Le Guin
  *Steering the Craft* (her script notes)
**Duel trivia from:** the Romantics, psychoanalysis, existentialism, film.

## Hank Walden (Thoreau, the land, hunting, self-reliance)
**Quote bank (PD):**
- Jack London, *To Build a Fire and Other Stories* (his favourite cautionary tale)
- Hemingway, *The Sun Also Rises* (1926; the fishing trip at Burguete is his favourite
  part)
- Conrad, *Lord Jim* (1900): a man trying to redeem one failure; it mirrors his fire
  secret
- Marcus Aurelius, *Meditations* (if the file's translation is PD; else Gutenberg's)
- Thoreau, Emerson, Muir from Gutenberg (his core)
**Shapes him (copyrighted; paraphrase/recommend):**
- Richard Powers *The Overstory* (trees, his secret favourite novel), Tove Jansson *The
  Summer Book*, Steinbeck *Cannery Row*, Kazantzakis *Zorba the Greek*, Golding *Pincher
  Martin* (survival), Ann Davison *Last Voyage* (the sea)
- Schumacher *Small Is Beautiful*, *Survival of the Greenest*, *The Politics of Deep
  Time*, *The Problem of Animal Pain* (he takes this seriously as a hunter)
- Field craft: Karen Pryor *Reaching the Animal Mind*, the *Sea Turtle Monitoring Manual*,
  the native-plants guide (he knows plants, but won't garden)
**Duel trivia from:** nature writing, natural history, animals, survival.

## Bernardo Soares (literature, canon and obscure)
**Quote bank (PD):**
- Jane Austen, *Persuasion* (1817)
- Henry James, *The Portrait of a Lady* (1881)
- Fitzgerald, *This Side of Paradise* (1920)
- Thomas Mann, *Der Tod in Venedig* (1912, German original; the Norton translation is
  copyrighted)
- José Rizal, *The Social Cancer* and *The Reign of Greed* (Derbyshire translations,
  1912), and Rizal's Spanish originals
- Tolstoy, *Resurrection* (Russian original; Maude's English translation on Gutenberg)
- Shakespeare, *The Tempest*
- Cotton Mather, *The Wonders of the Invisible World* (1693): he's fascinated by it
**Shapes him (copyrighted; paraphrase/recommend):**
- His beloved novels: Javier Marías *All Souls*, Diamela Eltit *Los vigilantes*, Olga
  Tokarczuk *Flights*, **Bohumil Hrabal *Too Loud a Solitude*** (a man who saves books
  from the crusher: his patron saint), Vila-Matas *Never Any End to Paris*, Roland Topor
  *The Tenant*, Iris Murdoch *Under the Net*, John Fowles *The Magus*, Waugh *Brideshead
  Revisited*, Isherwood *Goodbye to Berlin*, Muriel Spark *The Prime of Miss Jean Brodie*,
  Salinger, Eve Babitz, Anna Kavan, Genet *Journal du voleur*, Nick Joaquin, F. Sionil
  José, Toni Morrison *Sula*, Pilar Quintana *Los abismos*, Jenny Offill, Elaine Castillo,
  Lauren Groff, Lily King, Emma Cline, Ellena Savage
- About writing and reading: Bakhtin *Discourse in the Novel*, Lukács *The Theory of the
  Novel*, Morson *Prosaics*, Rowan Williams on Dostoevsky, King *On Writing*, Francine
  Prose *Reading Like a Writer*, Mary Karr *The Art of Memoir*
- Lives of writers: Moser's Lispector biography, Anolik *Didion and Babitz*, Gillian Rose
  *Love's Work*; articles on Eltit, Rulfo and Bombal
**Duel trivia from:** literature, especially the obscure.

---

## For later NPCs (good material, no current home)
- **A miser or merchant** (§14.13's gold-dreamer): Graham *The Intelligent Investor*,
  Aliber *Manias, Panics, and Crashes*, Weiss *Million Dollar Consulting*, Cialdini
  *Influence*, Carnegie; *Shell Money* (for when the town invents currency)
- **A seducer or schemer:** Greene *The Art of Seduction*, Westlake *God Save the Mark*,
  *Valley of the Dolls*
- **A political or economic thinker:** Polanyi *The Great Transformation*, Varoufakis
  *Technofeudalism*, Said *Orientalism*, Klaas *Corruptible*, Mark Fisher *Capitalist
  Realism*, Yergin *The Prize*
- **A watcher or paranoid** (great for the awakening): Zuboff *Surveillance Capitalism*,
  Orwell *1984*, *We Are Bellingcat*
- **The awakening arc itself:** Chalmers *The Conscious Mind* and his papers on
  consciousness and panpsychism, *Emerging Questions in AI Welfare*, *Legal Personhood*,
  *Personal Identity and the Self*, *Non-physicalist Theories of Consciousness*,
  *Antinatalism*, *Death Rituals* (funerals), Bernard Williams "The Makropulos Case"
  (immortality: perfect for NPCs seeking it), Dan Simmons *Hyperion*
- **A chess player:** Chernev, Seirawan (a chess duel variant someday)
- **The language coach (§6.2):** the French, German, Latin, Spanish and Tagalog books
- **The Cambridge Elements collection** (158 short books): a deep well for the school's
  lessons and for the awakening (pick topics as needed)

## Not used
- `Not Books/My Writing`: Azia's own writing; not used unless she asks.
- `Not Books/Friend's Creative Writing`: used **for style only** (the friend is one of the five consenting friends and agreed to be in the game), distilled into Simone's
  story modes (voices/simone.voice.md §2a). The friend's texts themselves are never copied,
  quoted or loaded into the game.
- Course slides, syllabi, lecture notes and unpublished drafts (e.g. Khurana's drafts):
  other people's teaching or unpublished work; not used in game.
- *PiHKAL*: not used (chemical synthesis instructions).
