<?php
// Results CRUD.
//  - Managers can submit a result for THEIR team's fixture (status = pending) and edit it while pending.
//  - Only the admin can confirm, change confirmed results, or delete.
//  - Winner is computed here in PHP; the client's winner is never trusted.
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';
$user = require_login(); 
$m = method();

function score_input(array $in): array {
    $h = int_or_null($in['home_score'] ?? null);
    $a = int_or_null($in['away_score'] ?? null);
    rule_valid_score($h, $a);
    return [$h, $a];
}

function get_fixture(int $id): array {
    $f = q('SELECT id, home_team_id, away_team_id FROM fixtures WHERE id = ? AND archived_at IS NULL', [$id])->fetch();
    if (!$f) fail('Fixture not found', 404);
    return $f;
}
function in_fixture(array $user, array $f): bool {
    $t = (int)$user['team_id'];
    return $t > 0 && ($t === (int)$f['home_team_id'] || $t === (int)$f['away_team_id']);
}
// Keep fixtures.status in step with results.
function sync_fixture(int $fid): void {
    $done = (int)q("SELECT COUNT(*) FROM results WHERE fixture_id = ? AND archived_at IS NULL AND status = 'confirmed'", [$fid])->fetchColumn() > 0;
    q("UPDATE fixtures SET status = ? WHERE id = ? AND status <> 'cancelled'", [$done ? 'completed' : 'scheduled', $fid]);
}

if ($m === 'GET') {
    [$page, $per, $off] = paginate();
    $w = ['r.archived_at IS NULL','f.archived_at IS NULL','h.archived_at IS NULL','a.archived_at IS NULL']; $p = [];
    if ($user['role'] === 'manager') {   // managers see confirmed results + their own team's pending ones
        $w[] = "(r.status = 'confirmed' OR f.home_team_id = ? OR f.away_team_id = ?)";
        array_push($p, (int)$user['team_id'], (int)$user['team_id']);
    }
    if (($s = trim((string)($_GET['q'] ?? ''))) !== '') { $w[] = '(h.name LIKE ? OR a.name LIKE ?)'; array_push($p, "%$s%", "%$s%"); }
    if (in_array($_GET['status'] ?? '', ['pending', 'confirmed'], true)) { $w[] = 'r.status = ?'; $p[] = $_GET['status']; }
    if (($r = int_or_null($_GET['round'] ?? null))) { $w[] = 'f.round = ?'; $p[] = $r; }
    $where = $w ? 'WHERE ' . implode(' AND ', $w) : '';
    $from = 'FROM results r JOIN fixtures f ON f.id = r.fixture_id JOIN teams h ON h.id = f.home_team_id JOIN teams a ON a.id = f.away_team_id';

    $total = (int)q("SELECT COUNT(*) $from $where", $p)->fetchColumn();
    $rows = q("SELECT r.id, r.fixture_id, r.home_score, r.away_score, r.winner_team_id, r.status, r.played_at,
                      f.round, f.match_date, f.home_team_id, f.away_team_id, h.name AS home_name, a.name AS away_name
               $from $where ORDER BY f.round DESC, f.match_date DESC, r.id DESC LIMIT ? OFFSET ?", array_merge($p, [$per, $off]))->fetchAll();
    page_out($rows, $total, $page, $per);
}

if ($m === 'POST') {
    $in = json_in();
    $fid = int_or_null($in['fixture_id'] ?? null);
    if (!$fid) fail('fixture_id is required');
    $f = get_fixture($fid);
    if ($user['role'] === 'manager' && !in_fixture($user, $f)) fail('You can only submit results for your own team\'s matches', 403);
    if ($user['role'] !== 'manager') require_role('admin');
    if (q('SELECT id FROM results WHERE fixture_id = ? AND archived_at IS NULL', [$fid])->fetch()) fail('This fixture already has a result. Edit it instead.', 409);

    [$h, $a] = score_input($in);
    $winner = $h > $a ? (int)$f['home_team_id'] : (int)$f['away_team_id'];
    $status = ($user['role'] === 'admin' && ($in['status'] ?? 'confirmed') !== 'pending') ? 'confirmed' : 'pending';
    $confirmedBy = $status === 'confirmed' ? (int)$user['id'] : null;
    guard(fn() => q('INSERT INTO results (fixture_id, home_score, away_score, winner_team_id, status, submitted_by, confirmed_by, played_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [$fid, $h, $a, $winner, $status, (int)$user['id'], $confirmedBy, date('Y-m-d H:i:s')]));
    $rid=(int)db()->lastInsertId(); log_history($user,'Add','Results','result',$rid,['id'=>$rid,'fixture_id'=>$fid,'home_team_id'=>(int)$f['home_team_id'],'away_team_id'=>(int)$f['away_team_id'],'home_score'=>$h,'away_score'=>$a,'status'=>$status]);
    sync_fixture($fid);
    json_out(['id' => $rid, 'status' => $status], 201);
}

if ($m === 'PUT') {
    $id = id_param();
    $res = q('SELECT * FROM results WHERE id = ? AND archived_at IS NULL', [$id])->fetch();
    if (!$res) fail('Result not found', 404);
    $f = get_fixture((int)$res['fixture_id']);
    $in = array_merge(['home_score' => $res['home_score'], 'away_score' => $res['away_score'], 'status' => $res['status']], json_in());

    if ($user['role'] === 'manager') {
        if (!in_fixture($user, $f)) fail('You can only edit your own team\'s results', 403);
        if ($res['status'] !== 'pending') fail('Confirmed results can only be changed by the league admin', 403);
        $in['status'] = 'pending';          // managers can never confirm
    } else {
        require_role('admin');
    }
    [$h, $a] = score_input($in);
    $winner = $h > $a ? (int)$f['home_team_id'] : (int)$f['away_team_id'];
    $status = $in['status'] === 'confirmed' ? 'confirmed' : 'pending';
    $confirmedBy = $status === 'confirmed' ? (int)$user['id'] : null;
    q('UPDATE results SET home_score = ?, away_score = ?, winner_team_id = ?, status = ?, confirmed_by = ? WHERE id = ?',
      [$h, $a, $winner, $status, $confirmedBy, $id]);
    log_history($user,'Edit','Results','result',$id,['id'=>$id,'fixture_id'=>(int)$res['fixture_id'],'home_team_id'=>(int)$f['home_team_id'],'away_team_id'=>(int)$f['away_team_id'],'home_score'=>$h,'away_score'=>$a,'status'=>$status]);
    sync_fixture((int)$res['fixture_id']);
    json_out(['ok' => true]);
}

if ($m === 'DELETE') {
    require_role('admin');
    $id = id_param();
    $res = q('SELECT * FROM results WHERE id = ? AND archived_at IS NULL', [$id])->fetch();
    if (!$res) fail('Result not found', 404);
    $f=get_fixture((int)$res['fixture_id']);
    q('UPDATE results SET archived_at=NOW() WHERE id = ?', [$id]);
    $res['home_team_id']=(int)$f['home_team_id']; $res['away_team_id']=(int)$f['away_team_id'];
    log_history($user,'Archive/Delete','Results','result',$id,$res);
    sync_fixture((int)$res['fixture_id']);
    json_out(['ok' => true]);
}

fail('Method not allowed', 405);
