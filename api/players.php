<?php
// Roster. Read: any logged-in user. Write: admin, or the manager of that team only.
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
$user = require_login();
$m = method(); 

function can_edit_team(array $user, int $teamId): bool {
    return $user['role'] === 'admin' || ($user['role'] === 'manager' && (int)$user['team_id'] === $teamId);
}
function player_input(array $in): array {
    $name = trim((string)($in['full_name'] ?? ''));
    $no   = int_or_null($in['jersey_no'] ?? null);
    $pos  = trim((string)($in['position'] ?? ''));
    if ($name === '' || strlen($name) > 100) fail('Player name is required (max 100 characters)');
    if ($no === null || $no < 0 || $no > 99) fail('Jersey number must be 0 to 99');
    if (strlen($pos) > 30) fail('Position is too long');
    return [$name, $no, $pos === '' ? null : $pos];
}

if ($m === 'GET') {
    $tid = int_or_null($_GET['team_id'] ?? null);
    if (!$tid) fail('team_id is required');
    json_out(['data' => q('SELECT id, team_id, full_name, jersey_no, position FROM players WHERE team_id = ? AND archived_at IS NULL ORDER BY jersey_no', [$tid])->fetchAll()]);
}

if ($m === 'POST') {
    $in = json_in();
    $tid = int_or_null($in['team_id'] ?? null);
    if (!$tid) fail('team_id is required');
    if (!can_edit_team($user, $tid)) fail('You can only edit your own roster', 403);
    [$name, $no, $pos] = player_input($in);
    guard(fn() => q('INSERT INTO players (team_id, full_name, jersey_no, position) VALUES (?, ?, ?, ?)', [$tid, $name, $no, $pos]));
    $id=(int)db()->lastInsertId(); log_history($user,'Add','Teams','player',$id,['id'=>$id,'team_id'=>$tid,'full_name'=>$name,'jersey_no'=>$no,'position'=>$pos]);
    json_out(['id' => $id], 201);
}

if ($m === 'PUT' || $m === 'DELETE') {
    $id = id_param();
    $pl = q('SELECT * FROM players WHERE id = ? AND archived_at IS NULL', [$id])->fetch();
    if (!$pl) fail('Player not found', 404);
    if (!can_edit_team($user, (int)$pl['team_id'])) fail('You can only edit your own roster', 403);
    if ($m === 'DELETE') { q('UPDATE players SET archived_at=NOW() WHERE id = ?', [$id]); log_history($user,'Archive/Delete','Teams','player',$id,$pl); json_out(['ok' => true]); }
    [$name, $no, $pos] = player_input(json_in());
    guard(fn() => q('UPDATE players SET full_name = ?, jersey_no = ?, position = ? WHERE id = ?', [$name, $no, $pos, $id]));
    log_history($user,'Edit','Teams','player',$id,['id'=>$id,'team_id'=>(int)$pl['team_id'],'full_name'=>$name,'jersey_no'=>$no,'position'=>$pos]);
    json_out(['ok' => true]);
}

fail('Method not allowed', 405);
