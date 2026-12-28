-- A NULL receipt identifies an uncommitted preview. Neither the uploaded rows
-- nor the original operation token need to survive the request.
CREATE TABLE import_receipts (
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  operation_id text NOT NULL,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_digest text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + INTERVAL '15 minutes'),
  receipt jsonb,
  PRIMARY KEY (team_id, operation_id)
);

CREATE INDEX pending_import_expiry ON import_receipts (expires_at) WHERE receipt IS NULL;
