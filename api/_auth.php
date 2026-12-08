<?php
// Shared helpers: session, role checks, safe query helper, pagination.
// Every endpoint starts with:  require __DIR__ . '/_db.php';  require __DIR__ . '/_auth.php';
require_once __DIR__ . '/_db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'path' => '/']);
    session_start();
}

function fail(string $msg, int $code = 400): void { json_out(['error' => $msg], $code); exit; }
function method(): string { return $_SERVER['REQUEST_METHOD']; }
function current_user(): ?array { return $_SESSION['user'] ?? null; }

function require_login(): array {
    $u = current_user();
    if (!$u) fail('Please log in first', 401);
    return $u;
}
// Server-side role check. Call at the top of any endpoint/action that needs a role.
function require_role(string ...$roles): array {
    $u = require_login();
    if (!in_array($u['role'], $roles, true)) fail('You do not have permission to do that', 403);
    return $u;
}

// Prepared statement helper. Integers are bound as integers (needed for LIMIT/OFFSET).
function q(string $sql, array $params = []): PDOStatement {
    $st = db()->prepare($sql);
    foreach (array_values($params) as $i => $v) {
        $st->bindValue($i + 1, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $st->execute();
    return $st;
}

// Turns duplicate-key / foreign-key database errors into a clean 409 message.
function guard(callable $fn) {
    try { return $fn(); }
    catch (PDOException $e) {
        if ($e->getCode() === '23000') fail('That conflicts with existing data (duplicate or still in use)', 409);
        throw $e;
    }
}

function int_or_null($v): ?int { return ($v === null || $v === '' || !is_numeric($v)) ? null : (int)$v; }
function id_param(): int { $id = int_or_null($_GET['id'] ?? null); if (!$id) fail('id is required'); return $id; }

function log_history(array $user, string $action, string $page, string $type, int $entityId, array $snapshot): void {
    q('INSERT INTO history (actor_id, actor_name, actor_role, action, page_name, entity_type, entity_id, snapshot) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [(int)$user['id'], (string)$user['name'], (string)$user['role'], $action, $page, $type, $entityId, json_encode($snapshot, JSON_UNESCAPED_UNICODE)]);
}

// Pagination: 20 per page by default.
function paginate(): array {
    $page = max(1, (int)($_GET['page'] ?? 1));
    $per  = min(50, max(1, (int)($_GET['per_page'] ?? 20)));
    return [$page, $per, ($page - 1) * $per];
}
function page_out(array $rows, int $total, int $page, int $per): void {
    json_out(['data' => $rows, 'total' => $total, 'page' => $page, 'per_page' => $per]);
}
