// ==========================================================
// CONFIGURACIÓN DE SUPABASE
// Reemplaza estos dos valores con los de TU proyecto.
// Los encuentras en: Supabase → Project Settings → API
// ==========================================================
const SUPABASE_URL = "https://ftbgtmdqodjjakbowink.supabase.co";        // Ej: https://abcxyz.supabase.co
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ0Ymd0bWRxb2RqamFrYm93aW5rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1NDY4MDMsImV4cCI6MjA5OTEyMjgwM30.L6JJDUU6dDQ749wPA9VhKsxsqg3-XhQVnlR1iwrFyF8"; // La "anon public" key

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
