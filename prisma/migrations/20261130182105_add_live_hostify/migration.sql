-- CreateTable
CREATE TABLE "LiveReservation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hostifyId" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'hostify_live',
    "status" TEXT NOT NULL,
    "statusCode" TEXT,
    "checkIn" TEXT,
    "checkOut" TEXT,
    "guests" INTEGER,
    "adults" INTEGER,
    "children" INTEGER,
    "channel" TEXT,
    "plannedArrival" TEXT,
    "language" TEXT,
    "propertyName" TEXT,
    "listingId" TEXT,
    "timezone" TEXT,
    "guestName" TEXT,
    "guestPhone" TEXT,
    "guestEmail" TEXT,
    "confirmationCode" TEXT,
    "hostifyUpdatedAt" TEXT,
    "cancelledAt" TEXT,
    "lastEvent" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReceivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "LiveCheckinMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reservationId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_sent',
    "reason" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'whatsapp',
    "attemptedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LiveCheckinMessage_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "LiveReservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LiveMessageStatusEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reservationId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LiveMessageStatusEvent_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "LiveReservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HostifyWebhookEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "action" TEXT NOT NULL,
    "hostifyId" TEXT,
    "hostifyUpdatedAt" TEXT,
    "outcome" TEXT NOT NULL,
    "detail" TEXT,
    "dedupeKey" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX "LiveReservation_hostifyId_key" ON "LiveReservation"("hostifyId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveCheckinMessage_reservationId_key" ON "LiveCheckinMessage"("reservationId");

-- CreateIndex
CREATE UNIQUE INDEX "HostifyWebhookEvent_dedupeKey_key" ON "HostifyWebhookEvent"("dedupeKey");
