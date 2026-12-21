CREATE TABLE runners (
  id INTEGER PRIMARY KEY,
  credential TEXT NOT NULL UNIQUE,
  journey TEXT NOT NULL,
  started INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  lives INTEGER NOT NULL DEFAULT 1,
  finished INTEGER NOT NULL DEFAULT 0,
  earned INTEGER NOT NULL DEFAULT 0,
  proofs INTEGER, survival INTEGER, distance INTEGER, combo INTEGER, clean INTEGER
);
--> statement-breakpoint
CREATE INDEX proofs_order ON runners(proofs, id);
--> statement-breakpoint
CREATE INDEX survival_order ON runners(survival DESC, id);
--> statement-breakpoint
CREATE INDEX distance_order ON runners(distance DESC, id);
--> statement-breakpoint
CREATE INDEX combo_order ON runners(combo DESC, id);
--> statement-breakpoint
CREATE INDEX clean_order ON runners(clean, id);
