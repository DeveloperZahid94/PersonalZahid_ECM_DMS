-- ====================================================================
-- E-Commerce Clothing Brand - Database Creation
-- Database: PostgreSQL
-- Purpose: Create database if not exists
-- ====================================================================

-- Check if database exists, if not create it
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_database WHERE datname = 'ECM') THEN
        -- Note: CREATE DATABASE cannot be executed inside a transaction block
        -- Run this separately if needed:
        -- CREATE DATABASE ECM;
        RAISE NOTICE 'Database "ECM" does not exist. Please create it manually:';
        RAISE NOTICE 'CREATE DATABASE ECM;';
    ELSE
        RAISE NOTICE 'Database "ECM" already exists.';
    END IF;
END $$;

-- ====================================================================
-- Manual Database Creation Command (run separately if needed)
-- ====================================================================

/*
-- Run this command in your PostgreSQL client:
CREATE DATABASE ECM
    WITH
    OWNER = postgres
    ENCODING = 'UTF8'
    LC_COLLATE = 'en_US.UTF-8'
    LC_CTYPE = 'en_US.UTF-8'
    TABLESPACE = pg_default
    CONNECTION LIMIT = -1;

-- After creating the database, connect to it:
\c ECM

-- Then proceed with the migration script: 01_IncrementalMigration.sql
*/
