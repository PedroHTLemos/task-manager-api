declare namespace NodeJS {
  interface ProcessEnv {
    PORT: string
    DATABASE_URL: string
    JWT_SECRET: string
    JWT_REFRESH_SECRET: string
    CORS_ORIGINS?: string
    REGISTRATION_ENABLED?: string
    AUTH_RATE_LIMIT_WINDOW_MS?: string
    AUTH_RATE_LIMIT_MAX?: string
    TRUST_PROXY?: string
  }
}