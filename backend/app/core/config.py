"""Application settings, loaded from environment / .env via pydantic-settings."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    # --- Database (TiDB Cloud / MySQL) ---
    db_host: str = "localhost"
    db_port: int = 4000
    db_name: str = "skill_matrix"
    db_user: str = ""
    db_password: str = ""

    # --- JWT ---
    secret_key: str = "change-me-in-prod-min-32-chars"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # --- CORS --- (frontend dev server runs on port 3000)
    cors_allowed_origins: list[str] = ["http://localhost:3000"]

    # --- Anthropic ---
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-4-20250514"

    # --- Storage: Cloudflare R2 (S3-compatible) for all static media ---
    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket: str = "skill-matrix-media"
    r2_public_base_url: str = ""  # public/CDN base URL used to build object URLs

    # --- Seed admin (used by python -m app.seed) ---
    seed_admin_email: str = "admin@skillmatrix.local"
    seed_admin_password: str = "Admin@12345"

    @property
    def r2_endpoint_url(self) -> str:
        return f"https://{self.r2_account_id}.r2.cloudflarestorage.com"

    @property
    def database_url(self) -> str:
        # TiDB Cloud requires SSL; PyMySQL enables verification with these params
        # (TiDB presents a publicly-trusted cert — no CA file needed).
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
            f"?charset=utf8mb4&ssl_verify_cert=true&ssl_verify_identity=true"
        )


settings = Settings()
