from pydantic import model_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database - PostgreSQL
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_USER: str = "postgres"
    DB_PASSWORD: str = "postgres"
    DB_NAME: str = "silpancheria_el_valle"

    # LLM
    LLM_BASE_URL: str = "http://localhost:11434"
    LLM_MODEL: str = "llama3"
    LLM_TIMEOUT_SECONDS: float = 10.0

    # CORS
    CORS_ALLOWED_ORIGINS: str = (
        "http://localhost:8443,http://localhost:5173,"
        "http://127.0.0.1:8443,http://127.0.0.1:5173,http://localhost:8080"
    )

    @model_validator(mode="after")
    def _validate_llm_timeout(self) -> "Settings":
        """Reset LLM_TIMEOUT_SECONDS to 10.0 if the value is non-positive.

        Covers Requirement 6.8: if LLM_TIMEOUT_SECONDS is set to a non-positive
        number the service must fall back to the default of 10.0 seconds.
        """
        if self.LLM_TIMEOUT_SECONDS <= 0:
            self.LLM_TIMEOUT_SECONDS = 10.0
        return self

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
