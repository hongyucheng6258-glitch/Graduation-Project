CREATE TABLE IF NOT EXISTS pdf_parse_job (
    pdf_id BIGINT NOT NULL PRIMARY KEY,
    state VARCHAR(12) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    run_attempts INT NOT NULL DEFAULT 0,
    available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    error_message VARCHAR(200) NULL,
    KEY idx_pdf_parse_due (state,available_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
