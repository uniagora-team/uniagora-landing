CREATE TABLE uniagora_waitlist (
  email text PRIMARY KEY CHECK (email = lower(trim(email)) AND length(email) BETWEEN 3 AND 254),
  joined_at timestamptz NOT NULL DEFAULT now(),
  welcome_status text NOT NULL DEFAULT 'pending' CHECK (welcome_status IN ('pending','sending','accepted','failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  provider_id text
);
CREATE INDEX uniagora_due_mail ON uniagora_waitlist(next_attempt)
  WHERE welcome_status IN ('pending','sending');
