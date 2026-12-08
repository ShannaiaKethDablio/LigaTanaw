<?php
// Fixtures CRUD. Read: any logged-in user. Create/Update/Delete: admin only.
// The round-robin rules are enforced HERE in PHP (and backed up by unique keys in database.sql).
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';
$user = require_login();
$m = method(); 

function fixture_input(array $in, int $ignoreId): array {
    $round  = int_or_null($in['round'] ?? null);
    $date   = (string)($in['match_date'] ?? '');
    $venue  = trim((string)($in['venue'] ?? ''));
    $home   = int_or_null($in['home_team_id'] ?? null);
    $away   = int_or_null($in['away_team_id'] ?? null);
    $status = (string)($in['status'] ?? 'scheduled');

    if (!$round || $round < 1 || $round > 100) fail('Round must be a number from 1 to 100');
    $d = DateTime::createFromFormat('Y-m-d', $date);
    if (!$d || $d->format('Y-m-d') !== $date) fail('Date must be in YYYY-MM-DD format');
    if ($date < date('Y-m-d')) fail('Match date cannot be in the past');
    if ($venue === '' || strlen($venue) > 100) fail('Venue is required (max 100 characters)');
    if (!$home || !$away) fail('Choose both teams');
    rule_no_self_match($home, $away);
    if (!in_array($status, ['scheduled', 'completed', 'cancelled'], true)) fail('Invalid status');
    if ((int)q('SELECT COUNT(*) FROM teams WHERE id IN (?, ?) AND archived_at IS NULL', [$home, $away])->fetchColumn() !== 2) fail('Both teams must exist and be active');

    rule_once_per_round($round, $ignoreId, $home, $away);
    rule_pair_meets_once($ignoreId, $home, $away);

    return [$round, $date, $venue, $home, $away, $status];
}

if ($m === 'GET') {
    [$page, $per, $off] = paginate();
    $w = []; $p = [];
    if (($s = trim((string)($_GET['q'] ?? ''))) !== '') { $w[] = '(f.venue LIKE ? OR h.name LIKE ? OR a.name LIKE ?)'; array_push($p, "%$s%", "%$s%", "%$s%"); }
    if (($r = int_or_null($_GET['round'] ?? null))) { $w[] = 'f.round = ?'; $p[] = $r; }
    if (($t = int_or_null($_GET['team_id'] ?? null))) { $w[] = '(f.home_team_id = ? OR f.away_team_id = ?)'; array_push($p, $t, $t); }
    if (in_array($_GET['status'] ?? '', ['scheduled', 'completed', 'cancelled'], true)) { $w[] = 'f.status = ?'; $p[] = $_GET['status']; }
    if (!empty($_GET['no_result'])) $w[] = 'r.id IS NULL';
    $where = $w ? 'WHERE ' . implode(' AND ', $w) : '';
    $w[] = 'f.archived_at IS NULL AND h.archived_at IS NULL AND a.archived_at IS NULL';
    $where = 'WHERE ' . implode(' AND ', $w);
    $from = 'FROM fixtures f JOIN teams h ON h.id = f.home_team_id JOIN teams a ON a.id = f.away_team_id LEFT JOIN results r ON r.fixture_id = f.id AND r.archived_at IS NULL';

    $total = (int)q("SELECT COUNT(*) $from $where", $p)->fetchColumn();
    $rows = q("SELECT f.id, f.round, f.match_date, f.venue, f.status, f.home_team_id, f.away_team_id,
                      h.name AS home_name, a.name AS away_name,
                      r.id AS result_id, r.home_score, r.away_score, r.status AS result_status
               $from $where ORDER BY f.round, f.match_date, f.id LIMIT ? OFFSET ?", array_merge($p, [$per, $off]))->fetchAll();
    page_out($rows, $total, $page, $per);
}

if ($m === 'POST') {
    require_role('admin');
    [$round, $date, $venue, $home, $away, $status] = fixture_input(json_in(), 0);
    guard(fn() => q('INSERT INTO fixtures (round, match_date, venue, home_team_id, away_team_id, status) VALUES (?, ?, ?, ?, ?, ?)',
                    [$round, $date, $venue, $home, $away, $status]));
    $id=(int)db()->lastInsertId(); log_history($user,'Add','Schedule','fixture',$id,['id'=>$id,'round'=>$round,'match_date'=>$date,'venue'=>$venue,'home_team_id'=>$home,'away_team_id'=>$away,'status'=>$status]);
    json_out(['id' => $id], 201);
}

if ($m === 'PUT') {
    require_role('admin');
    $id = id_param();
    if (!q('SELECT id FROM fixtures WHERE id = ? AND archived_at IS NULL', [$id])->fetch()) fail('Fixture not found', 404);
    [$round, $date, $venue, $home, $away, $status] = fixture_input(json_in(), $id);
    guard(fn() => q('UPDATE fixtures SET round = ?, match_date = ?, venue = ?, home_team_id = ?, away_team_id = ?, status = ? WHERE id = ?',
                    [$round, $date, $venue, $home, $away, $status, $id]));
    log_history($user,'Edit','Schedule','fixture',$id,['id'=>$id,'round'=>$round,'match_date'=>$date,'venue'=>$venue,'home_team_id'=>$home,'away_team_id'=>$away,'status'=>$status]);
    json_out(['ok' => true]);
}

if ($m === 'DELETE') {
    require_role('admin');
    $id=id_param(); $f=q('SELECT * FROM fixtures WHERE id=? AND archived_at IS NULL',[$id])->fetch(); if(!$f) fail('Fixture not found',404);
    q('UPDATE fixtures SET archived_at=NOW() WHERE id=?',[$id]);
    log_history($user,'Archive/Delete','Schedule','fixture',$id,$f);
    json_out(['ok' => true]);
}

fail('Method not allowed', 405);
