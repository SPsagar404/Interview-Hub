-- AlterTable
ALTER TABLE "Debrief" ADD COLUMN     "askedMonth" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "decidedAt" TIMESTAMP(3),
ADD COLUMN     "decidedById" TEXT,
ADD COLUMN     "questions" TEXT[];

ALTER TABLE "Debrief" ADD CONSTRAINT "debrief_state_known" CHECK ("state" IN ('pending', 'accepted', 'rejected'));

ALTER TABLE "Debrief" ADD CONSTRAINT "debrief_asked_month_first_day" CHECK ("askedMonth" = date_trunc('month', "askedMonth"));

-- A debrief is evidence. What the candidate wrote cannot be changed after it is sent.
CREATE FUNCTION "debrief_text_write_once"() RETURNS trigger AS $$
BEGIN
  IF NEW."questions" IS DISTINCT FROM OLD."questions" OR NEW."rawBody" IS DISTINCT FROM OLD."rawBody" THEN
    RAISE EXCEPTION 'Debrief text is write-once';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "debrief_text_write_once" BEFORE UPDATE ON "Debrief"
FOR EACH ROW EXECUTE FUNCTION "debrief_text_write_once"();
