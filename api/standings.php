<?php
// Standings are computed live from CONFIRMED results, so they are always up to date.
// 3 points per win, 0 per loss. Tie-breaks: set difference, then name.
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php'; 
require_login();
if (method() !== 'GET') fail('Method not allowed', 405);

$rows = q("SELECT
        t.id,
        t.name,
        t.short_name,
        t.division,
        COUNT(CASE WHEN r.status = 'confirmed' THEN r.id END) AS played,
        COALESCE(SUM(CASE WHEN r.status = 'confirmed' AND r.winner_team_id = t.id THEN 1 ELSE 0 END), 0) AS wins,
        COALESCE(SUM(CASE WHEN r.status = 'confirmed' AND r.winner_team_id IS NOT NULL AND r.winner_team_id <> t.id THEN 1 ELSE 0 END), 0) AS losses,
        COALESCE(SUM(CASE WHEN r.status = 'confirmed' AND f.home_team_id = t.id THEN r.home_score
                          WHEN r.status = 'confirmed' AND f.away_team_id = t.id THEN r.away_score
                          ELSE 0 END), 0) AS sets_won,
        COALESCE(SUM(CASE WHEN r.status = 'confirmed' AND f.home_team_id = t.id THEN r.away_score
                          WHEN r.status = 'confirmed' AND f.away_team_id = t.id THEN r.home_score
                          ELSE 0 END), 0) AS sets_lost,
        COALESCE(SUM(CASE WHEN r.status = 'confirmed' AND r.winner_team_id = t.id THEN 3 ELSE 0 END), 0) AS points
    FROM teams t
    LEFT JOIN fixtures f ON t.id IN (f.home_team_id, f.away_team_id) AND f.archived_at IS NULL
    LEFT JOIN results r ON r.fixture_id = f.id AND r.archived_at IS NULL
    WHERE t.archived_at IS NULL
    GROUP BY t.id, t.name, t.short_name, t.division")->fetchAll();

// Sort in PHP (points, then set difference, then name) so the SQL stays simple
// and works on any MySQL/MariaDB version or sql_mode.
usort($rows, function ($a, $b) {
    return ((int)$b['points'] <=> (int)$a['points'])
        ?: (((int)$b['sets_won'] - (int)$b['sets_lost']) <=> ((int)$a['sets_won'] - (int)$a['sets_lost']))
        ?: strcmp($a['name'], $b['name']);
});

foreach ($rows as $i => &$row) { $row['rank'] = $i + 1; }
unset($row);
json_out(["data" => $rows]);
