CREATE TABLE IF NOT EXISTS campus_plan (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  owner_id BIGINT NOT NULL, peer_id BIGINT NOT NULL DEFAULT 0,
  kind VARCHAR(12) NOT NULL, title VARCHAR(80) NOT NULL, location VARCHAR(128) NOT NULL DEFAULT '',
  starts DATETIME NOT NULL, ends DATETIME NOT NULL, accepted TINYINT NOT NULL DEFAULT 0,
  owner_check TINYINT NOT NULL DEFAULT 0, peer_check TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY uk_plan (owner_id, peer_id, starts, kind, title),
  KEY idx_plan_peer (peer_id, starts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS lost_match_queue (
  item_id BIGINT PRIMARY KEY, queued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  attempts INT NOT NULL DEFAULT 0, KEY idx_queue (attempts, queued_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS lost_match_pair (
  lost_id BIGINT NOT NULL, found_id BIGINT NOT NULL, score INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(lost_id, found_id), KEY idx_match_found(found_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
