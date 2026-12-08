<?php
// Rules from the README, kept in one place. Never called directly by React or Postman.
require_once __DIR__ . '/_auth.php';

const SETS_TO_WIN = 3;       // best of 5

function rule_valid_score($h, $a): void {
    if ($h === null || $a === null || $h < 0 || $a < 0 || $h > SETS_TO_WIN || $a > SETS_TO_WIN)
        fail('Scores are sets won: whole numbers from 0 to 3');
    if (!(($h === SETS_TO_WIN && $a < SETS_TO_WIN) || ($a === SETS_TO_WIN && $h < SETS_TO_WIN)))
        fail('Best of 5: the winner must have exactly 3 sets');
}

function rule_no_self_match(int $home, int $away): void {
    if ($home === $away) fail('A team cannot play itself');
}

function rule_once_per_round(int $round, int $ignoreId, int $home, int $away): void {
    $busy = q('SELECT id FROM fixtures WHERE archived_at IS NULL AND round = ? AND id <> ? AND (home_team_id IN (?, ?) OR away_team_id IN (?, ?)) LIMIT 1',
              [$round, $ignoreId, $home, $away, $home, $away])->fetch();
    if ($busy) fail("One of these teams already plays in round $round", 409);
}

function rule_pair_meets_once(int $ignoreId, int $home, int $away): void {
    $dup = q('SELECT id FROM fixtures WHERE archived_at IS NULL AND id <> ? AND ((home_team_id = ? AND away_team_id = ?) OR (home_team_id = ? AND away_team_id = ?)) LIMIT 1',
             [$ignoreId, $home, $away, $away, $home])->fetch();
    if ($dup) fail('These two teams are already scheduled to meet', 409);
}
