-- Apply once to an existing LigaTanaw database before deploying the new app.
ALTER TABLE teams ADD COLUMN archived_at DATETIME NULL;
ALTER TABLE fixtures ADD COLUMN archived_at DATETIME NULL;
ALTER TABLE results ADD COLUMN archived_at DATETIME NULL;
ALTER TABLE players ADD COLUMN archived_at DATETIME NULL;
ALTER TABLE players DROP INDEX uq_players_jersey,
  ADD KEY idx_players_jersey (team_id, jersey_no, archived_at);

ALTER TABLE fixtures DROP INDEX uq_round_home, DROP INDEX uq_round_away,
  ADD KEY idx_round_home (round, home_team_id, archived_at),
  ADD KEY idx_round_away (round, away_team_id, archived_at);
ALTER TABLE results DROP INDEX uq_results_fixture,
  ADD KEY idx_results_fixture (fixture_id, archived_at);

CREATE TABLE history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(100) NOT NULL,
  actor_role VARCHAR(20) NOT NULL,
  action ENUM('Add','Edit','Archive/Delete','Restore') NOT NULL,
  page_name VARCHAR(20) NOT NULL,
  entity_type VARCHAR(20) NOT NULL,
  entity_id INT UNSIGNED NOT NULL,
  snapshot JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  restored_at DATETIME NULL,
  permanently_deleted_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_history_created (created_at),
  KEY idx_history_entity (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
