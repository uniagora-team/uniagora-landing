-- Give unsent messages a new retry window after switching mail transports.
UPDATE uniagora_waitlist SET next_attempt=now(), attempts=0, welcome_status='pending'
WHERE welcome_status IN ('pending','failed') AND provider_id IS NULL AND accepted_at IS NULL;
