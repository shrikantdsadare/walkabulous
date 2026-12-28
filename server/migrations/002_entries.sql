CREATE TABLE daily_entries (
  team_id uuid NOT NULL,
  walker_id uuid NOT NULL,
  day date NOT NULL CHECK (day BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
  steps integer NOT NULL CHECK (steps BETWEEN 0 AND 999999),
  source text NOT NULL CHECK (source IN ('manual', 'import')),
  updated_by uuid REFERENCES accounts(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, walker_id, day),
  FOREIGN KEY (team_id, walker_id) REFERENCES walkers(team_id, id) ON DELETE CASCADE
);
