-- ====================================================================
-- Migration: WhatsApp and SMS messages
-- Date: 2026-12-17
-- ====================================================================
-- Why: Order updates to customers and to the business owner by WhatsApp
--      and SMS, set up by the Super Admin under WhatsApp & SMS.
--      Both are off until the Super Admin turns them on.
--      Only adds things. Idempotent: safe to re-run.
-- ====================================================================

-- One row. Keys and tokens are stored encrypted by the API.
CREATE TABLE IF NOT EXISTS MessagingSettings (
    Id                 SMALLINT     PRIMARY KEY DEFAULT 1 CHECK (Id = 1),
    WhatsAppEnabled    BOOLEAN      NOT NULL DEFAULT FALSE,
    WhatsAppProvider   VARCHAR(20)  NOT NULL DEFAULT 'Meta',
    SmsEnabled         BOOLEAN      NOT NULL DEFAULT FALSE,
    SmsProvider        VARCHAR(20)  NOT NULL DEFAULT 'Msg91',
    OwnerNumbers       VARCHAR(500) NOT NULL DEFAULT '',
    CountryCode        VARCHAR(4)   NOT NULL DEFAULT '91',
    MetaPhoneNumberId  VARCHAR(50),
    MetaAccessToken    TEXT,
    TwilioAccountSid   VARCHAR(64),
    TwilioAuthToken    TEXT,
    TwilioWhatsAppFrom VARCHAR(20),
    TwilioSmsFrom      VARCHAR(40),
    Msg91AuthKey       TEXT,
    UpdatedAt          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MessagingSettings (Id) VALUES (1) ON CONFLICT (Id) DO NOTHING;

-- What is said, to whom, and over which channel.
CREATE TABLE IF NOT EXISTS MessageTemplates (
    Event            VARCHAR(40)  NOT NULL,
    Audience         VARCHAR(10)  NOT NULL CHECK (Audience IN ('customer', 'owner')),
    SortOrder        SMALLINT     NOT NULL DEFAULT 0,
    Text             TEXT         NOT NULL,
    WhatsAppOn       BOOLEAN      NOT NULL DEFAULT TRUE,
    SmsOn            BOOLEAN      NOT NULL DEFAULT TRUE,
    WhatsAppTemplate VARCHAR(200) NOT NULL DEFAULT '',
    WhatsAppLanguage VARCHAR(10)  NOT NULL DEFAULT 'en',
    SmsTemplateId    VARCHAR(100) NOT NULL DEFAULT '',
    UpdatedAt        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (Event, Audience)
);
INSERT INTO MessageTemplates (Event, Audience, SortOrder, WhatsAppOn, SmsOn, Text) VALUES
    ('order_placed',     'customer', 1, TRUE,  TRUE,  'Hi {{customer}}, thank you for your order {{order}} of {{amount}} at {{brand}}. We will message you when it is on its way.'),
    ('order_confirmed',  'customer', 2, FALSE, FALSE, 'Hi {{customer}}, your {{brand}} order {{order}} is confirmed and is being packed.'),
    ('order_shipped',    'customer', 3, TRUE,  TRUE,  'Hi {{customer}}, your {{brand}} order {{order}} is on its way to you.'),
    ('out_for_delivery', 'customer', 4, TRUE,  FALSE, 'Hi {{customer}}, your {{brand}} order {{order}} is out for delivery. Please keep your phone nearby.'),
    ('order_delivered',  'customer', 5, TRUE,  TRUE,  'Hi {{customer}}, your {{brand}} order {{order}} has been delivered. Thank you for shopping with us.'),
    ('order_cancelled',  'customer', 6, TRUE,  TRUE,  'Hi {{customer}}, your {{brand}} order {{order}} has been cancelled. Please contact us if you have a question.'),
    ('order_placed',     'owner',    1, TRUE,  TRUE,  'New order {{order}} for {{amount}} from {{customer}}, phone {{phone}}. Items: {{items}}. Payment: {{payment}}. Please open the admin to confirm it.'),
    ('order_delivered',  'owner',    2, FALSE, FALSE, 'Order {{order}} for {{amount}} was delivered to {{customer}} successfully.'),
    ('order_cancelled',  'owner',    3, TRUE,  FALSE, 'Order {{order}} for {{amount}} from {{customer}} was cancelled.'),
    ('return_requested', 'owner',    4, TRUE,  FALSE, 'A return was requested for order {{order}} by {{customer}}. Please open the admin to review it.')
ON CONFLICT (Event, Audience) DO NOTHING;

-- The queue and the history in one. A message waits here until it is sent, so a slow or
-- broken provider never holds up an order, and a restart loses nothing.
CREATE TABLE IF NOT EXISTS MessageLogs (
    Id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    Reference         VARCHAR(80),
    OrderNumber       VARCHAR(50),
    Event             VARCHAR(40)  NOT NULL,
    Audience          VARCHAR(10)  NOT NULL,
    Channel           VARCHAR(10)  NOT NULL,
    Recipient         VARCHAR(20)  NOT NULL,
    Text              TEXT         NOT NULL,
    Params            JSONB        NOT NULL DEFAULT '[]'::jsonb,
    Status            VARCHAR(10)  NOT NULL DEFAULT 'Queued',
    Provider          VARCHAR(20),
    ProviderMessageId VARCHAR(255),
    Error             TEXT,
    Attempts          SMALLINT     NOT NULL DEFAULT 0,
    NextAttemptAt     TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    CreatedAt         TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    SentAt            TIMESTAMP
);
-- The same update about the same order goes to a number once, whoever triggers it.
CREATE UNIQUE INDEX IF NOT EXISTS ux_messagelogs_once ON MessageLogs (Reference, Event, Audience, Channel, Recipient) WHERE Reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_messagelogs_waiting ON MessageLogs (NextAttemptAt) WHERE Status IN ('Queued', 'Sending');
CREATE INDEX IF NOT EXISTS ix_messagelogs_created ON MessageLogs (CreatedAt DESC);
