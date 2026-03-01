import "dotenv/config";

// Ensure minimal env for tests (routes create Supabase clients at load time)
if (!process.env.SUPABASE_URL) process.env.SUPABASE_URL = "https://test.supabase.co";
if (!process.env.SUPABASE_ANON_KEY) process.env.SUPABASE_ANON_KEY = "test-anon-key";
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
