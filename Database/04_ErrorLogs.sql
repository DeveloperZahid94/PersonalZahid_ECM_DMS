-- =====================================================
-- Error Logs Table for API Error Tracking
-- =====================================================

-- Create ErrorLogs table
CREATE TABLE IF NOT EXISTS errorlogs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Error Details
    errortype VARCHAR(200) NOT NULL,           -- Exception type (e.g., "NullReferenceException")
    errormessage TEXT NOT NULL,                 -- Error message
    stacktrace TEXT,                            -- Full stack trace

    -- Request Context
    endpoint VARCHAR(500),                      -- API endpoint that failed
    httpmethod VARCHAR(10),                     -- GET, POST, PUT, DELETE
    requestpath VARCHAR(1000),                  -- Full request path
    requestbody TEXT,                           -- Request body (sanitized - no passwords)
    querystring TEXT,                           -- Query parameters

    -- User Context
    userid UUID,                                -- User ID if authenticated
    username VARCHAR(200),                      -- Username if available
    ipaddress VARCHAR(50),                      -- Client IP address
    useragent VARCHAR(500),                     -- Browser/client user agent

    -- Additional Context
    source VARCHAR(200),                        -- Controller/Service name
    additionaldata JSONB,                       -- Any additional context as JSON

    -- Severity
    severity VARCHAR(20) DEFAULT 'Error',       -- Debug, Info, Warning, Error, Critical
    isresolved BOOLEAN DEFAULT FALSE,           -- Mark as resolved
    resolvednote TEXT,                          -- Note when resolved
    resolvedby VARCHAR(200),                    -- Who resolved it
    resolvedat TIMESTAMP,                       -- When resolved

    -- Timestamps
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_errorlogs_createdat ON errorlogs(createdat DESC);
CREATE INDEX IF NOT EXISTS idx_errorlogs_severity ON errorlogs(severity);
CREATE INDEX IF NOT EXISTS idx_errorlogs_endpoint ON errorlogs(endpoint);
CREATE INDEX IF NOT EXISTS idx_errorlogs_errortype ON errorlogs(errortype);
CREATE INDEX IF NOT EXISTS idx_errorlogs_isresolved ON errorlogs(isresolved);
CREATE INDEX IF NOT EXISTS idx_errorlogs_userid ON errorlogs(userid);

-- Sample insert for testing
-- INSERT INTO errorlogs (errortype, errormessage, endpoint, httpmethod, severity)
-- VALUES ('TestException', 'This is a test error', '/api/test', 'GET', 'Info');

SELECT 'ErrorLogs table created successfully' as status;
