-- CreateTable
CREATE TABLE "ai_usage" (
    "userId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("userId","day")
);

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A count is never negative (a failed answer gives its use back).
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_count_check" CHECK ("count" >= 0);
