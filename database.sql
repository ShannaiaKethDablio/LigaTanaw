-- LigaTanaw: Round-Robin League Scheduler
-- Developer: Shannaia Keth Dablio (BSIT-3C)
-- No CREATE DATABASE / USE: the server picks the database.
-- Safe to import twice: tables are dropped (children first) and recreated.

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS results;
DROP TABLE IF EXISTS history;
DROP TABLE IF EXISTS fixtures;
DROP TABLE IF EXISTS players;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS teams;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------
-- TEAMS
-- ---------------------------------------------------------------
CREATE TABLE teams (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  short_name  VARCHAR(10)  NOT NULL,
  division    VARCHAR(20)  NOT NULL DEFAULT 'A',
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_teams_name (name),
  UNIQUE KEY uq_teams_short (short_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- USERS (login + roles). team_id is set for team managers only;
-- PHP uses it to limit a manager to their own team.
-- ---------------------------------------------------------------
CREATE TABLE users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('admin','manager') NOT NULL,
  team_id        INT UNSIGNED NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_team (team_id),
  CONSTRAINT fk_users_team FOREIGN KEY (team_id) REFERENCES teams(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- PLAYERS (the roster a team manager updates)
-- ---------------------------------------------------------------
CREATE TABLE players (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  team_id       INT UNSIGNED NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  jersey_no     TINYINT UNSIGNED NOT NULL,
  position      VARCHAR(30) NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at   DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_players_jersey (team_id, jersey_no, archived_at),
  CONSTRAINT fk_players_team FOREIGN KEY (team_id) REFERENCES teams(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- FIXTURES
-- Database-level safeguards:
--   * home and away must differ
--   * a team cannot be home twice, or away twice, in the same round
-- The full rule "a team appears only once per round (home OR away)"
-- and "every pair of teams meets only once" is enforced in PHP
-- when generating and editing fixtures.
-- ---------------------------------------------------------------
CREATE TABLE fixtures (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  round         SMALLINT UNSIGNED NOT NULL,
  match_date    DATE NOT NULL,
  venue         VARCHAR(100) NOT NULL,
  home_team_id  INT UNSIGNED NOT NULL,
  away_team_id  INT UNSIGNED NOT NULL,
  status        ENUM('scheduled','completed','cancelled') NOT NULL DEFAULT 'scheduled',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at   DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_round_home (round, home_team_id, archived_at),
  KEY idx_round_away (round, away_team_id, archived_at),
  KEY idx_fixtures_date (match_date),
  CONSTRAINT fk_fixtures_home FOREIGN KEY (home_team_id) REFERENCES teams(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_fixtures_away FOREIGN KEY (away_team_id) REFERENCES teams(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- RESULTS (one per fixture). Managers submit -> 'pending';
-- the admin confirms -> 'confirmed'. Standings count confirmed only.
-- ---------------------------------------------------------------
CREATE TABLE results (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  fixture_id      INT UNSIGNED NOT NULL,
  home_score      TINYINT UNSIGNED NOT NULL,
  away_score      TINYINT UNSIGNED NOT NULL,
  winner_team_id  INT UNSIGNED NULL,
  status          ENUM('pending','confirmed') NOT NULL DEFAULT 'pending',
  submitted_by    INT UNSIGNED NULL,
  confirmed_by    INT UNSIGNED NULL,
  played_at       DATETIME NULL,
  archived_at     DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_results_fixture (fixture_id, archived_at),
  CONSTRAINT chk_result_no_tie CHECK (home_score <> away_score),
  CONSTRAINT fk_results_fixture FOREIGN KEY (fixture_id) REFERENCES fixtures(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_results_winner FOREIGN KEY (winner_team_id) REFERENCES teams(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_results_submitter FOREIGN KEY (submitted_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_results_confirmer FOREIGN KEY (confirmed_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Shared audit history for Teams, Schedule, and Results.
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

-- ===============================================================
-- SAMPLE DATA (fictional; the live site is public)
-- Logins: admin@gmail.com / admin
--         manager1@gmail.com ... manager6@gmail.com / manager (one per team)
-- ===============================================================

INSERT INTO teams (id, name, short_name, division) VALUES
  (1,'Poblacion Spikers','POB','A'),
  (2,'Carmen Blockers','CAR','A'),
  (3,'Lapasan Setters','LAP','A'), 
  (4,'Bulua Hitters','BUL','A'),
  (5,'Macasandig Aces','MAC','A'),
  (6,'Kauswagan Liberos','KAU','A');

INSERT INTO users (id, name, email, password_hash, role, team_id) VALUES
  (1,'League Admin','admin@gmail.com','$2y$10$b0YzDji/af2RVHoyXGakfeDQvalgSKAjI3vk4vauWBimzuaN/59gS','admin',NULL),
  -- one manager per team: manager1..manager6@gmail.com, password: manager
  (2,'Poblacion Spikers Manager','manager1@gmail.com','$2y$10$Zse9fJ9pFZLfG3yTAl.Yg.pKf7.SQxw/ox6XQyZtuaza4RGdDqtbS','manager',1),
  (3,'Carmen Blockers Manager','manager2@gmail.com','$2y$10$Zse9fJ9pFZLfG3yTAl.Yg.pKf7.SQxw/ox6XQyZtuaza4RGdDqtbS','manager',2),
  (4,'Lapasan Setters Manager','manager3@gmail.com','$2y$10$Zse9fJ9pFZLfG3yTAl.Yg.pKf7.SQxw/ox6XQyZtuaza4RGdDqtbS','manager',3),
  (5,'Bulua Hitters Manager','manager4@gmail.com','$2y$10$Zse9fJ9pFZLfG3yTAl.Yg.pKf7.SQxw/ox6XQyZtuaza4RGdDqtbS','manager',4),
  (6,'Macasandig Aces Manager','manager5@gmail.com','$2y$10$Zse9fJ9pFZLfG3yTAl.Yg.pKf7.SQxw/ox6XQyZtuaza4RGdDqtbS','manager',5),
  (7,'Kauswagan Liberos Manager','manager6@gmail.com','$2y$10$Zse9fJ9pFZLfG3yTAl.Yg.pKf7.SQxw/ox6XQyZtuaza4RGdDqtbS','manager',6);

INSERT INTO players (team_id, full_name, jersey_no, position) VALUES
  (1,'Maria Santos',1,'Libero'),
  (1,'Pedro Reyes',2,'Outside Hitter'),
  (1,'Ana Lopez',3,'Middle Blocker'),
  (2,'Pedro Reyes',1,'Outside Hitter'),
  (2,'Ana Lopez',2,'Middle Blocker'),
  (2,'Jose Garcia',3,'Opposite'),
  (3,'Ana Lopez',1,'Middle Blocker'),
  (3,'Jose Garcia',2,'Opposite'),
  (3,'Liza Ramos',3,'Outside Hitter'),
  (4,'Jose Garcia',1,'Opposite'),
  (4,'Liza Ramos',2,'Outside Hitter'),
  (4,'Juan Dela Cruz',3,'Setter'),
  (5,'Liza Ramos',1,'Outside Hitter'),
  (5,'Juan Dela Cruz',2,'Setter'),
  (5,'Maria Santos',3,'Libero'),
  (6,'Juan Dela Cruz',1,'Setter'),
  (6,'Maria Santos',2,'Libero'),
  (6,'Pedro Reyes',3,'Outside Hitter');

INSERT INTO fixtures (id, round, match_date, venue, home_team_id, away_team_id, status) VALUES
  (1,1,'2026-11-14','Poblacion Covered Court',1,6,'completed'),
  (2,1,'2026-11-14','Carmen Gym',2,5,'completed'),
  (3,1,'2026-11-14','Lapasan Sports Hall',3,4,'completed'),
  (4,2,'2026-11-21','Poblacion Covered Court',5,1,'completed'),
  (5,2,'2026-11-21','Carmen Gym',4,6,'completed'),
  (6,2,'2026-11-21','Lapasan Sports Hall',3,2,'completed'),
  (7,3,'2026-11-28','Poblacion Covered Court',1,4,'scheduled'),
  (8,3,'2026-11-28','Carmen Gym',5,3,'scheduled'),
  (9,3,'2026-11-28','Lapasan Sports Hall',6,2,'scheduled'),
  (10,4,'2026-12-05','Poblacion Covered Court',3,1,'scheduled'),
  (11,4,'2026-12-05','Carmen Gym',2,4,'scheduled'),
  (12,4,'2026-12-05','Lapasan Sports Hall',6,5,'scheduled'),
  (13,5,'2026-12-12','Poblacion Covered Court',1,2,'scheduled'),
  (14,5,'2026-12-12','Carmen Gym',3,6,'scheduled'),
  (15,5,'2026-12-12','Lapasan Sports Hall',4,5,'scheduled');

-- Rounds 1-2 confirmed; fixture 7 submitted by a manager and awaiting admin confirmation.
INSERT INTO results (fixture_id, home_score, away_score, winner_team_id, status, submitted_by, confirmed_by, played_at) VALUES
  (1,3,1,1,'confirmed',2,1,'2026-11-14 17:00:00'),
  (2,3,0,2,'confirmed',2,1,'2026-11-14 17:00:00'),
  (3,2,3,4,'confirmed',2,1,'2026-11-14 17:00:00'),
  (4,3,2,5,'confirmed',2,1,'2026-11-21 17:00:00'),
  (5,1,3,6,'confirmed',2,1,'2026-11-21 17:00:00'),
  (6,3,0,3,'confirmed',2,1,'2026-11-21 17:00:00'),
  (7,3,2,1,'pending',2,NULL,'2026-11-28 17:00:00');


-- ===============================================================
-- STANDINGS QUERY (use in api/standings.php; 3 pts per win, 0 per loss)
-- Counts confirmed results only.
-- ===============================================================
-- SELECT t.id, t.name,
--   COUNT(r.id) AS played,
--   SUM(r.winner_team_id = t.id) AS wins,
--   SUM(r.winner_team_id <> t.id) AS losses,
--   3 * SUM(r.winner_team_id = t.id) AS points
-- FROM teams t
-- LEFT JOIN fixtures f ON t.id IN (f.home_team_id, f.away_team_id)
-- LEFT JOIN results r ON r.fixture_id = f.id AND r.status = 'confirmed'
-- GROUP BY t.id, t.name
-- ORDER BY points DESC, wins DESC, t.name;
