<?php
// Teams CRUD. Read: any logged-in user. Create/Delete: admin. Update: admin, or a manager for THEIR OWN team.
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
$user = require_login();
$m = method(); 

function team_input(array $in): array {
    $name  = trim((string)($in['name'] ?? ''));
    $short = strtoupper(trim((string)($in['short_name'] ?? '')));
    $div   = trim((string)($in['division'] ?? 'A'));
    if ($name === '' || strlen($name) > 100) fail('Team name is required (max 100 characters)');
    if ($short === '' || strlen($short) > 10) fail('Short name is required (max 10 characters)');
    if ($div === '' || strlen($div) > 20) fail('Division is required (max 20 characters)');
    return [$name, $short, $div];
}

if ($m === 'GET') {
    if (!empty($_GET['all'])) {   // plain list for dropdowns
        json_out(['data' => q('SELECT id, name, short_name FROM teams WHERE archived_at IS NULL ORDER BY name')->fetchAll()]);
    }
    [$page, $per, $off] = paginate();
    $w = []; $p = [];
    if (($s = trim((string)($_GET['q'] ?? ''))) !== '') { $w[] = '(name LIKE ? OR short_name LIKE ?)'; array_push($p, "%$s%", "%$s%"); }
    if (($d = trim((string)($_GET['division'] ?? ''))) !== '') { $w[] = 'division = ?'; $p[] = $d; }
    $where = $w ? 'WHERE ' . implode(' AND ', $w) : '';
    $where = $where ? $where . ' AND archived_at IS NULL' : 'WHERE archived_at IS NULL';
    $total = (int)q("SELECT COUNT(*) FROM teams $where", $p)->fetchColumn();
    $rows = q("SELECT id, name, short_name, division, created_at FROM teams $where ORDER BY name LIMIT ? OFFSET ?",
              array_merge($p, [$per, $off]))->fetchAll();
    page_out($rows, $total, $page, $per);
}

if ($m === 'POST') {
    require_role('admin');
    [$name, $short, $div] = team_input(json_in());
    guard(fn() => q('INSERT INTO teams (name, short_name, division) VALUES (?, ?, ?)', [$name, $short, $div]));
    $id = (int)db()->lastInsertId(); log_history($user, 'Add', 'Teams', 'team', $id, ['id'=>$id,'name'=>$name,'short_name'=>$short,'division'=>$div]);
    json_out(['id' => $id], 201);
}

if ($m === 'PUT') {
    $id = id_param();
    $team = q('SELECT * FROM teams WHERE id = ?', [$id])->fetch();
    if (!$team) fail('Team not found', 404);
    if ($user['role'] === 'manager' && (int)$user['team_id'] !== $id) fail('You can only edit your own team', 403);
    if (!in_array($user['role'], ['admin', 'manager'], true)) fail('Forbidden', 403);
    $in = json_in();
    if ($user['role'] === 'manager') $in['division'] = $team['division'];   // only the admin changes division
    [$name, $short, $div] = team_input($in);
    guard(fn() => q('UPDATE teams SET name = ?, short_name = ?, division = ? WHERE id = ?', [$name, $short, $div, $id]));
    log_history($user, 'Edit', 'Teams', 'team', $id, ['id'=>$id,'name'=>$name,'short_name'=>$short,'division'=>$div]);
    json_out(['ok' => true]);
}

if ($m === 'DELETE') {
    require_role('admin');
    $id = id_param();
    $team = q('SELECT id,name,short_name,division FROM teams WHERE id=?', [$id])->fetch(); if (!$team) fail('Team not found',404);
    q('UPDATE teams SET archived_at = NOW() WHERE id = ?', [$id]);
    log_history($user, 'Archive/Delete', 'Teams', 'team', $id, $team);
    json_out(['ok' => true]);
}

fail('Method not allowed', 405);
