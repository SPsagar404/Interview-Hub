-- Rule 1: origin may only be REPORTED, even if the enum is widened later.
ALTER TABLE "Question" ADD CONSTRAINT "origin_reported_only" CHECK ("origin"::text = 'REPORTED');

-- Rule 1: origin is write-once.
CREATE FUNCTION "question_origin_write_once"() RETURNS trigger AS $$
BEGIN
  IF NEW."origin" IS DISTINCT FROM OLD."origin" THEN
    RAISE EXCEPTION 'Question.origin is write-once';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "question_origin_write_once" BEFORE UPDATE ON "Question"
FOR EACH ROW EXECUTE FUNCTION "question_origin_write_once"();

-- Rule 3: a contributed source never names its author next to the question.
ALTER TABLE "QuestionSource" ADD CONSTRAINT "no_contributor_handle"
CHECK ("sourceKind" <> 'CONTRIBUTED' OR "authorHandle" IS NULL);

ALTER TABLE "Question" ADD CONSTRAINT "asked_month_first_day"
CHECK ("askedMonth" = date_trunc('month', "askedMonth"));

ALTER TABLE "Question" ADD CONSTRAINT "asked_month_precision_known"
CHECK ("askedMonthPrecision" IN ('exact', 'approx'));
