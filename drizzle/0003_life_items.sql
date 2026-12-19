CREATE TABLE IF NOT EXISTS "life_items" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "module" text NOT NULL,
  "item_date" text,
  "data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "life_items_user_module_idx" ON "life_items" ("user_id", "module");
CREATE INDEX IF NOT EXISTS "life_items_user_date_idx" ON "life_items" ("user_id", "item_date");
