<?php
// KEY FEATURE: generate a round-robin schedule (admin only).
// Circle method: every pair meets exactly once, and no team plays twice in a round.
// With an odd number of teams, one team gets a bye each round (it simply has no fixture).
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php'; 
require_role('admin');
if (method() !== 'POST') fail('Method not allowed', 405);

$in = json_in();
$startStr = (string)($in['start_date'] ?? '');
$start = DateTime::createFromFormat('Y-m-d', $startStr);
if (!$start || $start->format('Y-m-d') !== $startStr) fail('start_date must be in YYYY-MM-DD format');
if ($startStr < date('Y-m-d')) fail('start_date cannot be in the past');
$gap = max(1, min(60, (int)($in['days_between_rounds'] ?? 7)));
$venues = array_values(array_filter(array_map('trim', array_map('strval', (array)($in['venues'] ?? []))), fn($v) => $v !== '' && strlen($v) <= 100));
if (!$venues) $venues = ['Main Court'];
$replace = !empty($in['replace']);

$ids = array_map('intval', q('SELECT id FROM teams ORDER BY id')->fetchAll(PDO::FETCH_COLUMN));
if (count($ids) < 2) fail('At least 2 teams are needed to generate a schedule');

$existing = (int)q('SELECT COUNT(*) FROM fixtures')->fetchColumn();
if ($existing > 0 && !$replace) fail("$existing fixtures already exist. Choose 'replace existing schedule' to regenerate.", 409);

// ---- build the schedule (circle method) ----
$list = $ids;
if (count($list) % 2 === 1) $list[] = null;   // null = bye
$n = count($list);
$schedule = [];                                 // each item: [round, home, away]
for ($r = 0; $r < $n - 1; $r++) {
    for ($i = 0; $i < $n / 2; $i++) {
        $a = $list[$i];
        $b = $list[$n - 1 - $i];
        if ($a === null || $b === null) continue;
        if (($r + $i) % 2 === 1) { [$a, $b] = [$b, $a]; }   // alternate home/away
        $schedule[] = [$r + 1, $a, $b];
    }
    $last = array_pop($list);                   // rotate everyone except the first team
    array_splice($list, 1, 0, [$last]);
}

// ---- verify before saving: never trust the algorithm blindly ----
$pairs = []; $perRound = [];
foreach ($schedule as [$r, $h, $a]) {
    $key = min($h, $a) . '-' . max($h, $a);
    if (isset($pairs[$key])) fail('Generator error: a pair was scheduled twice', 500);
    $pairs[$key] = true;
    foreach ([$h, $a] as $t) {
        if (isset($perRound[$r][$t])) fail('Generator error: a team plays twice in one round', 500);
        $perRound[$r][$t] = true;
    }
}
$count = count($ids);
if (count($pairs) !== $count * ($count - 1) / 2) fail('Generator error: some pairings are missing', 500);

// ---- save (all or nothing) ----
$pdo = db();
$pdo->beginTransaction();
try {
    if ($replace) $pdo->prepare('DELETE FROM fixtures')->execute();   // results are removed too (ON DELETE CASCADE)
    $ins = $pdo->prepare('INSERT INTO fixtures (round, match_date, venue, home_team_id, away_team_id) VALUES (?, ?, ?, ?, ?)');
    $idx = [];
    foreach ($schedule as [$r, $h, $a]) {
        $idx[$r] = ($idx[$r] ?? -1) + 1;
        $date = (clone $start)->modify('+' . (($r - 1) * $gap) . ' days')->format('Y-m-d');
        $ins->execute([$r, $date, $venues[$idx[$r] % count($venues)], $h, $a]);
    }
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    fail('Could not save the schedule', 500);
}
json_out(['fixtures' => count($schedule), 'rounds' => $n - 1, 'teams' => $count], 201);
